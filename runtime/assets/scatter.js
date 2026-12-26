// A numeric scatter plot shared by plot.xValues and matrix.axes. Keys, not sort positions,
// identify the point being inspected. Hover never changes the user's shortlist.
function scatterView(box,label,onToggle) {
  const ns='http://www.w3.org/2000/svg';
  const ink='var(--foreground)';
  const note=element(box,'div','text-small');
  const svg=document.createElementNS(ns,'svg');
  svg.setAttribute('class','iui-figure');
  svg.setAttribute('role','img');
  svg.setAttribute('aria-label',label);
  box.append(svg);
  const footer=element(box,'div','line');
  const detail=element(footer,'div','text-small tabular-nums');
  detail.setAttribute('aria-live','polite');
  const nav=element(footer,'div','viz-row');
  let points=[], chosen, ring, width=0, height=0, cursor=0, options={}, pinned=false;
  const prev=button(nav,'上一点',()=>select(cursor-1,true));
  const next=button(nav,'下一点',()=>select(cursor+1,true));
  for(const btn of [prev,next]) btn.classList.add('iui-ghost');
  const toggle=onToggle ? button(nav,'选入',()=>onToggle(points[cursor].key)) : null;
  function make(tag,attrs,content) {
    const node=document.createElementNS(ns,tag);
    for(const [k,v] of Object.entries(attrs)) node.setAttribute(k,v);
    if(content!==undefined) node.textContent=content;
    svg.append(node);
    return node;
  }
  function select(index,pin=false) {
    if(!points.length) return;
    if(pin) pinned=true;
    cursor=Math.max(0,Math.min(points.length-1,index));
    const p=points[cursor];
    chosen=p.key;
    ring.setAttribute('cx',p.cx);
    ring.setAttribute('cy',p.cy);
    if(options.inspect) options.inspect(detail,p);
    else detail.textContent=p.text;
    prev.disabled=cursor===0;
    next.disabled=cursor===points.length-1;
    if(toggle) {
      toggle.disabled=Boolean(p.disabled);
      toggle.textContent=p.picked?'移出对比':'选入对比';
    }
  }
  function axis(values,steps) {
    let lo=Math.min(...values),hi=Math.max(...values);
    if(lo===hi) {
      const pad=lo===0?1:Math.abs(lo)*.1;
      lo-=pad;
      hi+=pad;
    }
    // Very close values can round to identical tick labels, or exceed safe tick indices.
    const origin=hi-lo < Math.max(Math.abs(lo),Math.abs(hi))*1e-4 ? lo : 0;
    lo-=origin;
    hi-=origin;
    const rough=(hi-lo)/steps;
    const base=10**Math.floor(Math.log10(rough));
    const step=base*([1,2,2.5,5,10].find(n=>n*base>=rough)??10);
    const first=Math.floor(lo/step), last=Math.ceil(hi/step);
    const ticks=[];
    // Keep an explicit upper bound for near-identical floating-point inputs.
    for(let i=0;i<=steps+2 && first+i<=last;i++) ticks.push((first+i)*step);
    const start=first*step, end=last*step;
    const format=n=>{
      if(n===0) return '0';
      if(Math.abs(n)>=1e6 || Math.abs(n)<.001) return Number(n.toPrecision(7)).toExponential();
      return String(Number(n.toPrecision(10)));
    };
    const tickRatio=v=>(v-start)/(end-start);
    return {origin,ticks:ticks.map(v=>[tickRatio(v),format(v)]),ratio:v=>tickRatio(v-origin)};
  }
  function draw() {
    svg.replaceChildren();
    if(!points.length) return;
    width=Math.max(220,svg.clientWidth||box.clientWidth||320);
    height=width<400?208:238;
    svg.setAttribute('viewBox','0 0 '+width+' '+height);
    svg.setAttribute('height',height);
    const xs=points.map(p=>p.x), ys=points.map(p=>p.y);
    const x=axis(xs,width<430?3:6);
    const y=axis(ys.concat(options.band||[]),4);
    note.textContent=[options.caption,x.origin?'横轴刻度为相对 '+x.origin+' 的变化量':'',
      y.origin?'纵轴刻度为相对 '+y.origin+' 的变化量':''].filter(Boolean).join('　');
    note.hidden=!note.textContent;
    const left=Math.max(...y.ticks.map(([,t])=>t.length))*7.5+12;
    const right=width-14, top=14, bottom=height-29;
    const px=v=>left+(right-left)*x.ratio(v);
    const py=v=>bottom-(bottom-top)*y.ratio(v);
    const text=(x,y,s,anchor)=>make('text',{x,y,'text-anchor':anchor,fill:ink,'font-size':11,opacity:.78},s);
    if(options.band) {
      const [lo,hi]=options.band;
      make('rect',{x:left,y:py(hi),width:right-left,height:py(lo)-py(hi),fill:ink,opacity:.07});
    }
    for(const [ratio,t] of y.ticks) {
      const pos=bottom-(bottom-top)*ratio;
      make('line',{x1:left,x2:right,y1:pos,y2:pos,stroke:'var(--border)'});
      text(left-9,pos+4,t,'end');
    }
    let end=-1;
    for(const [ratio,t] of x.ticks) {
      const pos=left+(right-left)*ratio, half=t.length*3.5;
      make('line',{x1:pos,x2:pos,y1:top,y2:bottom,stroke:'var(--border)','stroke-dasharray':'3 4'});
      const tx=Math.min(width-half-2,Math.max(half+2,pos));
      if(tx-half<end) continue;
      text(tx,height-7,t,'middle');
      end=tx+half+8;
    }
    const occupied=[];
    for(const p of points) {
      p.cx=px(p.x);
      p.cy=py(p.y);
      const mark=make('circle',{cx:p.cx,cy:p.cy,r:p.picked?5.5:4.5,fill:p.color||ink,
        opacity:onToggle&&!p.picked ? .57 : 1});
      const title=document.createElementNS(ns,'title');
      title.textContent=p.text;
      mark.append(title);
      if(!p.name || points.length>9) continue;
      const labelWidth=Array.from(p.name,s=>s.charCodeAt(0)>255?12:7).reduce((a,b)=>a+b,0);
      for(const dir of [1,-1]) {
        const start=dir===1?p.cx+11:p.cx-labelWidth-11;
        const finish=start+labelWidth;
        if(start<left || finish>width-1) continue;
        if(occupied.some(([l,r,b])=>Math.abs(b-p.cy)<16 && finish+3>l && start-3<r)) continue;
        if(points.some(q=>Math.abs(py(q.y)-p.cy)<12 && px(q.x)>start-9 && px(q.x)<finish+9)) continue;
        text(start,p.cy+4,p.name,'start');
        occupied.push([start,finish,p.cy]);
        break;
      }
    }
    ring=make('circle',{r:9,stroke:ink,'stroke-width':1.5,fill:'none','pointer-events':'none'});
    const index=points.findIndex(p=>p.key===chosen);
    if(index<0) pinned=false;
    select(index);
  }
  function point(event) {
    if(!points.length) return;
    const transform=svg.getScreenCTM();
    if(!transform) return;
    const local=new DOMPoint(event.clientX,event.clientY).matrixTransform(transform.inverse());
    const dist=p=>Math.hypot(p.cx-local.x,p.cy-local.y);
    let index=0;
    for(let i=1;i<points.length;i++) if(dist(points[i])<dist(points[index])) index=i;
    if(event.type==='click' || index!==cursor) select(index,event.type==='click');
  }
  svg.onclick=point;
  // The route from a point to the action button may cross other points.
  svg.onpointermove=e=>{if(!pinned && e.pointerType==='mouse') point(e);};
  if(typeof ResizeObserver==='function') {
    const observer=new ResizeObserver(()=>{
      if(!root.isConnected) return observer.disconnect();
      if(points.length && svg.clientWidth && width!==Math.max(220,svg.clientWidth)) draw();
    });
    observer.observe(svg);
  }
  return (values,settings)=>{
    options=settings;
    const valid=values.length>0 && values.every(p=>[p.x,p.y].every(chartNumber))
      && (!options.band || options.band.every(chartNumber));
    points=valid ? values : [];
    if(options.focus!==undefined && !pinned) chosen=options.focus;
    note.textContent=valid ? options.caption : options.error || '无法绘制，请检查横纵坐标。';
    note.hidden=!note.textContent;
    svg.toggleAttribute('hidden',!valid);
    footer.hidden=!valid;
    draw();
    return valid;
  };
}
function chartNumber(n) {
  return Number.isFinite(n) && Math.abs(n)<=1e15 && (n===0 || Math.abs(n)>=1e-12);
}
function pointNumber(n) {
  return typeof n==='number' && Number(n.toFixed(5))!==n ? String(n) : display(n);
}
