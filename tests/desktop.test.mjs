import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync,readFileSync,writeFileSync,mkdirSync,readdirSync,renameSync,cpSync} from 'node:fs';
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

test('upgrade can switch back without replacing edited prompts or resetting per-thread flags',()=>{
  const env=isolateThread(true);
  const home=env.CODEX_HOME;
  const bin=join(home,'atelier-intelligence-ui');
  const dir=join(home,'prompts');
  const file=join(dir,'iui.md');
  const old=join(bin,'runtime-0.4.0');
  mkdirSync(dir);
  const archive=fileURLToPath(new URL('../releases/intelligence-ui-0.4.0.zip',import.meta.url));
  const extracted=process.platform==='win32'
    ?spawnSync('tar.exe',['-xf',archive,'-C',home],{windowsHide:true})
    :spawnSync('python3',['-m','zipfile','-e',archive,home]);
  assert.equal(extracted.status,0,extracted.error?.message || extracted.stderr?.toString());
  renameSync(join(home,'runtime'),old);
  const entry=join(old,'scripts','entry.mjs').replaceAll('\\','/');
  const original=readFileSync(new URL('../desktop/iui.md',import.meta.url),'utf8').replace('__ENTRY__',()=>entry);
  writeFileSync(file,original+'My edit');
  assert.notEqual(run(env,'install').status,0);
  assert.equal(readFileSync(file,'utf8'),original+'My edit');
  writeFileSync(file,original);
  const ok=action=>{
    const result=run(env,action);
    assert.equal(result.status,0,result.stderr);
  };
  ok('install');
  ok('verify');
  const installed=readFileSync(file,'utf8');
  assert.match(installed,/runtime-0\.5\.0/);
  assert.ok(existsSync(entry));
  const backup=readFileSync(entry);
  writeFileSync(entry,'customized');
  assert.notEqual(run(env,'rollback').status,0);
  assert.equal(readFileSync(file,'utf8'),installed);
  assert.equal(readFileSync(entry,'utf8'),'customized');
  writeFileSync(entry,backup);
  ok('rollback');
  assert.equal(readFileSync(file,'utf8'),original);
  assert.notEqual(run(env,'verify').status,0);
  ok('install');
  assert.equal(readFileSync(file,'utf8'),installed);
  assert.ok(existsSync(join(bin,'threads',env.CODEX_THREAD_ID+'.on')));
});

test('verify and rollback never enable a session, and refuse missing or altered payloads',()=>{
  const env=isolateThread();
  const dir=env.CODEX_HOME;
  assert.notEqual(run(env,'verify').status,0);
  assert.deepEqual(readdirSync(dir),[]);
  assert.equal(run(env,'install').status,0);
  const file=join(dir,'prompts','iui.md');
  const installed=readFileSync(file,'utf8');
  assert.notEqual(run(env,'rollback').status,0);
  assert.equal(readFileSync(file,'utf8'),installed);
  const store=join(dir,'atelier-intelligence-ui');
  const script=join(store,'runtime-0.5.0','assets','matrix.js');
  renameSync(script,script+'.backup');
  assert.notEqual(run(env,'verify').status,0);
  writeFileSync(script,'my changes');
  for(const action of ['install','verify']) assert.notEqual(run(env,action).status,0);
  assert.equal(run(env,'remove').status,0);
  assert.equal(readFileSync(script,'utf8'),'my changes');
  assert.ok(!existsSync(join(store,'threads')));
});

test('Windows double-click install handles spaces and non-ASCII paths, preserving user changes',
  {skip:process.platform!=='win32'},()=>{
    const env=isolateThread();
    const work=join(env.CODEX_HOME,'安装包 & IUI 0.5.0');
    env.CODEX_HOME=join(env.CODEX_HOME,'本地 用户');
    mkdirSync(work);
    for(const name of ['Install.cmd','desktop','runtime']) {
      cpSync(fileURLToPath(new URL('../'+name,import.meta.url)),join(work,name),{recursive:true});
    }
    const launch=()=>spawnSync('cmd.exe',['/d','/c','Install.cmd'],{
      cwd:work,env,windowsHide:true,input:'\r\n',encoding:'utf8',timeout:15000
    });
    const installed=launch();
    assert.equal(installed.status,0,installed.stdout+installed.stderr);
    assert.match(installed.stdout,/Installed and verified/);
    assert.equal(run(env,'verify').status,0);
    assert.deepEqual(readdirSync(env.CODEX_HOME).sort(),['atelier-intelligence-ui','prompts']);
    assert.ok(!existsSync(join(env.CODEX_HOME,'atelier-intelligence-ui','threads')));
    const file=join(env.CODEX_HOME,'prompts','iui.md');
    writeFileSync(file,'个人命令');
    assert.equal(launch().status,1);
    assert.equal(readFileSync(file,'utf8'),'个人命令');
});
