import {after} from 'node:test';
import {randomUUID} from 'node:crypto';
import {mkdirSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {command} from '../runtime/scripts/session.mjs';

// Each test process gets its own Codex home. Never touch the invoking chat's flags.
export function isolateThread(enable=false) {
  const base=process.env.IUI_PREVIEW_DIR||tmpdir();
  mkdirSync(base,{recursive:true});
  const home=mkdtempSync(join(base,'iui-home-'));
  process.env.CODEX_HOME=home;
  process.env.CODEX_THREAD_ID=randomUUID();
  if(enable) {
    command(['/iui']);
    after(()=>command(['/iui','off']));
  }
  return {...process.env};
}
