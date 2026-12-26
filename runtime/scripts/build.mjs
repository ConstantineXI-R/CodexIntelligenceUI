import {readFileSync, writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {validateUI} from './schema.mjs';
import {requireEnabled} from './session.mjs';

function check(ok, field) {
  if (!ok) throw new Error('请检查 ' + field);
}
function str(s, max = 80) {
  return typeof s === 'string' && s.trim() && s.length <= max && !/[\u0000-\u001f\u2028-\u202e\u2066-\u2069]/.test(s);
}
function list(a, max, min = 1) {
  return Array.isArray(a) && a.length >= min && a.length <= max;
}
function unique(a) {
  return new Set(a).size === a.length;
}
function keys(obj, allowed) {
  check(obj && typeof obj === 'object' && !Array.isArray(obj) &&
    Object.keys(obj).every(k => allowed.split(' ').includes(k)), '字段名称或类型');
}

function validateCard(d) {
  check(['form','steps','compare'].includes(d?.type), 'type');
  const form = d.type === 'form', steps = d.type === 'steps';
  keys(d, 'type title followUp ' + (form ? 'fields' : steps ? 'items' : 'items metric unit'));
  check(str(d.title) && !/[【】]/.test(d.title), 'title');
  if (d.followUp !== undefined) check(str(d.followUp, 360), 'followUp');
  const rows = form ? d.fields : d.items;
  check(list(rows, form ? 8 : 24, form ? 1 : 2), '条目数');
  check(rows.every(r => str(r?.label, 60)) && unique(rows.map(r => r.label)), 'label 必须唯一');
  const chart = d.metric !== undefined;
  if (chart) check(str(d.metric, 32), 'metric');
  if (d.unit !== undefined) check(chart && str(d.unit, 16), 'unit');
  for (const r of rows) {
    if (form) {
      if (r.options !== undefined) {
        keys(r, 'label options');
        check(list(r.options, 12, 2) && r.options.every(x => str(x)) && unique(r.options), 'options');
      } else {
        keys(r, 'label min max step value unit');
        const {min, max, step, value} = r;
        check([min,max,step,value].every(Number.isSafeInteger) &&
          min < max && step > 0 && Number.isSafeInteger(max-min) &&
          (max-min)%step === 0 && value >= min && value <= max && (value-min)%step === 0, '滑块范围或步长');
        if (r.unit !== undefined) check(str(r.unit, 16), 'unit');
      }
      continue;
    }
    check(str(r.detail, 240), 'detail');
    if (steps) {
      keys(r, 'label nodes active detail');
      check(list(r.nodes, 12) && r.nodes.every(n => str(n, 32)), 'nodes');
      check(Number.isInteger(r.active) && r.active >= 0 && r.active < r.nodes.length, 'active');
    } else {
      keys(r, chart ? 'label value tags detail' : 'label tags detail');
      if (chart) check(Number.isFinite(r.value) && r.value >= 0, 'value');
      if (r.tags !== undefined) check(list(r.tags, 8, 0) && r.tags.every(t => str(t, 24)), 'tags');
    }
  }
}

export function validate(data) {
  if (data?.cards === undefined) return data?.type==='ui' ? validateUI([data]) : validateCard(data);
  keys(data, 'cards followUp');
  check(list(data.cards, 6), 'cards');
  if(data.followUp!==undefined) check(str(data.followUp, 360), 'followUp');
  for (const card of data.cards) {
    if(card?.type!=='ui') validateCard(card);
    check(card.followUp === undefined, '只需在外层写 followUp');
  }
  check(unique(data.cards.map(c => c.title)), '卡片标题不能重复');
  validateUI(data.cards);
}

function summary(c) {
  if (c.type==='ui') return c.fallback;
  if (c.type==='form') return c.fields.map(f=>f.label+' · '+(f.options?.join(' / ')??(f.value+(f.unit||'')))).join('，');
  return c.items.map(r=>r.label+(c.metric?' '+r.value+(c.unit||''):'')+' · '+r.detail).join(' ');
}
function escape(s) {
  return s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}
export function build(data) {
  requireEnabled();
  validate(data);
  const json = JSON.stringify(data).replaceAll('<', '\\u003c');
  const id = 'iui-' + randomUUID();
  const template = readFileSync(new URL('../assets/panel.html', import.meta.url), 'utf8');
  const cards = data.cards??[data];
  const staticText = cards.map(c=>'<p><strong>'+escape(c.title)+'</strong> '+escape(summary(c))+'</p>').join('');
  const assets = cards.some(c=>c.type==='ui') ? ['controls.js','figures.js','extras.js'] : [];
  let matrix=false, scatter=false;
  function collect(block) {
    if(block.kind==='matrix') matrix=true;
    if(block.axes || block.xValues) scatter=true;
    block.children?.forEach(collect);
  }
  cards.forEach(c=>c.blocks?.forEach(collect));
  if(matrix) assets.push('matrix.js');
  if(scatter) assets.push('scatter.js');
  const styles=matrix ? readFileSync(new URL('../assets/matrix.css',import.meta.url),'utf8') : '';
  const code = assets.map(f=>readFileSync(new URL('../assets/'+f,import.meta.url),'utf8')).join('\n');
  const html = template.replace('/*__MATRIX_CSS__*/',()=>styles).replaceAll('__ROOT__',id).replace('/*__UI__*/',()=>code)
    .replace(/__DATA__|__FALLBACK__/g,token=>token==='__DATA__'?json:staticText);
  check(Buffer.byteLength(html) < 1_000_000, '片段大小');
  return html;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try { requireEnabled(); }
  catch (err) { console.error(err.message); process.exit(1); }
  const [source, dest] = process.argv.slice(2);
  check(source && dest && /(?:^|[\\/])[a-z0-9]+(?:-[a-z0-9]+)*\.html$/.test(dest),
    '用法 node build.mjs 输入.json 输出路径/name.html');
  const raw = readFileSync(source === '-' ? 0 : source, 'utf8').replace(/^\uFEFF/, '');
  const html = build(JSON.parse(raw));
  writeFileSync(dest, html, {flag:'wx'});
  console.log(resolve(dest));
}
