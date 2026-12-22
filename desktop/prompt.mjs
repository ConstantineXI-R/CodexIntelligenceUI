import {lstatSync,mkdirSync,readFileSync,readdirSync,renameSync,unlinkSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {homedir} from 'node:os';
import {isAbsolute,join} from 'node:path';

const action=process.argv[2];
if (!['install','remove'].includes(action)) throw new Error('请指定 install 或 remove。');
const home=process.env.CODEX_HOME || join(homedir(),'.codex');
if (!isAbsolute(home)) throw new Error('CODEX_HOME 必须是绝对路径。');
const dir=join(home,'prompts');
const file=join(dir,'iui.md');
const store=join(home,'atelier-intelligence-ui');
const runtime=join(store,'runtime-0.4.0');
const entry=join(runtime,'scripts','entry.mjs').replaceAll('\\','/');
const source=Buffer.from(readFileSync(new URL('./iui.md',import.meta.url),'utf8').replace('__ENTRY__',()=>entry));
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
if (current && (!old || !(old.equals(source) || action==='install' && old.equals(legacy)))) {
  throw new Error('已存在其他版本或用户修改的 iui.md，已保留原文件。');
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
  const tmp=file+'.'+randomUUID()+'.tmp';
  writeFileSync(tmp,source,{flag:'wx'});
  renameSync(tmp,file);
}
console.log(action==='install'?'桌面命令已安装':'桌面命令已移除',file);
