// A shortlist is an explicit input. Search, sort and chart inspection never select a row.
function mountMatrix(box,b) {
  const {columns,rows}=b;
  const limit=Math.min(b.limit??3,rows.length);
  const byKey=new Map(rows.map(row=>[row.key,row]));
  const tags=Array.from(new Set(rows.flatMap(row=>row.tags||[])));
  const field={id:b.id,value:[]};
  const id=root.id+'-matrix-'+b.id;
  const compareText=new Intl.Collator('zh-CN',{numeric:true,sensitivity:'base'});
  const selected=()=>state.keys.map(key=>byKey.get(key));
  const normalize=s=>s.normalize('NFKC').toLocaleLowerCase('zh-CN').trim();
  const columnName=c=>c.label+(c.unit?'（'+c.unit.trim()+'）':'');
  const format=(v,i)=>v===null?'—':(b.axes?.includes(i)?pointNumber(v):display(v))+(columns[i].unit||'');
  let state, excluded=[], invalid=false;
  function setKeys(keys) {
    state.keys=keys;
    field.value=selected().map(r=>r.label);
    if(keys.length<2 || !keys.includes(state.preferred)) state.preferred=null;
    if(keys.length<2 && state.mode==='compare') state.mode='list';
  }
  function toggle(key) {
    if(state.keys.includes(key)) setKeys(state.keys.filter(k=>k!==key));
    else if(limit===1) setKeys([key]);
    else if(state.keys.length<limit) setKeys([...state.keys,key]);
    else return;
    changed();
  }
  box.classList.add('iui-matrix');
  box.setAttribute('role','group');
  box.setAttribute('aria-labelledby',id);
  const head=element(box,'div','line');
  element(head,'span','',b.label).id=id;
  const modes=element(head,'div','mx-modes');
  modes.setAttribute('role','group');
  modes.setAttribute('aria-label','查看方式');
  const views=[['list','列表']];
  if(b.axes) views.push(['plot','散点图']);
  if(limit>1) views.push(['compare','并排对比']);
  const tabs=views.map(([value,name])=>{
    const btn=button(modes,name,()=>{state.mode=value;changed();});
    return {value,btn};
  });
  if(tabs.length===1) modes.hidden=true;
  const filters=element(box,'div','mx-filters');
  const query=element(filters,'input','iui-editor');
  query.type='search';
  query.maxLength=80;
  query.placeholder='搜索候选项';
  query.setAttribute('aria-label',query.placeholder);
  query.oninput=()=>{state.query=query.value;state.page=0;changed();};
  const select=(label,key,choices)=>{
    const control=element(filters,'select','iui-editor');
    control.setAttribute('aria-label',label);
    for(const [v,text] of choices) element(control,'option','',text).value=v;
    control.onchange=()=>{state[key]=control.value;state.page=0;changed();};
    return control;
  };
  const filter=tags.length ? select('筛选标签','tag',[['','全部标签'],...tags.map(t=>[t,t])]) : null;
  const orders=[['','原始顺序']];
  columns.forEach((c,i)=>{
    orders.push([i+'+',c.label+' ↑'],[i+'-',c.label+' ↓']);
  });
  const sort=select('按指标排序','sort',orders);
  const summary=element(box,'div','line mx-caption');
  const count=element(summary,'span','text-small tabular-nums');
  count.setAttribute('aria-live','polite');
  const clear=button(summary,'清空选择',()=>{setKeys([]);changed();});
  clear.classList.add('iui-ghost');
  const chosen=element(box,'div','mx-chips');
  const chips=rows.map(row=>{
    const btn=button(chosen,row.label+'  ×',()=>{
      toggle(row.key);
      if(btn.hidden) tabs.find(t=>t.value===state.mode).btn.focus({preventScroll:true});
    });
    btn.setAttribute('aria-label','移除 '+row.label);
    return btn;
  });
  const warning=element(box,'div','mx-notice text-small');
  warning.setAttribute('role','status');
  const list=element(box,'div','mx-list');
  const headings=element(list,'div','mx-row mx-headings text-small');
  element(headings,'span','','候选项');
  const header=element(headings,'div','mx-values');
  const sortBy=columns.map((col,i)=>{
    const btn=button(header,col.label,()=>{
      state.sort=state.sort===i+'+' ? i+'-' : state.sort===i+'-' ? '' : i+'+';
      state.page=0;
      changed();
    });
    btn.classList.add('mx-sort');
    return btn;
  });
  list.style.setProperty('--metrics',columns.length);
  if(columns.length<=4) list.classList.add('mx-compact');
  const entries=rows.map((row,index)=>{
    const item=element(list,'div','mx-row');
    const choice=element(item,'label','iui-check cursor-interaction');
    const mark=element(choice,'input','iui-mark cursor-interaction');
    mark.type='checkbox';
    mark.onchange=()=>toggle(row.key);
    mark.setAttribute('aria-keyshortcuts','ArrowUp ArrowDown Home End PageUp PageDown');
    mark.title='↑ ↓ 移动，空格选择，Esc 返回搜索';
    item.onclick=e=>{
      if(!e.isTrusted || e.button!==0 || mark.disabled || e.target.closest('label,input,button,a,.mx-info')) return;
      if(window.getSelection()?.isCollapsed===false) return;
      mark.focus({preventScroll:true});
      mark.click();
    };
    element(choice,'span','',row.label);
    const metrics=element(item,'div','mx-values');
    const cells=columns.map(c=>{
      const metric=element(metrics,'div','mx-metric');
      element(metric,'span','text-small mx-label',c.label);
      const value=element(metric,'span','tabular-nums');
      value.setAttribute('aria-label',c.label);
      return value;
    });
    let close;
    if(row.detail || row.source) {
      const btn=button(item,'详情',()=>{
        info.hidden=!info.hidden;
        btn.setAttribute('aria-expanded',String(!info.hidden));
        btn.textContent=info.hidden?'详情':'收起';
      });
      btn.classList.add('iui-ghost','mx-more');
      btn.setAttribute('aria-label',row.label+' 详情');
      mark.title+='，Enter 查看详情';
      const info=element(item,'div','mx-info text-small');
      info.id=id+'-detail-'+index;
      btn.setAttribute('aria-controls',info.id);
      close=()=>{
        info.hidden=true;
        btn.textContent='详情';
        btn.setAttribute('aria-expanded','false');
      };
      close();
      if(row.detail) element(info,'div','',row.detail);
      citeSource(info,row);
    }
    return {row,item,mark,cells,close};
  });
  const pageSize=6;
  const pages=element(box,'div','simple');
  const prev=button(pages,'上一页',()=>{state.page--;changed();});
  const pageNumber=element(pages,'span','text-small tabular-nums');
  const next=button(pages,'下一页',()=>{state.page++;changed();});
  function enabledRows() {
    return Array.from(list.querySelectorAll('.mx-row:not([hidden]) .iui-mark:enabled'));
  }
  // Keep shortcuts within this list. The host, IME and editable fields own all other keys.
  box.addEventListener('keydown',e=>{
    if(e.defaultPrevented || e.isComposing || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
    if(e.target===query && e.key==='ArrowDown' && !list.hidden) {
      const first=enabledRows()[0];
      if(first) {e.preventDefault();first.focus();}
      return;
    }
    if(!list.contains(e.target) || !e.target.classList.contains('iui-mark')) return;
    const active=enabledRows();
    const index=active.indexOf(e.target);
    let target;
    switch(e.key) {
      case 'Escape': target=query;break;
      case 'Home': target=active[0];break;
      case 'End': target=active.at(-1);break;
      case 'ArrowUp': target=active[index-1]||query;break;
      case 'ArrowDown': target=active[index+1];break;
      case 'PageUp':
      case 'PageDown': {
        const control=e.key==='PageUp'?prev:next;
        if(pages.hidden || control.disabled) return;
        control.click();
        target=enabledRows()[0]||query;
        break;
      }
      case 'Enter': {
        const more=e.target.closest('.mx-row').querySelector('.mx-more');
        if(more && !e.repeat) more.click();
        e.preventDefault();
        return;
      }
      default: return;
    }
    if(target) {e.preventDefault();target.focus();}
  });
  const empty=element(box,'div','mx-blank');
  element(empty,'span','','没有符合条件的候选项。');
  const resetFilters=button(empty,'清除筛选',()=>{
    state.query=state.tag='';
    changed();
    query.focus();
  });
  const plot=element(box,'div','iui-stack mx-plot');
  const chart=b.axes?scatterView(plot,b.label+'散点图',toggle):null;
  const comparison=element(box,'div','iui-stack');
  const bar=element(comparison,'div','line');
  const diffLabel=element(bar,'label','iui-check cursor-interaction');
  const diff=element(diffLabel,'input','iui-mark cursor-interaction');
  diff.type='checkbox';
  diff.onchange=()=>{state.diff=diff.checked;changed();};
  element(diffLabel,'span','','只看差异');
  let tsv='', copying=0;
  const copy=button(bar,'复制对比表',async event=>{
    if(!event.isTrusted || !tsv || copy.disabled) return;
    if(!manual.hidden) {clearCopy();return;}
    const request=++copying;
    try {
      await navigator.clipboard.writeText(tsv);
      if(request===copying) feedback.textContent='已复制当前对比表，可直接粘贴到电子表格。';
    } catch {
      if(request!==copying || comparison.hidden || !root.isConnected) return;
      feedback.textContent='已选中表格文本，按 Ctrl+C 复制。';
      manual.value=tsv;
      manual.hidden=false;
      copy.textContent='收起文本';
      manual.focus();
      manual.select();
    }
    if(request===copying) feedback.hidden=false;
  });
  copy.classList.add('iui-ghost');
  const feedback=element(comparison,'div','text-small');
  feedback.setAttribute('role','status');
  const manual=element(comparison,'textarea','iui-editor');
  manual.setAttribute('aria-label','对比表文本');
  manual.readOnly=true;
  manual.rows=3;
  manual.onkeydown=e=>{
    if(e.key!=='Escape') return;
    e.preventDefault();
    clearCopy();
    copy.focus();
  };
  function clearCopy() {
    copying++;
    feedback.hidden=manual.hidden=true;
    manual.value='';
    copy.textContent='复制对比表';
  }
  clearCopy();
  function cellText(value) {
    if(typeof value==='number') return String(value);
    const s=display(value).replace(/[\t\r\n\u2028\u2029]/g,' ');
    // Quote formula-like text in tab-separated data, retaining real numeric negatives.
    return /^[\s\u200b]*[=+\-@]/u.test(s.normalize('NFKC'))?"'"+s:s;
  }
  const scroller=element(comparison,'div','mx-scroll');
  scroller.setAttribute('role','region');
  scroller.setAttribute('aria-label','已选项目对比，可横向滚动');
  scroller.tabIndex=0;
  const table=element(scroller,'table','mx-table');
  table.setAttribute('aria-label',b.label+'对比');
  const noDiff=element(comparison,'div','mx-blank','所选项目的已知指标相同。');
  const hint=element(comparison,'span','text-small','横向滚动可查看其余候选项。');
  function scrollHint() {
    hint.hidden=scroller.scrollWidth<=scroller.clientWidth+1;
    scroller.tabIndex=hint.hidden?-1:0;
  }
  if(typeof ResizeObserver==='function') {
    const observer=new ResizeObserver(()=>{
      if(root.isConnected) scrollHint();
      else observer.disconnect();
    });
    observer.observe(scroller);
  }
  let compared=[],favorites=[],cells=[];
  function renderComparison(items,values) {
    // Reuse the controls so keyboard focus and sideways scrolling survive live calculations.
    if(items.length!==compared.length || items.some((row,i)=>row!==compared[i])) {
      compared=items;
      table.replaceChildren();
      table.style.minWidth=(96+items.length*106)+'px';
      const top=element(element(table,'thead'),'tr');
      element(top,'th','','指标').scope='col';
      favorites=items.map(r=>{
        const th=element(top,'th');
        th.scope='col';
        element(th,'div','',r.label);
        const preferred=button(th,'设为首选',()=>{
          state.preferred=state.preferred===r.key?null:r.key;
          changed();
        });
        preferred.classList.add('mx-preferred');
        preferred.setAttribute('aria-label','首选 '+r.label);
        return preferred;
      });
      const body=element(table,'tbody');
      cells=columns.map(col=>{
        const tr=element(body,'tr');
        element(tr,'th','',col.label).scope='row';
        return {tr,data:items.map(()=>element(tr,'td','tabular-nums'))};
      });
    }
    favorites.forEach((btn,i)=>{
      const on=items[i].key===state.preferred;
      btn.setAttribute('aria-pressed',String(on));
      btn.textContent=on?'首选':'设为首选';
    });
    const lines=[['指标',...items.map(r=>r.label+(r.key===state.preferred?'（首选）':''))]];
    cells.forEach((row,i)=>{
      const data=items.map(r=>values.get(r)[i]);
      row.tr.hidden=state.diff && data.every(v=>v!==null && v===data[0]);
      if(row.tr.hidden) return;
      lines.push([columnName(columns[i]),...data]);
      data.forEach((v,j)=>{row.data[j].textContent=format(v,i);});
    });
    noDiff.hidden=lines.length>1;
    copy.disabled=lines.length===1;
    const text=lines.map(line=>line.map(cellText).join('\t')).join('\r\n');
    if(text!==tsv) {clearCopy();tsv=text;}
    scrollHint();
  }
  function renderChart(filtered,values) {
    const [x,y]=b.axes;
    const points=[];
    for(const {row,mark} of filtered) {
      const data=values.get(row);
      if(!chartNumber(data[x]) || !chartNumber(data[y])) continue;
      points.push({key:row.key,x:data[x],y:data[y],picked:mark.checked,disabled:mark.disabled,
        name:row.label,text:row.label+' · '+format(data[x],x)+' · '+format(data[y],y)});
    }
    const omitted=filtered.length-points.length;
    const caption='横轴 '+columnName(columns[x])+'　纵轴 '+columnName(columns[y]);
    function inspect(detail,point) {
      const row=byKey.get(point.key);
      detail.replaceChildren();
      element(detail,'div','mx-brief',point.text);
      const facts=element(detail,'div','mx-inspector');
      element(facts,'strong','',row.label);
      const metrics=element(facts,'dl');
      values.get(row).forEach((value,i)=>{
        element(metrics,'dt','',columns[i].label);
        element(metrics,'dd','',format(value,i));
      });
      if(row.detail) element(facts,'div','mx-details',row.detail);
      citeSource(facts,row);
    }
    chart(points,{caption:caption+(omitted?'　缺少有效数据 '+omitted+' 项':''),
      inspect,error:'暂无可绘制的数值，请检查输入或切回列表。'});
  }
  function render() {
    const comparing=state.mode==='compare';
    const picking=state.mode==='list';
    const q=normalize(state.query);
    const values=new Map();
    const eligible=new Set();
    const filtered=[];
    const full=limit>1 && state.keys.length===limit;
    invalid=false;
    entries.forEach(entry=>{
      const {row,mark,cells}=entry;
      const data=row.values.map(v=>v===null?null:evaluate(v));
      values.set(row,data);
      const ok=row.when===undefined || Boolean(evaluate(row.when));
      if(ok) eligible.add(row.key);
      mark.checked=state.keys.includes(row.key);
      mark.disabled=!ok || (!mark.checked && full);
      if(mark.checked && data.some((v,i)=>v===null && row.values[i]!==null)) invalid=true;
      cells.forEach((cell,i)=>{cell.textContent=format(data[i],i);});
      if(!ok || (state.tag && !row.tags?.includes(state.tag))) return;
      const terms=[row.label,...(row.tags||[]),...data.map(format),...data.filter(v=>v!=null).map(String)];
      if(!q || terms.some(v=>normalize(v).includes(q))) filtered.push(entry);
    });
    const items=selected();
    excluded=items.filter(r=>!eligible.has(r.key));
    if(state.sort) {
      const column=Number(state.sort.slice(0,-1));
      const sign=state.sort.endsWith('+') ? 1 : -1;
      filtered.sort((a,b)=>{
        const x=values.get(a.row)[column], y=values.get(b.row)[column];
        if(x===null || y===null) return Number(x===null)-Number(y===null);
        if(typeof x==='number' && typeof y==='number') return sign*(x-y);
        return sign*compareText.compare(display(x),display(y));
      });
    }
    for(const {value,btn} of tabs) {
      btn.setAttribute('aria-pressed',String(value===state.mode));
      if(value==='compare') btn.disabled=items.length<2;
    }
    if(query.value!==state.query) query.value=state.query;
    if(filter) filter.value=state.tag;
    sort.value=state.sort;
    sortBy.forEach((btn,i)=>{
      const dir=state.sort===i+'+'?'升序':state.sort===i+'-'?'降序':'';
      btn.dataset.direction=dir;
      btn.setAttribute('aria-label','按'+columns[i].label+'排序'+(dir?'，当前'+dir:''));
      btn.title=dir==='升序'?'切换为降序':dir?'恢复原始顺序':'按'+columns[i].label+'升序排列';
    });
    filters.hidden=comparing;
    const total=filtered.length;
    count.textContent=(comparing?'':'符合 '+total+' 项 · ')+'已选 '+items.length+' / '+limit+(full?'（已达上限）':'');
    clear.hidden=chosen.hidden=items.length===0;
    chips.forEach((btn,i)=>{
      btn.hidden=!state.keys.includes(rows[i].key);
      btn.textContent=(state.preferred===rows[i].key?'首选 · ':'')+rows[i].label+'  ×';
    });
    const activeChips=items.map(row=>chips[rows.indexOf(row)]);
    const previous=Array.from(chosen.children).filter(el=>!el.hidden);
    if(activeChips.some((el,i)=>el!==previous[i])) chosen.append(...activeChips);
    warning.textContent=excluded.length ? excluded.map(r=>r.label).join('、')+' 不符合当前条件，请移除或调整条件。':
      invalid?'所选项目有计算错误，请检查输入。':'';
    warning.hidden=!warning.textContent;
    empty.hidden=comparing || total>0;
    resetFilters.hidden=!state.query&&!state.tag;
    list.hidden=!picking || !total;
    plot.hidden=state.mode!=='plot' || !total;
    comparison.hidden=!comparing;
    const pageCount=Math.ceil(total/pageSize);
    state.page=Math.max(0,Math.min(pageCount-1,state.page));
    pages.hidden=!picking || pageCount<=1;
    if(picking) {
      const entriesOnPage=filtered.slice(state.page*pageSize,(state.page+1)*pageSize);
      const visible=new Set(entriesOnPage);
      for(const entry of entries) entry.item.hidden=!visible.has(entry);
      const prior=Array.from(list.children).filter(el=>el!==headings && !el.hidden);
      if(entriesOnPage.some(({item},i)=>item!==prior[i])) list.append(...entriesOnPage.map(e=>e.item));
      pageNumber.textContent=(state.page+1)+' / '+pageCount;
      prev.disabled=state.page===0;
      next.disabled=state.page>=pageCount-1;
    }
    if(!plot.hidden) renderChart(filtered,values);
    if(comparing) renderComparison(items,values);
    else if(!manual.hidden || !feedback.hidden || tsv) {clearCopy();tsv='';}
  }
  field.restore=s=>{
    state={query:typeof s?.query==='string'?s.query.slice(0,80):'',
      tag:tags.includes(s?.tag)?s.tag:'',
      sort:orders.some(([v])=>v===s?.sort)?s.sort:'',
      diff:s?.diff===true,preferred:s?.preferred,mode:views.some(([v])=>v===s?.mode)?s.mode:'list',
      page:Number.isInteger(s?.page)&&s.page>=0?s.page:0};
    const keys=Array.isArray(s?.keys)?s.keys:[];
    setKeys([...new Set(keys.filter(key=>byKey.has(key)))].slice(0,limit));
    for(const entry of entries) entry.close?.();
  };
  field.save=()=>({...state,keys:state.keys.slice()});
  field.decision=()=>{
    if(!field.value.length || invalid || excluded.length) return null;
    if(!state.preferred) return b.label+' '+field.value.join('、');
    const rest=selected().filter(r=>r.key!==state.preferred).map(r=>r.label);
    return b.label+' 首选 '+byKey.get(state.preferred).label+'，备选 '+rest.join('、');
  };
  field.restore();
  redraw.add(render);
  return field;
}
