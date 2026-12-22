import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {existsSync,readdirSync,readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {isolateThread} from './thread-fixture.mjs';

const skills=fileURLToPath(new URL('../runtime/',import.meta.url));
const session=join(skills,'scripts/session.mjs');
const build=join(skills,'scripts/build.mjs');
const example=join(skills,'examples/cost.json');
const run=(env,script,...args)=>spawnSync(process.execPath,[script,...args],{
  env,cwd:env.CODEX_HOME,encoding:'utf8',windowsHide:true,timeout:5000
});
function state(env,...args) {
  const result=run(env,session,'/iui',...args);
  assert.equal(result.status,0,result.stderr);
  const info=JSON.parse(result.stdout);
  assert.equal(info.scope,'thread');
  return info.enabled;
}
test('two chats in one project start off, resume independently and can be disabled',()=>{
  const a=isolateThread(), b={...a,CODEX_THREAD_ID:randomUUID()};
  assert.equal(state(a,'status'),false);
  assert.equal(state(b,'status'),false);
  assert.deepEqual(readdirSync(a.CODEX_HOME),[]);
  assert.equal(state(a),true);
  assert.equal(state(a,'on'),true);
  assert.equal(state(b,'status'),false);
  const flags=join(a.CODEX_HOME,'atelier-intelligence-ui','threads');
  const files=readdirSync(flags);
  assert.deepEqual(files,[a.CODEX_THREAD_ID+'.on']);
  assert.equal(readFileSync(join(flags,files[0]),'utf8'),'on');
  assert.equal(state({...a,CODEX_SESSION_ID:randomUUID()},'status'),true);
  assert.equal(state(b),true);
  assert.equal(state(a,'off'),false);
  assert.equal(state(a,'off'),false);
  assert.equal(state(b,'status'),true);
  assert.equal(state(b,'off'),false);
  assert.deepEqual(readdirSync(flags),[]);
});
test('generation is gated before data input and output, including after off',()=>{
  const a=isolateThread(), b={...a,CODEX_THREAD_ID:randomUUID()};
  const out=resolve(a.CODEX_HOME,'example.html');
  const denied=env=>{
    const result=run(env,build,example,out);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/未启用/);
    assert.equal(existsSync(out),false);
  };
  denied(a);
  assert.equal(state(a),true);
  denied(b);
  const live=join(a.CODEX_HOME,'live.html');
  assert.equal(run(a,build,example,live).status,0);
  assert.match(readFileSync(live,'utf8'),/费用试算/);
  assert.equal(state(a,'off'),false);
  denied(a);
  assert.ok(existsSync(live));
});
test('malformed commands, prose, missing IDs and invalid IDs cannot activate the plugin',()=>{
  const a=isolateThread();
  for(const args of [[],['iui'],['/iuix'],['/iui on'],['/iui','on','off'],['/iui','what'],['请解释 /iui']]){
    assert.notEqual(run(a,session,...args).status,0);
  }
  for(const id of ['', '../unrelated', 'invalid', '0000']) {
    const bad={...a,CODEX_THREAD_ID:id};
    assert.notEqual(run(bad,session,'/iui').status,0);
    assert.notEqual(run(bad,build,example,join(a.CODEX_HOME,'bad.html')).status,0);
  }
  assert.equal(state(a,'status'),false);
  assert.deepEqual(readdirSync(a.CODEX_HOME),[]);
});
