import {test} from 'node:test';
import {createRequire} from 'node:module';
import {readFileSync,mkdirSync,writeFileSync,readdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {build} from '../runtime/scripts/build.mjs';
import {isolateThread} from './thread-fixture.mjs';
isolateThread(true);
const {chromium}=createRequire(import.meta.url)('playwright');
const {IUI_PREVIEW_DIR,IUI_RENDER}=process.env;
test('Visualize sandbox: both themes, keyboard, mobile layout, scripts and focus', {skip:!IUI_PREVIEW_DIR||!IUI_RENDER},async()=>{
  const out=resolve(IUI_PREVIEW_DIR);
  mkdirSync(out,{recursive:true});
  const folder=resolve('runtime/examples');
  const browser=await chromium.launch({channel:process.env.TEST_CHANNEL||'msedge'});
  const errors=[];
  try {
    const pages=await Promise.all([['light',736],['dark',320],['dark',736]].map(async([colorScheme,width])=>{
      const scale=width===736&&colorScheme==='dark'?1.25:1;
      const p=await browser.newPage({colorScheme,deviceScaleFactor:scale,viewport:{width:width*scale+32,height:1650}});
      p.setDefaultTimeout(7000);
      p.on('pageerror',e=>errors.push(e.message));
      await p.route('https://**',route=>route.abort());
      return {p,colorScheme,width};
    }));
    for(const file of readdirSync(folder).filter(n=>n.endsWith('.json'))){
      const key=file.slice(0,-5);
      const raw=join(out,key+'.html'), wrapped=join(out,key+'-wrapped.html');
      const example=JSON.parse(readFileSync(join(folder,file),'utf8'));
      writeFileSync(raw,build(example),{flag:'wx'});
      execFileSync('py',['-3.14','-X','utf8',IUI_RENDER,raw,wrapped],{stdio:'pipe'});
      await Promise.all(pages.map(async({p,colorScheme,width})=>{
        await p.goto(pathToFileURL(wrapped).href,{waitUntil:'domcontentloaded'});
        const f=p.frameLocator('iframe');
        const r=f.locator('section[aria-label="交互选项"]');
        await f.locator('.scene > strong').first().waitFor();
        const shot=name=>r.screenshot({path:join(out,name+'-'+colorScheme+'-'+width+'.png')});
        async function neutral(control) {
          const colors=await control.evaluate(el=>{
            const s=getComputedStyle(el);
            return [s.backgroundColor,s.color,s.outlineStyle,s.boxShadow];
          });
          for(const css of colors.slice(0,2)){
            const rgb=css.match(/[\d.]+/g).slice(0,3).map(Number);
            assert.ok(Math.max(...rgb)-Math.min(...rgb)<12,css);
          }
          assert.equal(colors[3],'none');
        }
        if(key==='shortlist') {
          const byName=name=>f.getByRole('button',{name,exact:true});
          const mark=name=>f.getByRole('checkbox',{name,exact:true});
          const checkWidth=async mode=>{
            const overflow=await r.evaluate(el=>el.scrollWidth-el.clientWidth);
            assert.ok(overflow<=1,[mode,width,overflow].join(' '));
          };
          assert.equal(await f.locator('.mx-row:visible:not(.mx-headings)').count(),4);
          assert.equal(await f.locator('.mx-blank:visible').count(),0);
          const controls=await f.locator('.mx-filters :is(input,select)').evaluateAll(els=>els.map(el=>{
            const rect=el.getBoundingClientRect();
            return {h:rect.height,y:rect.y};
          }));
          assert.ok(controls.every(c=>Math.abs(c.h-controls[0].h)<.5));
          assert.ok(Math.abs(controls[1].y-controls[2].y)<.5);
          if(width>540) assert.ok(Math.abs(controls[0].y-controls[2].y)<.5);
          await mark('轻羽 S').press('Space');
          await mark('长续航 Max').check();
          await neutral(mark('轻羽 S'));
          await checkWidth('list');
          await shot('choices');
          await byName('散点图').click();
          await byName('散点图').hover();
          await p.waitForTimeout(200);
          const contrast=await byName('散点图').evaluate(el=>{
            const style=getComputedStyle(el);
            return [style.backgroundColor,style.color];
          });
          assert.notEqual(contrast[0],contrast[1]);
          assert.equal(await f.locator('.iui-figure circle:not([stroke])').count(),4);
          if(width>=650) {
            const graph=await f.locator('.iui-figure').boundingBox();
            const panel=await f.locator('.mx-inspector').boundingBox();
            assert.ok(panel.x>=graph.x+graph.width && panel.width>180);
            const nav=await f.locator('.mx-plot .viz-row button').evaluateAll(nodes=>
              nodes.map(el=>el.getBoundingClientRect().top));
            assert.equal(nav.length,3);
            assert.ok(nav.every(y=>Math.abs(y-nav[0])<1));
            assert.ok(await f.locator('.mx-inspector').getByText('2,799 元').isVisible());
          }
          await checkWidth('scatter');
          await shot('xy');
          await byName('并排对比').click();
          await mark('只看差异').check();
          assert.equal(await f.locator('.mx-filters:visible,.mx-blank:visible,.mx-list:visible').count(),0);
          assert.equal(await f.getByRole('row').count(),4);
          await byName('首选 轻羽 S').click();
          await neutral(byName('首选 轻羽 S'));
          await byName('加入指令').click();
          await checkWidth('comparison');
          assert.match(await f.getByLabel('指令草稿').inputValue(),/首选 轻羽 S，备选 长续航 Max/);
          await byName('撤销').click();
          assert.equal(await f.getByLabel('指令草稿').inputValue(),example.followUp);
          await byName('重做').click();
          await shot('diff');
          await byName('列表').click();
          await mark('微光 Mini').check();
          await byName('并排对比').click();
          await checkWidth('three columns');
          const scroll=await f.locator('.mx-scroll').evaluate(el=>{
            const x=el.querySelector('th').getBoundingClientRect().left;
            el.scrollLeft=el.scrollWidth;
            return [el.scrollLeft,el.querySelector('th').getBoundingClientRect().left-x];
          });
          if(width===320) assert.ok(scroll[0]>0);
          assert.ok(Math.abs(scroll[1])<1);
        }
        if(key==='next'){
          const choice=f.getByRole('button',{name:'链表插入'});
          const neighbor=f.getByRole('button',{name:'通勤路线对比'});
          const before=await neighbor.boundingBox();
          await choice.click();
          await neutral(choice);
          assert.deepEqual(await neighbor.boundingBox(),before);
          assert.equal(await choice.getAttribute('aria-pressed'),'true');
          await shot('chosen');
        }
        if(key==='review'){
          await f.getByLabel('阅读',{exact:true}).check();
          await neutral(f.getByLabel('阅读',{exact:true}));
          await f.getByLabel('画图',{exact:true}).check();
          await neutral(f.getByLabel('画图',{exact:true}));
          await neutral(f.getByRole('progressbar').locator('.bar'));
        }
        const fields=f.locator('textarea,select,input:is([type=text],[type=date],[type=number])');
        const styles=el=>{
          const s=getComputedStyle(el);
          return [s.backgroundColor,s.borderColor,s.borderRadius,s.boxShadow,s.outlineStyle];
        };
        if(key==='cost') {
          const slider=f.getByRole('slider'), price=f.getByRole('spinbutton');
          for(const [command,value] of [['Home',1],['End',10],['Home',1],['ArrowRight',2],['ArrowRight',3],['ArrowRight',4],['ArrowRight',5]]){
            await slider.press(command);
            assert.equal(await slider.inputValue(),String(value));
            const a=await slider.boundingBox(), b=await price.boundingBox();
            assert.ok(Math.abs(a.height-b.height)<0.51,JSON.stringify({a,b}));
            if(width===736) {
              const delta=Math.abs(a.y+a.height/2-b.y-b.height/2);
              assert.ok(delta<=0.5,JSON.stringify({a,b,delta}));
              if([1,5,10].includes(value)) console.log(colorScheme,value,'center offset',delta);
            } else assert.ok(b.y>a.y+a.height);
            if(value===10) {
              await slider.evaluate(el=>el.blur());
              await shot('max');
            }
          }
          const check=f.getByLabel('加急配送');
          await check.check();
          await neutral(check);
          assert.equal(await check.evaluate(el=>getComputedStyle(el,'::after').content),'""');
          await shot('checked');
        }
        const reference=await f.getByLabel('指令草稿').count()?await f.getByLabel('指令草稿').evaluate(styles):null;
        for(const field of await fields.all()){
          if(!await field.isVisible()) continue;
          const before=await field.evaluate(styles);
          if(reference) assert.deepEqual(before,reference,key);
          await field.click();
          if(await field.evaluate(el=>el.tagName==='SELECT')) {
            const picker=await field.evaluate(el=>{
              const popup=getComputedStyle(el,'::picker(select)');
              const option=el.selectedOptions[0];
              return {
                open:el.matches(':open'), inset:getComputedStyle(el).paddingInlineEnd,
                chevron:getComputedStyle(el,'::picker-icon').width,
                radius:popup.borderRadius, delta:Math.abs(parseFloat(popup.width)-el.getBoundingClientRect().width),
                mark:getComputedStyle(option,'::checkmark').content,
                itemRadius:getComputedStyle(option).borderRadius,
                visible:option.getBoundingClientRect().width>0
              };
            });
            assert.ok(picker.open && picker.visible && picker.delta<1,JSON.stringify(picker));
            assert.equal(picker.inset,'16px');
            assert.equal(picker.chevron,'11px');
            assert.equal(picker.radius,'12px');
            assert.equal(picker.mark,'""');
            assert.equal(picker.itemRadius,'7px');
            await neutral(field.locator('option:checked'));
            const previous=await field.inputValue();
            await p.keyboard.press('ArrowDown');
            await p.keyboard.press('Escape');
            assert.equal(await field.inputValue(),previous);
            assert.ok(await field.evaluate(el=>!el.matches(':open')));
            if(key==='cost'){
              await field.click();
              await shot('shipping-open');
              await p.keyboard.press('ArrowDown');
              await p.keyboard.press('Enter');
              assert.equal(await field.inputValue(),'20 元');
              assert.equal(await f.locator('.iui-number').innerText(),'120 元');
              await field.click();
              await f.locator('.scene > strong').first().click();
              assert.ok(await field.evaluate(el=>!el.matches(':open')));
              await field.click();
              await field.locator('option[value="10 元"]').click();
              assert.equal(await f.locator('.iui-number').innerText(),'110 元');
            }
          }
          assert.deepEqual(await field.evaluate(styles),before,key+' pointer focus');
          assert.deepEqual(before.slice(2),['10px','none','none']);
        }
        if(key==='cost'){
          await f.getByLabel('加急配送').uncheck();
          await f.getByRole('slider').press('Tab');
          const price=f.getByRole('spinbutton');
          assert.ok(await price.evaluate(el=>el===document.activeElement));
          const keyboardStyle=await price.evaluate(styles);
          assert.deepEqual(keyboardStyle.slice(0,4),reference.slice(0,4));
          assert.equal(keyboardStyle[4],'solid');
          await price.click();
          assert.deepEqual(await price.evaluate(styles),reference);
          const draft=f.getByLabel('指令草稿');
          const initial=await draft.evaluate(el=>{
            const label=el.labels[0];
            return {gap:el.getBoundingClientRect().top-label.getBoundingClientRect().bottom,
              height:el.offsetHeight, radius:getComputedStyle(el).borderRadius};
          });
          assert.ok(initial.gap>=10 && initial.gap<=11,JSON.stringify(initial));
          assert.equal(initial.height,70);
          assert.equal(initial.radius,'10px');
          const original=await draft.inputValue();
          await f.getByText('指令草稿',{exact:true}).click();
          assert.ok(await draft.evaluate(el=>el===document.activeElement));
          await draft.fill('多行草稿\n'.repeat(6));
          assert.ok(await draft.evaluate(el=>el.offsetHeight>70 && el.scrollHeight<=el.clientHeight+1));
          await draft.fill(original);
          await f.getByRole('slider').press('ArrowRight');
          assert.equal(await f.locator('.iui-number').innerText(),'120 元');
          await f.getByText('加入指令',{exact:true}).click();
          assert.match(await f.getByLabel('指令草稿').inputValue(),/120 元/);
        }
        const layout=await r.evaluate(el=>({
          width:el.clientWidth, overflow:el.scrollWidth-el.clientWidth,
          scheme:matchMedia('(prefers-color-scheme: dark)').matches,
          theme:getComputedStyle(el).getPropertyValue('--foreground')
        }));
        assert.ok(layout.theme.trim(),key);
        assert.equal(layout.scheme,colorScheme==='dark');
        assert.ok(layout.width<=width+1&&layout.width>width-70,JSON.stringify(layout));
        assert.ok(layout.overflow<=1,key+' '+JSON.stringify(layout));
        if(['cost','function','network','review'].includes(key))
          await shot(key);
      }));
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
});
