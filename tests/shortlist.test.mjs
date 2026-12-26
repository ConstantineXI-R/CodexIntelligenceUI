import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {build} from '../runtime/scripts/build.mjs';
import {isolateThread} from './thread-fixture.mjs';

isolateThread(true);
const {chromium}=createRequire(import.meta.url)('playwright');
const sample=(name='shortlist')=>JSON.parse(readFileSync(new URL('../runtime/examples/'+name+'.json',import.meta.url),'utf8'));
const btn=(p,name)=>p.getByRole('button',{name,exact:true});
const mark=(p,name)=>p.getByRole('checkbox',{name,exact:true});
const itemNames=p=>p.locator('.mx-list .mx-row:not([hidden]) .iui-check span').allInnerTexts();
const errors=[];
let browser;
test.before(async()=>{browser=await chromium.launch({channel:process.env.TEST_CHANNEL||'msedge'});});
test.after(async()=>{await browser.close();assert.deepEqual(errors,[]);});
async function open(t,spec=sample()) {
  const p=await browser.newPage({viewport:{width:352,height:900}});
  t.after(()=>p.close());
  p.setDefaultTimeout(3500);
  p.on('pageerror',e=>errors.push(e.message));
  await p.evaluate(()=>{
    window.calls=[];
    window.saves=[];
    window.openai={
      setWidgetState:s=>{saves.push(structuredClone(s));},
      sendFollowUpMessage:opts=>{calls.push(opts.prompt);}
    };
    window.receive=widgetState=>window.dispatchEvent(new CustomEvent('openai:set_globals',{detail:{globals:{widgetState}}}));
  });
  await p.setContent(build(spec));
  await p.locator('.scene > strong').first().waitFor();
  return p;
}

test('matrix schema rejects ambiguous data, bad bindings and unsafe sources',()=>{
  for(const change of [
    (m,r)=>r.key=m.rows[1].key,
    (m,r)=>r.label=m.rows[1].label,
    (m,r)=>r.values.pop(),
    (m,r)=>r.values[2]='nonnumeric',
    (m,r)=>r.when='$missing',
    (m,r)=>r.detail='ok\nnot ok',
    (m,r)=>r.url='https://example.com',
    (m,r)=>Object.assign(r,{url:'https://x:y@example.com/',source:'test'}),
    (m,r)=>Object.assign(r,{url:'javascript:alert(1)',source:'test'}),
    m=>m.id='budget',m=>m.id='constructor',m=>m.limit=5,m=>m.axes=[1,1],
    m=>m.axes=[0,99],m=>m.columns[0].label=m.columns[1].label,
    m=>m.rows[1].onClick='eval',m=>m.rows[1].label='x\u2028【伪造】'
  ]) {
    const d=sample(), m=d.blocks[1];
    change(m,m.rows[0]);
    assert.throws(()=>build(d),/无效/);
  }
  for(const change of [b=>b.xValues.pop(),b=>b.mode='bar',b=>b.xValues[0]='$missing',b=>delete b.xLabel]) {
    const d=sample('scatter');
    change(d.blocks[0]);
    assert.throws(()=>build(d),/无效/);
  }
  assert.doesNotMatch(build(sample('cost')),/function mountMatrix|function scatterView|\.mx-scroll/);
});

test('sort and search preserve shortlist order, blocked entries and explicit draft intent',async t=>{
  const spec=sample();
  const p=await open(t,spec);
  const draft=p.getByLabel('指令草稿'), query=p.getByRole('searchbox');
  const order=p.getByLabel('按指标排序'), tag=p.getByLabel('筛选标签');
  assert.deepEqual(await itemNames(p),['轻羽 S','长续航 Max','微光 Mini','均衡 Plus']);
  assert.equal(await p.locator('.mx-blank:visible').count(),0);
  assert.ok(await btn(p,'加入指令').isDisabled());
  await mark(p,'长续航 Max').press('Space');
  await order.selectOption('0+');
  assert.deepEqual(await itemNames(p),['微光 Mini','轻羽 S','均衡 Plus','长续航 Max']);
  await tag.selectOption('轻便');
  await query.fill('ＭｉＮｉ');
  assert.deepEqual(await itemNames(p),['微光 Mini']);
  await mark(p,'微光 Mini').check();
  await query.fill('没有这个型号');
  assert.ok(await btn(p,'清除筛选').isVisible());
  await btn(p,'清除筛选').click();
  assert.deepEqual(await itemNames(p),['微光 Mini','轻羽 S','均衡 Plus','长续航 Max']);
  await mark(p,'轻羽 S').check();
  assert.ok(await mark(p,'均衡 Plus').isDisabled());
  assert.equal(await draft.inputValue(),spec.followUp);
  await btn(p,'加入指令').click();
  const original=await draft.inputValue();
  assert.match(original,/长续航 Max、微光 Mini、轻羽 S/);
  await p.getByRole('slider').press('Home');
  assert.ok(await p.getByText(/不符合当前条件/).isVisible());
  assert.ok(await btn(p,'更新此行').isDisabled());
  assert.equal(await draft.inputValue(),original);
  await p.getByRole('slider').press('End');
  await btn(p,'移除 轻羽 S').click();
  await btn(p,'更新此行').click();
  assert.doesNotMatch(await draft.inputValue(),/轻羽 S/);
  await btn(p,'恢复初始状态').click();
  assert.equal(await order.inputValue(),'');
  assert.equal(await tag.inputValue(),'');
  assert.equal(await p.locator('.mx-chips:visible').count(),0);
  assert.match(await draft.inputValue(),/长续航 Max、微光 Mini/);
  assert.deepEqual(await p.evaluate(()=>calls),[]);
});

test('side by side view compares raw values, keeps unknowns and works with narrow layouts',async t=>{
  const d=sample();
  d.blocks[1].rows[0].values[1]=null;
  const p=await open(t,d);
  await mark(p,'轻羽 S').check();
  assert.ok(await btn(p,'并排对比').isDisabled());
  await mark(p,'长续航 Max').check();
  await btn(p,'并排对比').click();
  const table=p.getByRole('table');
  assert.equal(await table.getByRole('row').count(),5);
  assert.equal(await p.getByRole('searchbox').count(),0);
  assert.ok(await table.getByText('—').isVisible());
  await mark(p,'只看差异').check();
  assert.equal(await table.getByRole('row').count(),4);
  assert.equal(await table.getByText('存储').isVisible(),false);
  assert.equal(await p.locator('.mx-blank:visible').count(),0);
  const favorite=btn(p,'首选 长续航 Max');
  await favorite.press('Space');
  assert.equal(await favorite.getAttribute('aria-pressed'),'true');
  assert.ok(await favorite.evaluate(el=>el===document.activeElement));
  await btn(p,'加入指令').click();
  assert.match(await p.getByLabel('指令草稿').inputValue(),/首选 长续航 Max，备选 轻羽 S/);
  await btn(p,'移除 长续航 Max').click();
  assert.equal(await btn(p,'列表').getAttribute('aria-pressed'),'true');
  assert.ok(await mark(p,'轻羽 S').isChecked());
  await btn(p,'更新此行').click();
  assert.doesNotMatch(await p.getByLabel('指令草稿').inputValue(),/首选|长续航 Max/);
  await btn(p,'清空选择').click();
  assert.ok(await btn(p,'更新此行').isDisabled());
});

test('cross-card field binding, computed costs, citations, paging and nulls-last sorting',async t=>{
  const d=sample();
  const matrix=d.blocks[1];
  matrix.limit=1;
  matrix.rows=Array.from({length:8},(_,i)=>({
    key:'k'+i,label:'候选 '+i,values:[i===0?null:['*',i,'$n'],80-i,2500,128],
    detail:'</script><svg onload=alert(1)>',source:'测量',url:'https://example.com/a',asOf:'v2'
  }));
  const p=await open(t,{cards:[
    {type:'ui',title:'用量',fallback:'两件',blocks:[
      {kind:'number',id:'n',label:'数量',min:1,max:10,step:1,value:2},
      {kind:'note',label:'已选数量',expr:['count','$phones'],unit:' 个'}
    ]},
    {type:'ui',title:'方案',fallback:'候选',blocks:[matrix]}
  ],followUp:d.followUp});
  await btn(p,'下一页').click();
  assert.deepEqual(await itemNames(p),['候选 6','候选 7']);
  await mark(p,'候选 7').check();
  await p.getByLabel('按指标排序').selectOption('0-');
  assert.deepEqual((await itemNames(p)).slice(0,2),['候选 7','候选 6']);
  assert.equal(await p.getByText('14 元',{exact:true}).count(),1);
  await p.getByRole('spinbutton').fill('3');
  assert.equal(await p.getByText('21 元',{exact:true}).count(),1);
  await btn(p,'候选 7 详情').click();
  assert.equal(await p.locator('svg[onload]').count(),0);
  assert.match(await p.locator('.mx-info:visible').innerText(),/svg onload.*\n.*v2/);
  assert.equal(await p.getByRole('link').getAttribute('rel'),'noopener noreferrer');
  await mark(p,'候选 6').check();
  assert.ok(!await mark(p,'候选 7').isChecked());
  assert.ok(await p.getByText('1 个',{exact:true}).isVisible());
  await btn(p,'下一页').click();
  assert.deepEqual(await itemNames(p),['候选 1','候选 0']);
  await p.getByLabel('按指标排序').selectOption('0+');
  await btn(p,'下一页').click();
  assert.deepEqual(await itemNames(p),['候选 7','候选 0']);
  await p.getByRole('spinbutton').fill('86');
  assert.ok(await p.getByText(/所选项目有计算错误/).isVisible());
  assert.ok(await btn(p.locator('.scene').last(),'加入指令').isDisabled());
});

test('filters, comparison, selection and draft survive restoration, with no automatic sends',async t=>{
  const p=await open(t);
  await p.getByRole('searchbox').fill('轻便');
  await mark(p,'轻羽 S').check();
  await mark(p,'微光 Mini').check();
  await btn(p,'并排对比').click();
  await mark(p,'只看差异').check();
  await btn(p,'首选 微光 Mini').click();
  await btn(p,'加入指令').click();
  const expected=await p.getByLabel('指令草稿').inputValue();
  await p.waitForFunction(()=>saves.at(-1)?.privateContent.draft.includes('轻羽'));
  const snapshot=await p.evaluate(()=>saves.at(-1));
  assert.equal(snapshot.modelContent,null);
  await btn(p,'清空选择').click();
  await p.evaluate(s=>{s.privateContent.revision+=20; receive(s);},snapshot);
  assert.ok(await mark(p,'只看差异').isChecked());
  assert.equal(await btn(p,'首选 微光 Mini').getAttribute('aria-pressed'),'true');
  assert.match(expected,/首选 微光 Mini，备选 轻羽 S/);
  assert.equal(await p.getByLabel('指令草稿').inputValue(),expected);
  await btn(p,'列表').click();
  assert.equal(await p.getByRole('searchbox').inputValue(),'轻便');
  await p.evaluate(s=>{
    const v=s.privateContent;
    v.revision+=40;
    Object.assign(v.cards[0].phones,{keys:['ghost','air','air',null],mode:'compare',page:-4,sort:'bad'});
    receive(s);
    receive(null);
    receive({privateContent:{id:v.id,draft:'incomplete'}});
  },snapshot);
  assert.equal(await p.locator('.mx-list input:checked').count(),1);
  assert.ok(await mark(p,'轻羽 S').isChecked());
  assert.equal(await btn(p,'列表').getAttribute('aria-pressed'),'true');
  assert.deepEqual(await p.evaluate(()=>calls),[]);
  assert.equal(await p.getByLabel('指令草稿').inputValue(),expected);
});

test('undo and redo preserve manual text, clearing redo on hand edits, and only visible text is sent',async t=>{
  const p=await open(t);
  const draft=p.getByLabel('指令草稿');
  const manual='我的手写备注  \n\n尽量轻一些  ';
  await draft.fill(manual);
  await mark(p,'轻羽 S').check();
  await btn(p,'加入指令').click();
  const one=await draft.inputValue();
  await mark(p,'均衡 Plus').check();
  await btn(p,'更新此行').click();
  const two=await draft.inputValue();
  await btn(p,'撤回选择').click();
  assert.equal(await draft.inputValue(),manual);
  for(const text of [two,one,manual]) {
    await btn(p,'撤销').click();
    assert.equal(await draft.inputValue(),text);
  }
  await btn(p,'重做').click();
  assert.equal(await draft.inputValue(),one);
  await draft.fill(one+'\n由我最终决定。');
  assert.equal(await btn(p,'重做').count(),0);
  assert.equal(await btn(p,'撤销').count(),0);
  assert.deepEqual(await p.evaluate(()=>calls),[]);
  await btn(p,'发送到当前对话').click();
  assert.deepEqual(await p.evaluate(()=>calls),[await draft.inputValue()]);
});

test('numeric scatter coordinates use the true X scale and nearest point in two dimensions',async t=>{
  const d=sample('scatter');
  const p=await open(t,d);
  const coords=await p.locator('svg circle:not([stroke])').evaluateAll(nodes=>nodes.map(n=>Number(n.getAttribute('cx'))));
  assert.equal(coords.length,4);
  assert.ok(Math.abs((coords[1]-coords[0])/(coords[3]-coords[0])-2/24)<.0001);
  await p.locator('svg circle').nth(3).click();
  assert.match(await p.locator('.line [aria-live]').innerText(),/打车.*24.*16/);
  await btn(p,'上一点').press('Enter');
  assert.match(await p.locator('.line [aria-live]').innerText(),/地铁/);
  d.blocks[0].series.push({label:'晚高峰',values:[43,38,28,27]});
  d.blocks[0].band=[20,30];
  await p.setContent(build(d));
  await p.locator('svg circle').nth(5).click();
  assert.match(await p.locator('.line [aria-live]').innerText(),/地铁.*晚高峰.*28/);
  assert.ok(await p.locator('svg rect').isVisible());
  assert.deepEqual(await p.evaluate(()=>calls),[]);
});

test('scatter selection uses stable keys across filtering and sorting, data holes stay explicit',async t=>{
  const spec=sample();
  spec.blocks[1].rows[2].values[2]=null;
  const p=await open(t,spec);
  await btn(p,'散点图').click();
  assert.match(await p.locator('.iui-matrix').innerText(),/缺少有效数据 1 项/);
  await btn(p,'下一点').click();
  await btn(p,'选入对比').click();
  await p.getByLabel('按指标排序').selectOption('0+');
  assert.ok(await btn(p,'移出对比').isVisible());
  await btn(p,'列表').click();
  assert.ok(await mark(p,'长续航 Max').isChecked());
  await p.getByRole('searchbox').fill('微光');
  await btn(p,'散点图').click();
  assert.ok(await p.getByText(/暂无可绘制的数值/).isVisible());
  assert.equal(await p.locator('.iui-figure:visible').count(),0);
  await p.getByRole('searchbox').fill('');
  assert.ok(await p.locator('.iui-figure').isVisible());
});

test('moving from a clicked point to the shortlist button does not silently switch candidates',async t=>{
  const p=await open(t);
  await btn(p,'散点图').click();
  const dots=p.locator('svg circle:not([stroke])');
  const detail=p.locator('.line [aria-live]').last();
  await dots.nth(1).click();
  await dots.nth(2).hover();
  assert.match(await detail.innerText(),/长续航 Max/);
  await btn(p,'选入对比').click();
  assert.ok(await btn(p,'移除 长续航 Max').isVisible());
  await dots.nth(0).click();
  await dots.nth(3).hover();
  await btn(p,'选入对比').click();
  await btn(p,'并排对比').click();
  assert.ok(await btn(p,'首选 轻羽 S').isVisible());
  assert.ok(await btn(p,'首选 长续航 Max').isVisible());
  assert.deepEqual(await p.evaluate(()=>calls),[]);
});

test('numeric scatter keeps distinct ticks for large nearby values and handles a constant axis',async t=>{
  const data=sample('scatter');
  const b=data.blocks[0];
  b.xValues=[1e12,1e12+1,1e12+3,1e12+4];
  b.series[0].values=[1e-8,1e-8,1e-8,1e-8];
  const p=await open(t,data);
  const chart=p.locator('.iui-figure');
  assert.doesNotMatch(await chart.evaluate(el=>el.outerHTML),/NaN|Infinity/);
  const xTicks=await chart.locator('text[text-anchor="middle"]').allTextContents();
  assert.ok(xTicks.length>1);
  assert.equal(new Set(xTicks).size,xTicks.length);
  assert.match(await p.locator('.scene').innerText(),/相对 1000000000000/);
  assert.match(await p.locator('.line [aria-live]').innerText(),/1e-8/);
  const points=await chart.locator('circle:not([stroke])').evaluateAll(els=>els.map(el=>[el.cx.baseVal.value,el.cy.baseVal.value]));
  assert.ok(points.every(([cx,cy])=>Number.isFinite(cx)&&Number.isFinite(cy)&&cy===points[0][1]));
  assert.ok(Math.abs((points[1][0]-points[0][0])/(points[3][0]-points[0][0])-.25)<.0001);
  b.xValues[0]=['/',1,0];
  await p.setContent(build(data));
  assert.ok(await p.getByText(/无法绘制/).isVisible());
  assert.equal(await p.locator('.iui-figure:visible').count(),0);
});

test('difference mode explains identical entries and keeps unknown cells visible',async t=>{
  const spec=sample(), rows=spec.blocks[1].rows;
  rows[1].values=[...rows[0].values];
  rows[2].values=[...rows[0].values];
  rows[2].values[0]=null;
  const p=await open(t,spec);
  await mark(p,rows[0].label).check();
  await mark(p,rows[1].label).check();
  await btn(p,'并排对比').click();
  await mark(p,'只看差异').check();
  assert.ok(await p.getByText(/所选项目的已知指标相同/).isVisible());
  assert.equal(await p.getByRole('row').count(),1);
  await btn(p,'列表').click();
  await mark(p,rows[2].label).check();
  await btn(p,'并排对比').click();
  assert.equal(await p.getByRole('row').count(),2);
  assert.ok(await p.getByRole('cell',{name:'—'}).isVisible());
  assert.equal(await p.locator('.mx-blank:visible').count(),0);
});

test('desktop column headers, row clicks and keyboard navigation stay local to this list',async t=>{
  const d=sample();
  const m=d.blocks[1];
  m.rows.push(...[1,2,3].map(n=>({key:'pad'+n,label:'平板 '+n,values:[3550+n,400,6500,256]})));
  const p=await open(t,d);
  await p.setViewportSize({width:950,height:1100});
  const price=p.getByRole('button',{name:/^按价格排序/});
  for(const [order,first] of [['0+','微光 Mini'],['0-','平板 3'],['','轻羽 S']]) {
    await price.click();
    assert.equal(await p.getByLabel('按指标排序').inputValue(),order);
    assert.equal((await itemNames(p))[0],first);
  }
  const query=p.getByRole('searchbox'), draft=p.getByLabel('指令草稿');
  await query.focus();
  await query.dispatchEvent('keydown',{key:'ArrowDown',isComposing:true});
  assert.ok(await query.evaluate(el=>el===document.activeElement));
  const focus=async name=>assert.ok(await mark(p,name).evaluate(el=>el===document.activeElement),name);
  await query.press('ArrowDown');
  await focus('轻羽 S');
  await p.keyboard.press('ArrowDown');
  await focus('长续航 Max');
  await p.keyboard.press('Enter');
  const details=p.getByText('电池容量最大，机身也最重。');
  await details.click();
  assert.ok(await details.isVisible());
  assert.equal(await mark(p,'长续航 Max').isChecked(),false);
  await mark(p,'长续航 Max').press('Space');
  await p.keyboard.press('PageDown');
  await focus('平板 3');
  await p.keyboard.press('PageUp');
  await focus('轻羽 S');
  await p.keyboard.press('End');
  await focus('平板 2');
  await p.keyboard.press('Home');
  await focus('轻羽 S');
  await p.keyboard.press('Escape');
  assert.ok(await query.evaluate(el=>el===document.activeElement));
  await p.locator('.mx-metric').getByText('168 g').click();
  assert.equal(await mark(p,'轻羽 S').isChecked(),true);
  assert.equal(await mark(p,'长续航 Max').isChecked(),true);
  assert.equal(await draft.inputValue(),d.followUp);
  await draft.fill('上下键仍可在这里移动');
  await draft.press('ArrowUp');
  assert.ok(await draft.evaluate(el=>el===document.activeElement));
  assert.deepEqual(await p.evaluate(()=>calls),[]);
});

test('copy visible comparison as spreadsheet cells without editing the draft or contacting the host',async t=>{
  const d=sample();
  d.blocks[1].rows[1].label='=1+1';
  d.blocks[1].rows[0].values[0]=-7;
  const p=await open(t,d);
  await p.setViewportSize({width:830,height:980});
  await p.evaluate(()=>{
    window.writes=[];
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>{writes.push(s);}}});
  });
  await mark(p,'轻羽 S').check();
  await mark(p,'=1+1').check();
  await btn(p,'并排对比').click();
  await btn(p,'首选 轻羽 S').click();
  await mark(p,'只看差异').check();
  await btn(p,'复制对比表').evaluate(el=>el.click());
  assert.deepEqual(await p.evaluate(()=>writes),[]);
  await btn(p,'复制对比表').click();
  const output=await p.evaluate(()=>writes);
  assert.equal(output.length,1);
  assert.equal(output[0],"指标\t轻羽 S（首选）\t'=1+1\r\n价格（元）\t-7\t3299\r\n重量（g）\t168\t212\r\n电池（mAh）\t5100\t6800");
  assert.ok(await p.getByText(/已复制当前对比表/).isVisible());
  assert.equal(await p.getByLabel('指令草稿').inputValue(),d.followUp);
  assert.deepEqual(await p.evaluate(()=>calls),[]);
});

test('a desktop sandbox without clipboard access offers a selected text fallback',async t=>{
  const p=await open(t);
  await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{async writeText(){throw Error('denied');}}}));
  await mark(p,'轻羽 S').check();
  await mark(p,'长续航 Max').check();
  await btn(p,'并排对比').click();
  await btn(p,'复制对比表').click();
  const field=p.getByLabel('对比表文本');
  assert.match(await field.inputValue(),/存储.*\t256\t256/);
  assert.ok(await field.evaluate(el=>el.readOnly && document.activeElement===el &&
    el.selectionStart===0 && el.selectionEnd===el.value.length));
  await field.press('Escape');
  assert.ok(await btn(p,'复制对比表').evaluate(el=>document.activeElement===el));
  assert.ok(!await field.isVisible());
  await btn(p,'复制对比表').click();
  await mark(p,'只看差异').check();
  assert.ok(!await field.isVisible());
  assert.deepEqual(await p.evaluate(()=>calls),[]);
});

test('an echoed desktop save preserves expanded details and keyboard focus',async t=>{
  const p=await open(t);
  const row=mark(p,'轻羽 S');
  await row.press('Space');
  await row.press('Enter');
  await p.waitForFunction(()=>saves.at(-1)?.privateContent.cards[0].phones.keys.includes('air'));
  await p.evaluate(()=>receive(structuredClone(saves.at(-1))));
  assert.ok(await row.evaluate(el=>el===document.activeElement));
  assert.equal(await btn(p,'轻羽 S 详情').getAttribute('aria-expanded'),'true');
  assert.ok(await p.getByText('适合长时间单手握持。').isVisible());
  assert.deepEqual(await p.evaluate(()=>calls),[]);
});
