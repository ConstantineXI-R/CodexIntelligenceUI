import {lstatSync,mkdirSync,readFileSync,readdirSync,renameSync,unlinkSync,writeFileSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {homedir} from 'node:os';
import {isAbsolute,join} from 'node:path';

const action=process.argv[2];
if (!['install','remove','verify','rollback'].includes(action)) throw new Error('请指定 install、verify、rollback 或 remove。');
const home=process.env.CODEX_HOME || join(homedir(),'.codex');
if (!isAbsolute(home)) throw new Error('CODEX_HOME 必须是绝对路径。');
const dir=join(home,'prompts');
const file=join(dir,'iui.md');
const store=join(home,'atelier-intelligence-ui');
const runtime=join(store,'runtime-0.5.0');
const previous=join(store,'runtime-0.4.0');
function promptFor(folder) {
  const entry=join(folder,'scripts','entry.mjs').replaceAll('\\','/');
  return Buffer.from(readFileSync(new URL('./iui.md',import.meta.url),'utf8').replace('__ENTRY__',()=>entry));
}
const source=promptFor(runtime);
const prior=promptFor(previous);
const legacy=readFileSync(new URL('./iui-0.3.1.txt',import.meta.url));
const info=p=>lstatSync(p,{throwIfNoEntry:false});
function checkDir(path) {
  const stat=info(path);
  if(stat && !stat.isDirectory()) throw new Error('目录为链接或普通文件，已停止。'+path);
}
checkDir(dir);
checkDir(store);
const current=info(file);
const old=current?.isFile() && readFileSync(file);
if (current && (!old || !(old.equals(source) || action==='install' && (old.equals(legacy)||old.equals(prior))))) {
  throw new Error('已存在其他版本或用户修改的 iui.md，已保留原文件。');
}
if(!current && ['verify','rollback'].includes(action)) throw new Error('未安装当前版本的桌面命令。');
function replacePrompt(bytes) {
  const tmp=file+'.'+randomUUID()+'.tmp';
  writeFileSync(tmp,bytes,{flag:'wx'});
  try {
    if(!info(file)?.isFile() || !readFileSync(file).equals(old)) throw new Error('安装期间命令已变化，请重新检查。');
    renameSync(tmp,file);
  } finally {
    if(info(tmp)) unlinkSync(tmp);
  }
}
if(action==='rollback') {
  checkDir(previous);
  for(const name of ['scripts','assets','references','examples']) checkDir(join(previous,name));
  const oldFiles=JSON.parse(readFileSync(new URL('./runtime-0.4.0.sha256.json',import.meta.url),'utf8'));
  if(Object.keys(oldFiles).length!==20) throw new Error('0.4.0 校验清单不完整，当前版本未变。');
  for(const [name,expected] of Object.entries(oldFiles)) {
    const path=join(previous,name);
    if(!info(path)?.isFile() || createHash('sha256').update(readFileSync(path)).digest('hex')!==expected) {
      throw new Error('0.4.0 文件缺失或已改动，当前版本未变。'+name);
    }
  }
  replacePrompt(prior);
  console.log('桌面命令已切回 0.4.0',file);
  process.exit(0);
}

// Keep payloads outside both the plugin cache and all auto-discovered skill roots.
function syncRuntime(from,to) {
  checkDir(to);
  if(action==='install') mkdirSync(to,{recursive:true});
  for(const item of readdirSync(from,{withFileTypes:true})) {
    const src=join(from,item.name), dest=join(to,item.name);
    if(item.isDirectory()) {syncRuntime(src,dest);continue;}
    if(!item.isFile()) throw new Error('不支持链接。'+src);
    const stat=info(dest), data=readFileSync(src);
    if(action==='verify' && !stat) throw new Error('缺少运行文件。'+dest);
    if(stat && (!stat.isFile() || !data.equals(readFileSync(dest)))) {
      if(action==='remove') continue;
      throw new Error('已保留不同内容的文件。'+dest);
    }
    if(action==='install' && !stat) writeFileSync(dest,data,{flag:'wx'});
    if(action==='remove' && stat) unlinkSync(dest);
  }
}
if(action==='remove' && current) unlinkSync(file);
syncRuntime(fileURLToPath(new URL('../runtime/',import.meta.url)),runtime);
if(action==='install' && !current) {
  mkdirSync(dir,{recursive:true});
  writeFileSync(file,source,{flag:'wx'});
} else if(action==='install' && !old.equals(source)) {
  replacePrompt(source);
}
console.log({install:'桌面命令已安装',remove:'桌面命令已移除',verify:'桌面命令和运行文件一致'}[action],file);
