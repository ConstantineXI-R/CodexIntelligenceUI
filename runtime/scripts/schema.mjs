const inputs = 'range number text textarea date radio check select tabs tasks quiz'.split(' ');
const unary = ['not','neg','sin','cos','abs','sqrt','round','count'];
const binary = ['+','-','*','/','pow','min','max','==','>','<','>=','<=','and','or'];
const isNum = Number.isFinite;
function need(ok, message) {
  if (!ok) throw new Error('组件配置无效 · '+message);
}
function text(v, n=100) {
  return typeof v === 'string' && v.trim() && v.length<=n && !/[\u0000-\u001f\u2028-\u202e\u2066-\u2069]/u.test(v);
}
function list(v, max=24) {return Array.isArray(v) && v.length && v.length<=max;}
function fields(obj,names) {
  const allowed = new Set(names.split(' '));
  need(obj && Object.getPrototypeOf(obj)===Object.prototype && Object.keys(obj).every(k=>allowed.has(k)),names);
}
function date(x) {
  return /^\d{4}-\d\d-\d\d$/.test(x) && isNum(Date.parse(x)) && new Date(x).toISOString().slice(0,10)===x;
}
function link(v) {
  need(text(v,2048) && /^https:\/\//i.test(v),'仅支持 HTTPS 来源');
  const u = new URL(v);
  need(!u.username && !u.password,'来源不允许凭据');
}
function validateInput(b) {
  const {kind:k,value:v,options:o}=b;
  if (k==='range'||k==='number') {
    fields(b,'kind id label when unit min max step value');
    const {min,max,step}=b;
    need([min,max,step,v].every(n=>isNum(n)&&Math.abs(n)<=1e12) &&
      min<max && v>=min && v<=max && step>0 && (max-min)/step<=1e7 &&
      [max,v].every(x=>Math.abs((x-min)/step-Math.round((x-min)/step))<1e-6),b.label);
    if (b.unit!==undefined) need(text(b.unit,16),'单位');
  } else if (k==='check') {
    fields(b,'kind id label when value');
    need(v===undefined || typeof v==='boolean',b.label);
  } else if (['text','textarea','date'].includes(k)) {
    fields(b,'kind id label when required value');
    need(b.required===undefined || typeof b.required==='boolean',b.label);
    need(v===undefined || (typeof v==='string' && (k==='date' ? date(v) : v.length<=(k==='text'?256:4000))),b.label);
  } else {
    fields(b,'kind id label when options'+(k==='quiz'?' answer explain':k==='tasks'?'':' value'));
    need(list(o,24) && o.every(s=>text(s,80)) && o.length===new Set(o).size,b.label);
    if (k==='quiz') need(o.includes(b.answer) && text(b.explain,320),'答案');
    if (v!==undefined) need(o.includes(v),b.label);
  }
}

export function validateUI(cards) {
  const ids=new Set(), refs=new Set();
  let budget=3500, nodes=0;
  function register(id) {
    need(text(id,32) && /^[A-Za-z][A-Za-z0-9_]*$/.test(id) &&
      !['x','constructor','prototype','__proto__'].includes(id) && !ids.has(id),'字段标识重复或无效');
    ids.add(id);
  }
  function expr(e,x=false,depth=0) {
    need(--budget>=0 && depth<14,'表达式过长');
    if (isNum(e)||typeof e==='boolean') return;
    if (text(e,256)) {
      if (e.startsWith('$') && !(x && e==='$x')) refs.add(e.slice(1));
      return;
    }
    need(Array.isArray(e) && e.length>=2,'表达式');
    const [op,...args]=e;
    const n=unary.includes(op)?1:binary.includes(op)?2:op==='if'?3:0;
    need(n===args.length,'运算符或参数数量');
    args.forEach(a=>expr(a,x,depth+1));
  }
  function matrix(b) {
    fields(b,'kind label id when columns rows limit axes');
    register(b.id);
    need(list(b.columns,8) && list(b.rows,48) && b.rows.length>=2,'对比表的行列数');
    for(const col of b.columns) {
      fields(col,'label unit');
      need(text(col.label,28) && (col.unit===undefined || text(col.unit,12)),'指标');
    }
    need(new Set(b.columns.map(c=>c.label.trim())).size===b.columns.length,'指标重名');
    if(b.limit!==undefined) need(Number.isInteger(b.limit) && b.limit>=1 && b.limit<=4,'最多可选 1 至 4 项');
    if(b.axes!==undefined) {
      need(Array.isArray(b.axes) && b.axes.length===2 && b.axes[0]!==b.axes[1] &&
        b.axes.every(i=>Number.isInteger(i) && i>=0 && i<b.columns.length),'散点图坐标轴');
    }
    const keys=new Set(), labels=new Set();
    for(const r of b.rows) {
      fields(r,'key label values tags detail source asOf url when');
      need(text(r.key,48) && !keys.has(r.key.trim()) && text(r.label,60) && !labels.has(r.label.trim()),'候选标识和名称必须唯一');
      keys.add(r.key.trim());
      labels.add(r.label.trim());
      need(Array.isArray(r.values) && r.values.length===b.columns.length,'候选指标个数');
      for(const [i,value] of r.values.entries()) {
        if(value===null) continue;
        if(b.axes?.includes(i)) need(isNum(value) || Array.isArray(value) || (typeof value==='string' && value.startsWith('$')),'散点轴需要数值');
        expr(value);
      }
      if(r.when!==undefined) expr(r.when);
      if(r.tags!==undefined) need(list(r.tags,6) && r.tags.every(t=>text(t,24)) && new Set(r.tags).size===r.tags.length,'候选标签');
      if(r.detail!==undefined) need(text(r.detail,360),'候选详情');
      if(r.source!==undefined || r.url!==undefined || r.asOf!==undefined) need(text(r.source,160),'候选来源');
      if(r.asOf!==undefined) need(text(r.asOf,64),'资料时间');
      if(r.url!==undefined) link(r.url);
    }
  }
  function block(b,depth=0) {
    need(++nodes<=96 && depth<6 && text(b?.label), '组件数量、层级或名称');
    const k = b.kind;
    if (b.when!==undefined) expr(b.when);
    if(k==='matrix') {
      matrix(b);
    } else if (inputs.includes(k)) {
      register(b.id);
      validateInput(b);
    } else if (['grid','row','stack','details'].includes(k)) {
      fields(b,'kind label when children');
      need(list(b.children),'children');
      b.children.forEach(c=>block(c,depth+1));
    } else if (['value','progress','note','badge'].includes(k)) {
      fields(b,'kind label when expr unit'+(k==='progress'?' max':''));
      expr(b.expr);
      if (k==='progress') need(isNum(b.max)&&b.max>0,'进度上限');
      if (b.unit!==undefined) need(text(b.unit,20),'单位');
    } else if (k==='plot') {
      fields(b,'kind label when mode series labels band unit domain focus xValues xLabel');
      if(b.focus!==undefined) expr(b.focus);
      need(['line','bar','scatter','pie'].includes(b.mode) && list(b.series,b.mode==='pie'?1:6),'图表');
      if (b.unit!==undefined) need(text(b.unit,16),'图表单位');
      const curve=b.domain!==undefined;
      if (curve) need(['line','scatter'].includes(b.mode) && Array.isArray(b.domain) && b.domain.length===2 &&
        b.domain.every(n=>isNum(n)&&Math.abs(n)<1e9) && b.domain[0]<b.domain[1] && b.labels===undefined,'定义域');
      else need(list(b.labels,b.mode==='pie'?6:80) && b.labels.every(s=>text(s,32)),'横轴');
      if (b.xValues!==undefined || b.xLabel!==undefined) {
        need(!curve && b.mode==='scatter' && text(b.xLabel,40) && Array.isArray(b.xValues) &&
          b.xValues.length===b.labels.length,'散点横坐标');
        b.xValues.forEach(x=>expr(x));
      }
      if (b.band!==undefined) need(b.mode!=='pie' && Array.isArray(b.band) && b.band.length===2 && b.band.every(isNum) && b.band[0]<=b.band[1],'参考带');
      b.series.forEach(s=>{
        fields(s,curve?'label fn':'label values');
        need(text(s.label),'序列名');
        if (curve) expr(s.fn,true);
        else {
          need(Array.isArray(s.values) && s.values.length===b.labels.length,'数据长度');
          s.values.forEach(v=>expr(v));
        }
      });
    } else if (k==='graph') {
      fields(b,'kind label when nodes edges');
      need(list(b.nodes,18) && list(b.edges,35),'关系图');
      for(const n of b.nodes) {
        fields(n,'name x y active');
        need(text(n.name,8)&&[n.x,n.y].every(x=>isNum(x)&&x>=0&&x<=1),'节点');
        if(n.active!==undefined) expr(n.active);
      }
      for(const edge of b.edges) {
        need(Array.isArray(edge) && [2,3].includes(edge.length) && edge.slice(0,2).every(i=>Number.isInteger(i)&&i>=0&&i<b.nodes.length),'连线');
        if(edge.length===3) expr(edge[2]);
      }
    } else if (k==='table') {
      fields(b,'kind label when columns rows');
      need(list(b.columns,10) && b.columns.every(v=>text(v)) && list(b.rows,60),'表格');
      for (const r of b.rows) {
        need(Array.isArray(r)&&r.length===b.columns.length,'表格宽度');
        r.forEach(v=>expr(v));
      }
    } else if(k==='timer'||k==='clock') {
      fields(b,'kind label when'+(k==='timer'?' seconds':''));
      if(k==='timer') need(Number.isInteger(b.seconds)&&b.seconds>0&&b.seconds<=86400,'秒数');
    } else if(k==='rich') {
      fields(b,'kind label when parts');
      need(list(b.parts,48),'图文');
      for(const part of b.parts) {
        fields(part,'style text');
        need(['span','strong','em','del','code','h3','li','hr','icon','hint'].includes(part.style),'排版');
        if(part.style!=='hr') need(text(part.text,320),'文本');
        if(part.style==='icon') need(/^[a-z0-9-]{1,40}$/.test(part.text),'图标');
      }
    } else if(['deck','gallery','sources','catalog'].includes(k)) {
      fields(b,'kind label when items');
      need(list(b.items),'资料列表');
      for(const item of b.items) {
        fields(item,k==='deck'?'title detail':'title detail url source media asOf facts key');
        need(text(item.title)&&text(item.detail,600),'详情');
        if(k!=='deck') {
          need(text(item.source,160),'来源');
          if(item.asOf!==undefined) need(text(item.asOf,64),'采集时间');
          if(item.key!==undefined) need(text(item.key),'对象标识');
          if(item.facts!==undefined) need(list(item.facts,12)&&item.facts.every(pair=>Array.isArray(pair)&&
            pair.length===2&&text(pair[0],40)&&text(pair[1],180)),'对象属性');
          if(item.url!==undefined) link(item.url);
          if(item.media!==undefined) need(typeof item.media==='string' &&
            /^data:(image\/(png|jpeg|webp|gif)|audio\/(mpeg|wav|ogg)|video\/(mp4|webm));base64,[A-Za-z0-9+/]+=*$/.test(item.media),'只接受随附媒体数据');
        }
      }
      if(k==='catalog') need(b.items.every(i=>text(i.key))&&new Set(b.items.map(i=>i.key)).size===b.items.length,'对象标识不唯一');
    } else throw new Error('不支持的组件类型');
  }
  for(const c of cards) {
    if(c.type!=='ui') continue;
    fields(c,'type title blocks followUp reset fallback');
    need(text(c.title,80)&&!/[【】]/.test(c.title) && list(c.blocks),'标题或 blocks');
    need(text(c.fallback,480),'需要一行可读的静态内容 fallback');
    if(c.followUp!==undefined) need(text(c.followUp,360),'followUp');
    if(c.reset!==undefined) need(typeof c.reset==='boolean','reset');
    c.blocks.forEach(b=>block(b));
  }
  for(const ref of refs) need(ids.has(ref),'未找到字段 '+ref);
}
