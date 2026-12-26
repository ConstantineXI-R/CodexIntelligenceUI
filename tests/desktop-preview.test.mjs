import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {build} from '../runtime/scripts/build.mjs';
import {isolateThread} from './thread-fixture.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
const {IUI_PREVIEW_HTML,IUI_PREVIEW_DIR}=process.env;
isolateThread(true);
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const template=read('tools/preview.html');
const sample=JSON.parse(read('runtime/examples/shortlist.json'));
const panel=template.replace('<!-- PANEL -->',()=>build(sample));
const btn=(p,name)=>p.getByRole('button',{name,exact:true});

test('Windows desktop offline preview follows resizing at 100%, 125% and 150% display scale',async()=>{
  const browser=await chromium.launch({channel:process.env.TEST_CHANNEL||'msedge'});
  const errors=[];
  try {
    if(IUI_PREVIEW_DIR) mkdirSync(IUI_PREVIEW_DIR,{recursive:true});
    for(const [scale,colorScheme] of [[1,'light'],[1.25,'dark'],[1.5,'light']]) {
      const p=await browser.newPage({colorScheme,deviceScaleFactor:scale,viewport:{width:1250,height:920}});
      p.setDefaultTimeout(4500);
      p.on('pageerror',e=>errors.push(e.message));
      p.on('console',msg=>{if(msg.type()==='error') errors.push(msg.text());});
      await p.route(/^https?:/,route=>{errors.push(route.request().url());return route.abort();});
      if(IUI_PREVIEW_HTML) await p.goto(pathToFileURL(resolve(IUI_PREVIEW_HTML)).href);
      else await p.setContent(panel);
      assert.equal(await p.evaluate(()=>typeof window.openai),'undefined');
      assert.equal(await btn(p,'发送到当前对话').count(),0);
      const shot=async name=>{
        if(IUI_PREVIEW_DIR) {
          await p.mouse.move(0,0);
          await p.screenshot({path:join(IUI_PREVIEW_DIR,'desktop-'+scale+'-'+name+'.png'),fullPage:true});
        }
      };
      await p.locator('.mx-metric').getByText('168 g').click();
      await p.getByRole('checkbox',{name:'长续航 Max'}).check();
      await shot('list');
      await btn(p,'散点图').click();
      await btn(p,'下一点').click();
      for(const width of [1250,784,698,697,540,930]) {
        await p.setViewportSize({width,height:940});
        await p.waitForFunction(()=>{
          const svg=document.querySelector('svg.iui-figure');
          return svg?.clientWidth>0 && Math.abs(svg.clientWidth-svg.viewBox.baseVal.width)<=1;
        });
        const geometry=await p.evaluate(()=>{
          const q=s=>document.querySelector(s);
          const card=q('.iui-matrix'), graph=q('svg.iui-figure');
          const nav=[...card.querySelectorAll('.mx-plot .viz-row button')].map(el=>el.getBoundingClientRect());
          const info=q('.mx-inspector').getBoundingClientRect(), plot=graph.getBoundingClientRect();
          const labels=[...graph.querySelectorAll('text')].map(t=>t.getBBox());
          return {
            overflow:document.documentElement.scrollWidth-innerWidth, width:card.clientWidth,
            horizontal:info.width>0 && info.left>plot.right,
            below:nav.some(n=>Math.abs(n.top-nav[0].top)>1),
            labelsFit:labels.every(b=>b.x>=-1 && b.y>=-1 && b.x+b.width<=graph.viewBox.baseVal.width+1 && b.y+b.height<=graph.viewBox.baseVal.height+1)
          };
        });
        assert.ok(geometry.overflow<=1,JSON.stringify(geometry));
        assert.equal(geometry.horizontal,geometry.width>=650);
        assert.ok(geometry.labelsFit,JSON.stringify(geometry));
        if(geometry.horizontal) {
          assert.equal(geometry.below,false);
          assert.ok(await p.locator('.mx-inspector strong').getByText('长续航 Max').isVisible());
        }
      }
      await shot('plot');
      await btn(p,'并排对比').click();
      await p.getByRole('checkbox',{name:'只看差异'}).check();
      await btn(p,'首选 长续航 Max').click();
      await btn(p,'加入指令').click();
      await shot('comparison');
      await btn(p,'选中草稿以复制').click();
      const draft=p.getByLabel('指令草稿');
      assert.match(await draft.inputValue(),/首选 长续航 Max，备选 轻羽 S/);
      assert.ok(await draft.evaluate(el=>el.selectionStart===0 && el.selectionEnd===el.value.length));
      await p.close();
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
});
