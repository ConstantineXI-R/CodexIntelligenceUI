import {readFileSync} from 'node:fs';
import {dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {command} from './session.mjs';

try {
  const [action,...extra]=process.argv.slice(2);
  if(extra.length || !['on','off','status'].includes(action)) throw new Error('参数应为 on、off 或 status。');
  // Never read or return renderer instructions for status or off.
  const guide=fileURLToPath(new URL('../guide.md',import.meta.url));
  const text=action==='on' ? readFileSync(guide,'utf8') : null;
  const result=command(['/iui',action]);
  console.log(JSON.stringify(result));
  if(action==='on' && result.enabled) {
    console.log('本指南目录为 '+dirname(guide));
    console.log(text);
  }
} catch(err) {
  console.error(err.code ? '无法加载命令或操作当前会话开关。'+err.code : err.message);
  process.exitCode=1;
}
