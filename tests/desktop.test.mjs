import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync,readFileSync,writeFileSync,mkdirSync,readdirSync,renameSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {isolateThread} from './thread-fixture.mjs';

const installer=fileURLToPath(new URL('../desktop/prompt.mjs',import.meta.url));
const run=(env,action)=>spawnSync(process.execPath,[installer,action],{env,windowsHide:true,encoding:'utf8'});
test('menu-only installation loads the guide on demand and isolates threads',()=>{
  const env=isolateThread();
  const result=run(env,'install');
  assert.equal(result.status,0,result.stderr);
  const file=join(env.CODEX_HOME,'prompts','iui.md');
  const prompt=readFileSync(file,'utf8');
  const body=prompt.replace(/^---\r?\ndescription: [^\n]+\n---\r?\n/,'').trim();
  const entry=body.match(/node "([^"]+entry\.mjs)" on/)[1];
  assert.ok(existsSync(entry));
  assert.doesNotMatch(body,/## 已开启时|cards|visualize/);
  assert.deepEqual(readdirSync(env.CODEX_HOME).sort(),['atelier-intelligence-ui','prompts']);
  assert.deepEqual(readdirSync(join(env.CODEX_HOME,'prompts')),['iui.md']);
  assert.ok(!readdirSync(env.CODEX_HOME,{recursive:true}).some(x=>/SKILL\.md|plugin\.json|AGENTS\.md|hooks\.json/.test(x)));
  const other={...env,CODEX_THREAD_ID:randomUUID()};
  const call=(env,...args)=>spawnSync(process.execPath,[entry,...args],{env,encoding:'utf8',windowsHide:true});
  const check=(env,action,enabled)=>{
    const r=call(env,action);
    assert.equal(r.status,0,r.stderr);
    const [state,...lines]=r.stdout.trim().split(/\r?\n/);
    assert.deepEqual(JSON.parse(state),{scope:'thread',enabled});
    if(action==='on') assert.match(lines.join('\n'),/## 已开启时/);
    else assert.deepEqual(lines,[]);
  };
  check(env,'status',false);
  for(const args of [[],['whatever'],['status','on'],['off\non']]) assert.notEqual(call(env,...args).status,0);
  check(env,'on',true);
  check(other,'status',false);
  const guide=join(entry,'../../guide.md');
  renameSync(guide,guide+'.hidden');
  check(env,'status',true);
  check(env,'off',false);
  assert.notEqual(call(env,'on').status,0);
  check(env,'status',false);
});

test('upgrade replaces only the exact old desktop command and preserves conversation markers',()=>{
  const env=isolateThread(true);
  const dir=join(env.CODEX_HOME,'prompts');
  mkdirSync(dir);
  const file=join(dir,'iui.md');
  writeFileSync(file,readFileSync(new URL('../desktop/iui-0.3.1.txt',import.meta.url)));
  const result=run(env,'install');
  assert.equal(result.status,0,result.stderr);
  assert.match(readFileSync(file,'utf8'),/entry\.mjs/);
  assert.ok(existsSync(join(env.CODEX_HOME,'atelier-intelligence-ui','threads',env.CODEX_THREAD_ID+'.on')));
});

test('desktop prompt install and removal preserve unrelated or edited files',()=>{
  const env=isolateThread();
  const file=join(env.CODEX_HOME,'prompts','iui.md');
  for(const action of ['install','install','remove','remove']){
    assert.equal(run(env,action).status,0);
    assert.equal(existsSync(file),action==='install');
  }
  writeFileSync(file,'personal');
  for(const action of ['install','remove']){
    assert.notEqual(run(env,action).status,0);
    assert.equal(readFileSync(file,'utf8'),'personal');
  }
});
