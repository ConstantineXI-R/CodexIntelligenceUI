import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {build} from '../runtime/scripts/build.mjs';
import {isolateThread} from './thread-fixture.mjs';
isolateThread(true);
const {chromium} = createRequire(import.meta.url)('playwright');
const load = name => JSON.parse(readFileSync(new URL('../runtime/examples/'+name+'.json',import.meta.url)));
const errors = [];
let browser;
test.before(async () => {
  browser = await chromium.launch({channel:process.env.TEST_CHANNEL || 'msedge',headless:true});
});
test.after(async () => { await browser.close(); assert.deepEqual(errors,[]); });
async function panel(data, host = true) {
  const page = await browser.newPage({viewport:{width:320,height:740}});
  page.setDefaultTimeout(2500);
  page.on('pageerror',e => errors.push(e.message));
  await page.evaluate(host => {
    window.calls = [];
    window.saves = [];
    if (host) window.openai = {
      setWidgetState:async s => saves.push(structuredClone(s)),
      sendFollowUpMessage:async args => {
        calls.push(args);
        if (window.fail) throw Error('cancel');
      }
    };
  },host);
  await page.setContent(build(data));
  return page;
}
const click = (p,name) => p.getByRole('button',{name,exact:true}).click();
test('rejects ambiguous or invalid data and escapes untrusted markup', async () => {
  const d = load('next');
  d.cards[1].title = d.cards[0].title;
  assert.throws(() => build(d));
  const plan = load('plan');
  plan.fields.at(-1).step = 0;
  assert.throws(() => build(plan));
  const spec = load('compare');
  spec.items[0].label = '</script><img src=x onerror=alert(1)>$&';
  const p = await panel(spec);
  assert.equal(await p.locator('img').count(),0);
  assert.ok((await p.locator('body').innerText()).includes(spec.items[0].label));
});
test('two decisions share one visible draft, preserve other edits and send only on demand',async () => {
  const p = await panel(load('next'));
  const cards = p.locator('.scene'), a = cards.first(), b = cards.last();
  const draft = p.locator('textarea');
  assert.ok(await p.getByText('发送到当前对话').isDisabled());
  await click(a,'链表插入');
  assert.doesNotMatch(await draft.inputValue(),/链表/);
  await click(a,'加入指令');
  await click(b,'边讲边练');
  await click(b,'加入指令');
  await draft.fill('我只有十分钟。\n'+await draft.inputValue());
  await click(a,'通勤路线对比');
  assert.match(await draft.inputValue(),/链表插入/);
  await click(a,'更新此行');
  assert.doesNotMatch(await draft.inputValue(),/链表插入/);
  assert.match(await draft.inputValue(),/我只有十分钟。[\s\S]*通勤路线对比[\s\S]*边讲边练/);
  await click(b,'撤回选择');
  const expected = await draft.inputValue();
  assert.doesNotMatch(expected,/边讲边练/);
  assert.equal(await p.evaluate(()=>calls.length),0);
  await p.waitForFunction(()=>saves.at(-1)?.privateContent.draft.startsWith('我只有') && !saves.at(-1).privateContent.draft.includes('边讲边练'));
  assert.equal(await p.evaluate(()=>saves.at(-1).modelContent),null);
  await p.evaluate(()=>{window.fail = true;});
  await click(p,'发送到当前对话');
  assert.equal(await draft.inputValue(),expected);
  await p.evaluate(()=>{window.fail = false;});
  await click(p,'发送到当前对话');
  assert.deepEqual(await p.evaluate(()=>calls.map(x=>x.prompt)),[expected,expected]);
  assert.ok(await p.getByText('发送到当前对话').isDisabled());
});
test('filter selects visible data without rescaling, invalid saved index has fallback',async () => {
  const p = await panel(load('compare'));
  const widths=()=>p.locator('.bar').evaluateAll(b=>b.map(x=>x.style.width));
  const before = await widths();
  const names=()=>p.locator('.iui-stack button').allTextContents();
  const original=await names();
  await p.getByLabel('排序').selectOption('asc');
  assert.deepEqual(await names(),['骑行','地铁','公交']);
  await p.getByLabel('排序').selectOption('desc');
  assert.deepEqual(await names(),['公交','地铁','骑行']);
  await p.getByLabel('排序').selectOption('');
  assert.deepEqual(await names(),original);
  await p.getByLabel('筛选条件').selectOption('直达');
  assert.deepEqual(await widths(),before);
  assert.equal(await p.getByText('地铁',{exact:true}).isVisible(),false);
  await click(p,'骑行');
  await click(p,'加入指令');
  assert.match(await p.locator('textarea').inputValue(),/骑行.*25分钟/);
  await p.waitForFunction(()=>saves.length);
  await p.evaluate(()=>{
    const widgetState = saves.at(-1);
    widgetState.privateContent.cards[0].index = 999;
    window.dispatchEvent(new CustomEvent('openai:set_globals',{detail:{globals:{widgetState}}}));
  });
  assert.match(await p.locator('.card').innerText(),/公交/);
});
test('steps stop at ends and support local-only use',async () => {
  const input=load('linked-list');
  delete input.followUp;
  const p=await panel(input,false);
  assert.ok(await p.getByText('上一步').isDisabled());
  await click(p,'下一步');
  await click(p,'下一步');
  assert.ok(await p.getByText('下一步').isDisabled());
  assert.deepEqual(await p.locator('.node').allTextContents(),['A','X','B','C','NULL']);
  assert.equal(await p.locator('textarea').count(),0);
});
test('form requires choices, supports keyboard and fallback copy',async () => {
  const p=await panel(load('plan'),false);
  await click(p,'单链表');
  assert.ok(await p.getByText('加入指令').isDisabled());
  await click(p,'手写算法');
  await p.locator('input').press('ArrowRight');
  await click(p,'加入指令');
  await click(p,'选中草稿以复制');
  const selected = await p.locator('textarea').evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd));
  assert.match(selected,/单链表.*手写算法.*30分钟/);
  assert.equal(await p.evaluate(()=>calls.length),0);
});

test('cost, conditional fields, invalid input, reset and bar highlight are linked locally',async()=>{
  const p=await panel(load('cost'));
  const total=p.locator('.iui-number');
  const price=p.getByRole('spinbutton');
  assert.equal(await total.innerText(),'100 元');
  await p.getByRole('slider').press('ArrowRight');
  assert.equal(await total.innerText(),'120 元');
  assert.equal(await p.locator('svg rect').nth(5).getAttribute('opacity'),'1');
  await price.fill('25');
  assert.equal(await total.innerText(),'150 元');
  assert.equal(await p.getByRole('combobox').isVisible(),false);
  await p.getByLabel('加急配送').check();
  await p.getByRole('combobox').selectOption('20 元');
  assert.equal(await total.innerText(),'170 元');
  await click(p,'加入指令');
  assert.match(await p.locator('textarea').inputValue(),/170 元/);
  await price.fill('0');
  assert.equal(await p.getByRole('alert').isVisible(),true);
  assert.ok(await p.getByText('更新此行').isDisabled());
  await click(p,'恢复初始状态');
  assert.equal(await total.innerText(),'100 元');
  assert.match(await p.locator('textarea').inputValue(),/170 元/);
  await click(p,'更新此行');
  assert.doesNotMatch(await p.locator('textarea').inputValue(),/运费/);
  assert.equal(await p.evaluate(()=>calls.length),0);
});
test('cross-card date, radio, quiz, task progress, flashcards and countdown', async()=>{
  const p=await panel(load('review'));
  const cards=p.locator('.scene');
  await p.getByLabel('开始日期').fill('2026-12-25');
  await p.getByLabel('复习主题').fill('链表');
  await p.getByLabel('自测',{exact:true}).check();
  await click(cards.first(),'加入指令');
  assert.match(await p.locator('textarea').inputValue(),/2026-12-25.*链表/);
  await click(p,'新节点的 next');
  assert.ok(await p.getByText(/答对了/).isVisible());
  await p.getByLabel('读代码').check();
  assert.equal(await p.getByRole('progressbar').getAttribute('aria-valuenow'),'1');
  assert.equal(await p.locator('.iui-number').first().textContent(),'50 分钟');
  await p.getByRole('slider').press('ArrowRight');
  assert.equal(await p.locator('.iui-number').first().textContent(),'60 分钟');
  await p.locator('summary').click();
  await click(p,'查看答案');
  assert.ok(await p.getByText('读取当前节点的 next。',{exact:true}).isVisible());
  await click(p,'下一张');
  await click(p,'开始');
  await p.waitForFunction(()=>document.querySelector('time').textContent==='00:59');
  await click(p,'暂停');
  await click(p,'重置');
  assert.equal(await p.locator('time').first().innerText(),'01:00');
  assert.match(await p.locator('time').last().innerText(),/\d+:\d+/);
  await p.close();
});
test('function and graph update when parameters or paths change',async()=>{
  const p=await panel(load('function'));
  const curve=p.locator('polyline').first();
  const before=await curve.getAttribute('points');
  await p.getByRole('slider').press('Home');
  assert.notEqual(await curve.getAttribute('points'),before);
  assert.equal(await p.locator('polyline').count(),2);
  await click(p,'下一点');
  assert.match(await p.getByRole('img').locator('..').innerText(),/x = -2.95/);
  const g=await panel(load('network'));
  assert.equal(await g.locator('svg path').count(),1);
  await click(g,'经过缓存');
  assert.equal(await g.locator('svg path').count(),2);
});
test('scatter, pie, derived table and source carousel keep text/data isolated',async()=>{
  const base=load('resources');
  const series=[{label:'次数',values:[4,6]}], labels=['上午','晚上'];
  const blocks=['scatter','pie'].map(mode=>({kind:'plot',mode,label:mode,series,labels}));
  blocks.push({kind:'table',label:'次数',columns:labels,rows:[[1,['+',1,2]]]});
  base.blocks.push(...blocks);
  const p=await panel(base);
  assert.equal(await p.locator('svg').last().locator('path').count(),2);
  assert.equal(await p.locator('svg').first().locator('circle').count(),3);
  assert.deepEqual(await p.locator('td').allTextContents(),['1','3']);
  await click(p,'下一张');
  assert.match(await p.locator('a').getAttribute('href'),/chatgpt-ui$/);
  assert.equal(await p.locator('a').getAttribute('rel'),'noopener noreferrer');
  await p.getByLabel('阅读笔记').fill('第一行\n【其他卡】第二行');
  await click(p,'加入指令');
  assert.equal((await p.getByLabel('指令草稿').inputValue()).split('\n').length,2);
});
test('rejects code, unbound ids, unsafe links, misplaced state and untrusted media',()=>{
  const reject=b=>assert.throws(()=>build({type:'ui',title:'检查',fallback:'内容',blocks:[b]}));
  reject({kind:'value',label:'示例',expr:['eval','test']});
  reject({kind:'note',label:'示例',expr:'$missing'});
  reject({kind:'text',label:'示例',id:'constructor'});
  reject({kind:'check',id:'a',label:'示例',onchange:'alert(1)'});
  for(const obj of [{url:'javascript:alert(1)'},{url:'file:///private'},{media:'https://example.com/a'},{media:'data:image/svg+xml;base64,AAAA'}]){
    reject({kind:'sources',label:'来源',items:[{title:'对象',detail:'说明',source:'说明',...obj}]});
  }
});
test('isolated instances, historical state, synthetic clicks, busy and rejected host',async()=>{
  const p=await panel(load('cost'));
  await p.evaluate(html=>{
    const f=document.createRange().createContextualFragment(html);
    document.body.append(f);
  },build(load('cost')));
  const roots=p.locator('section[aria-label="交互选项"]');
  assert.equal(await roots.count(),2);
  const a=roots.first(), b=roots.last();
  await a.getByRole('slider').press('ArrowRight');
  assert.equal(await b.locator('.iui-number').innerText(),'100 元');
  await click(a,'加入指令');
  await p.waitForFunction(()=>saves.length>0);
  await p.evaluate(()=>{
    const widgetState=saves.at(-1);
    window.dispatchEvent(new CustomEvent('openai:set_globals',{detail:{globals:{widgetState}}}));
    document.querySelector('.send-row .iui-primary').click();
  });
  assert.equal(await p.evaluate(()=>calls.length),0);
  assert.doesNotMatch(await b.locator('textarea').inputValue(),/120 元/);
  await p.evaluate(()=>{window.openai.sendFollowUpMessage=()=>new Promise(resolve=>{window.finish=resolve;});});
  await click(a,'发送到当前对话');
  assert.ok(await a.getByText('等待确认…').isDisabled());
  await p.evaluate(()=>window.finish({cancelled:true}));
  assert.match(await a.getByRole('status').innerText(),/未发送/);
  assert.ok(await a.getByText('发送到当前对话').isEnabled());
});
test('script-free summary and failing UI leave adjacent conversation content intact',async()=>{
  const data=load('cost');
  data.fallback='<img src=x> 内容仍然可读';
  const html=build(data);
  const p=await browser.newPage({javaScriptEnabled:false});
  await p.setContent(html);
  assert.match(await p.locator('.fallback').innerText(),/仍然可读/);
  assert.equal(await p.locator('img').count(),0);
  const page=await browser.newPage();
  await page.setContent('<p id="before">宿主正文</p>'+html.replace('const redraw = new Set();','throw Error("fixture");'));
  assert.ok(await page.locator('.fallback').isVisible());
  assert.equal(await page.locator('#before').innerText(),'宿主正文');
  assert.ok(await page.locator('.reply').isHidden());
});

test('catalog, rich labels, media and HTTPS navigation use supplied data and explicit clicks',async()=>{
  const img='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  const items=load('resources').blocks[0].items.map((item,i)=>({...item,key:'doc-'+i,media:img,asOf:'样例',facts:[['资料类型','文档']]}));
  const p=await panel({type:'ui',title:'资料',fallback:'文档目录',followUp:'请讲解我选的内容。',blocks:[
    {kind:'rich',label:'说明',parts:[{style:'strong',text:'测试'},{style:'li',text:'第一条'},{style:'hint',text:'更多说明'}]},
    {kind:'catalog',label:'文档',items}
  ]});
  await click(p,'说明');
  assert.equal(await p.locator('li').textContent(),'第一条');
  await click(p,'界面通信');
  await p.waitForFunction(()=>document.querySelector('.iui-media').naturalWidth===1);
  assert.equal(await p.locator('dd').textContent(),'文档');
  assert.equal(await p.locator('img').count(),3);
  await click(p,'加入指令');
  assert.match(await p.locator('textarea').inputValue(),/界面通信（doc-1）/);
  await p.locator('a').evaluate(el=>el.click());
  assert.equal(await p.evaluate(()=>calls.length),0);
  assert.equal(p.context().pages().length,1);
});
test('draft clipboard denied, state save failure, stale restore and missing host have visible outcomes', async()=>{
  const p=await panel(load('cost'));
  await p.evaluate(()=>{
    openai.setWidgetState=async()=>{throw Error('unavailable')};
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw Error('denied')}}});
  });
  await click(p,'加入指令');
  await p.getByText('状态未保存，请保留需要的内容。').waitFor();
  await click(p,'复制草稿');
  assert.match(await p.getByRole('status').innerText(),/已选中草稿/);
  await p.evaluate(()=>{
    const widgetState={privateContent:{id:'unrelated',draft:'不应该出现'}};
    window.dispatchEvent(new CustomEvent('openai:set_globals',{detail:{globals:{widgetState}}}));
  });
  assert.doesNotMatch(await p.locator('textarea').inputValue(),/不应该出现/);
  assert.equal(await p.evaluate(()=>calls.length),0);
});
