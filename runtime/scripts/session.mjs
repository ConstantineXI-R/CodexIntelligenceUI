import {mkdirSync,readFileSync,writeFileSync,unlinkSync} from 'node:fs';
import {homedir} from 'node:os';
import {dirname,isAbsolute,join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

function marker() {
  const id = process.env.CODEX_THREAD_ID;
  if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id || '')) {
    throw new Error('缺少有效的 CODEX_THREAD_ID，无法确定当前会话。');
  }
  const home = process.env.CODEX_HOME || join(homedir(),'.codex');
  if (!isAbsolute(home)) throw new Error('CODEX_HOME 必须是绝对路径。');
  return join(home,'atelier-intelligence-ui','threads',id.toLowerCase()+'.on');
}

function missingOK(err) {
  if (err.code !== 'ENOENT') throw err;
}

export function isEnabled() {
  try { return readFileSync(marker(),'utf8') === 'on'; }
  catch (err) { missingOK(err); return false; }
}

export function requireEnabled() {
  if (!isEnabled()) throw new Error('当前会话未启用 Intelligence UI。需要时请先发送 /iui。');
}

export function command(args) {
  // The desktop prompt expansion places its optional argument on a new line.
  const expanded=args.length===1 && /^\/iui\r?\n(on|off|status)$/.exec(args[0]);
  const [name,action='on']=expanded ? ['/iui',expanded[1]] : args;
  if (name!=='/iui'||args.length>2||!['on','off','status'].includes(action)) {
    throw new Error('可用命令为 /iui、/iui on、/iui off、/iui status。');
  }
  const path=marker();
  if(action==='on') {
    mkdirSync(dirname(path),{recursive:true,mode:0o700});
    try {writeFileSync(path,'on',{flag:'wx',mode:0o600});}
    catch(err) {if(err.code!=='EEXIST'||!isEnabled()) throw err;}
  } else if(action==='off') {
    try {unlinkSync(path);} catch(err) {missingOK(err);}
  }
  return {scope:'thread',enabled:isEnabled()};
}

if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  try { console.log(JSON.stringify(command(process.argv.slice(2)))); }
  catch(err) {
    console.error(err.code ? '无法读写本会话的 IUI 开关。'+err.code : err.message);
    process.exitCode=1;
  }
}
