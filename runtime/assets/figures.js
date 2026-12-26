function figure(box,b) {
    const ns='http://www.w3.org/2000/svg', ink='var(--foreground)';
    const series=i=>'var(--viz-series-'+(i%6+1)+')';
    element(box,'div','',b.label);
    const legend=element(box,'div','viz-row text-small');
    if(b.xValues) {
      if(b.series.length>1) b.series.forEach((s,i)=>key(i,s.label));
      else legend.hidden=true;
      const chart=scatterView(box,b.label);
      let ready=false;
      redraw.add(()=>{
        const xs=b.xValues.map(e=>evaluate(e));
        const points=xs.flatMap((x,i)=>b.series.map((s,j)=>{
          const y=evaluate(s.values[i]);
          return {key:i+'-'+j,x,y,name:b.series.length===1?b.labels[i]:null,
            color:b.series.length>1?series(j):ink,
            text:b.labels[i]+' · '+b.xLabel+' '+pointNumber(x)+' · '+s.label+' '+pointNumber(y)+(b.unit||'')};
        }));
        const focus=evaluate(b.focus);
        const caption='横轴 '+b.xLabel+'　纵轴 '+(b.series.length===1?b.series[0].label:'数值')+(b.unit?'（'+b.unit+'）':'');
        ready=chart(points,{band:b.band,focus:Number.isInteger(focus)?focus+'-0':undefined,
          caption:caption+(b.band?'　参考区间 '+b.band.map(display).join('–'):'')});
      });
      return ()=>ready;
    }
    const svg=document.createElementNS(ns,'svg');
    box.append(svg);
    svg.setAttribute('class','iui-figure');
    svg.setAttribute('role','img');
    svg.setAttribute('aria-label',b.label);
    const footer=element(box,'div','line');
    const detail=element(footer,'div','text-small tabular-nums');
    detail.setAttribute('aria-live','polite');
    const height=b.kind==='graph'?216:200;
    svg.setAttribute('height',height);
    let valid=true, inspect=()=>{}, selected=0;
    const make=(kind,attrs,txt)=>{
      const node=document.createElementNS(ns,kind);
      for(const [attr,v] of Object.entries(attrs)) node.setAttribute(attr,v);
      if(txt!==undefined) node.textContent=txt;
      svg.append(node);
      return node;
    };
    function key(i,name) {
      const item=element(legend,'span');
      element(item,'span','iui-key').style.background=series(i);
      item.append(document.createTextNode(name));
    }
    const text=(x,y,txt,anchor='middle')=>make('text',{x,y,'font-size':12,'text-anchor':anchor,fill:ink},txt);
    function graph(w) {
      const p=b.nodes.map(n=>[40+n.x*(w-80),26+n.y*(height-52)]);
      const connections=[];
      for(const [i,j,when] of b.edges) {
        if(when!==undefined&&!evaluate(when)) continue;
        const [x,y]=p[i], [u,v]=p[j];
        const angle=Math.atan2(v-y,u-x);
        const len=Math.hypot(v-y,u-x);
        const gap=Math.min(34/Math.max(0.001,Math.abs(Math.cos(angle))),19/Math.max(0.001,Math.abs(Math.sin(angle))));
        if(i===j) {
          const sign=y>height/2?-1:1;
          make('path',{d:'M'+(x+13)+' '+(y+sign*17)+'c32 '+sign*53+' -58 '+sign*53+' -26 0l-9 '+sign*4+'m9 '+(-sign*4)+'v'+sign*9,fill:'none',stroke:ink,'stroke-width':1.6});
        } else if(len>gap*2+5) {
          const stop=len-gap;
          make('path',{d:'M'+gap+' 0H'+stop+'l-6 -4m6 4l-6 4',transform:'translate('+x+' '+y+') rotate('+(angle*180/Math.PI)+')',fill:'none',stroke:ink,'stroke-width':1.6});
        }
        connections.push(b.nodes[i].name+' → '+b.nodes[j].name);
      }
      b.nodes.forEach((n,i)=>{
        const [x,y]=p[i], on=n.active!==undefined&&evaluate(n.active);
        const color=on?ink:'var(--border)';
        make('rect',{x:x-31,y:y-16,width:62,height:32,rx:8,stroke:color,'stroke-width':on?2:1,fill:on?'color-mix(in srgb,'+color+' 15%,transparent)':'var(--muted)'});
        const t=text(x,y+4,n.name);
        if(t.getComputedTextLength()>55) { t.setAttribute('textLength',55); t.setAttribute('lengthAdjust','spacingAndGlyphs'); }
      });
      detail.textContent=connections.join('　');
    }
    function problem(message) {
      valid=false;
      svg.setAttribute('height',0);
      detail.textContent=message;
    }
    function render() {
      const w=Math.max(240,Math.round(svg.getBoundingClientRect().width || box.clientWidth || 320));
      svg.setAttribute('viewBox','0 0 '+w+' '+height);
      svg.setAttribute('height',height);
      svg.replaceChildren();
      legend.replaceChildren();
      inspect=()=>{};
      valid=true;
      if(b.kind==='graph') return graph(w);
      const unit=b.unit||'';
      const xs=b.domain ? Array.from({length:121},(_,i)=>b.domain[0]+(b.domain[1]-b.domain[0])*i/120):b.labels;
      const ys=b.series.map(s=>xs.map((x,i)=>b.domain?evaluate(s.fn,x):evaluate(s.values[i])));
      const all=ys.flat();
      if(!all.every(y=>Number.isFinite(y)&&Math.abs(y)<=1e15)) return problem('无法绘制，请检查数值、除数或定义域。');
      if(b.mode==='pie') {
        const sum=all.reduce((a,v)=>a+v,0);
        if(sum<=0||all.some(v=>v<0)) return problem('占比需要非负数据且总和大于零。');
        let start=-Math.PI/2;
        const xy=t=>(w/2+90*Math.cos(t))+' '+(100+90*Math.sin(t));
        const desc=[];
        all.forEach((v,i)=>{
          key(i,xs[i]+' '+display(v)+unit);
          const end=start+2*Math.PI*v/sum;
          const label=xs[i]+' · '+display(v)+unit+' · '+(100*v/sum).toFixed(1)+'%';
          desc.push(label);
          if(v>0) {
            const mark=v===sum?make('circle',{cx:w/2,cy:100,r:90,fill:series(i)}):
              make('path',{d:'M'+w/2+' 100 L'+xy(start)+' A90 90 0 '+(v>sum/2?1:0)+' 1 '+xy(end)+' Z',fill:series(i)});
            mark.onpointerenter=()=>{detail.textContent=label;};
            mark.onclick=mark.onpointerenter;
          }
          start=end;
        });
        detail.textContent=desc.join('　');
        svg.onpointerleave=()=>{detail.textContent=desc.join('　');};
        return;
      }
      if(b.series.length>1) b.series.forEach((s,i)=>key(i,s.label+(unit?' · '+unit:'')));
      legend.hidden=b.series.length===1&&!b.band;
      const focus=evaluate(b.focus);
      if(Number.isInteger(focus)) selected=focus;
      if(b.band) element(legend,'span','','参考区间 '+b.band.map(display).join('–')+unit);
      const values=all.concat(b.band||[]);
      if(b.mode==='bar') values.push(0);
      let low=Math.min(...values),high=Math.max(...values);
      if(low===high) {low-=1;high+=1;}
      const y=v=>173-(v-low)*158/(high-low);
      const compact=n=>Math.abs(n)>=1e5||Math.abs(n)>0&&Math.abs(n)<0.01?n.toExponential(1):String(+n.toFixed(2));
      const ticks=Array.from({length:5},(_,i)=>low+(high-low)*i/4);
      const left=10+Math.max(...ticks.map(n=>compact(n).length))*7;
      const span=w-left-18, group=span/xs.length;
      const x=i=>left+(b.mode==='bar'||xs.length===1?(i+.5)*group:span*i/(xs.length-1));
      if(b.band) make('rect',{x:left,width:span,y:y(b.band[1]),height:y(b.band[0])-y(b.band[1]),fill:series(1),opacity:.14});
      ticks.forEach(v=>{
        make('line',{x1:left,x2:left+span,y1:y(v),y2:y(v),stroke:'var(--border)'});
        text(left-7,y(v)+4,compact(v),'end');
      });
      const labels=xs.map(v=>typeof v==='number'?compact(v):v);
      if(b.domain) {
        const steps=span>=250?6:4;
        const stride=120/steps;
        const ticks=Array.from({length:steps+1},(_,i)=>i*stride);
        const digits=Math.max(...ticks.map(i=>labels[i].length));
        const skip=Math.ceil((digits*7+14)/(span/steps));
        for(const i of ticks) {
          if((i/stride)%skip) continue;
          const pos=Math.min(w-digits*3.6-2,Math.max(digits*3.6+2,x(i)));
          text(pos,193,labels[i]);
        }
      } else {
        let end=0;
        labels.forEach((label,i)=>{
          const width=label.length*12;
          if(width>span*.55 || x(i)-width/2<end) return;
          const pos=Math.min(w-width/2-1,Math.max(width/2+1,x(i)));
          if(pos-width/2<end) return;
          text(pos,193,label);
          end=pos+width/2+8;
        });
      }
      ys.forEach((row,j)=>{
        if(b.mode==='line'&&row.length>1) {
          make('polyline',{points:row.map((v,i)=>x(i)+','+y(v)).join(' '),stroke:series(j),'stroke-width':2.3,fill:'none','stroke-linejoin':'round'});
        }
        row.forEach((v,i)=>{
          if(b.mode==='bar') {
            const width=group*.76/ys.length;
            make('rect',{x:x(i)-group*.38+width*j,y:Math.min(y(0),y(v)),width,height:Math.abs(y(v)-y(0)),fill:ys.length===1?ink:series(j),opacity:focus===undefined||i===focus?1:.38,rx:Math.min(3,width/3)});
          } else if(b.mode==='scatter'||row.length<18) make('circle',{cx:x(i),cy:y(v),r:3.5,fill:series(j)});
        });
      });
      const cursor=make('line',{y1:9,y2:175,stroke:ink,'stroke-dasharray':'3 4',opacity:.42});
      const dots=b.mode==='bar'?[]:ys.map((_,i)=>make('circle',{r:4,fill:series(i)}));
      const show=i=>{
        selected=Math.max(0,Math.min(xs.length-1,i));
        cursor.setAttribute('x1',x(selected));
        cursor.setAttribute('x2',x(selected));
        dots.forEach((d,j)=>{d.setAttribute('cx',x(selected));d.setAttribute('cy',y(ys[j][selected]));});
        detail.textContent=(b.domain?'x = ':'')+display(xs[selected])+'　'+ys.map((r,j)=>b.series[j].label+' '+display(r[selected])+unit).join('　');
      };
      inspect=dir=>show(selected+dir);
      show(selected);
      const point=e=>{
        const dx=e.clientX-svg.getBoundingClientRect().left-left;
        show(b.mode==='bar'?Math.floor(dx/group):Math.round(dx/ span*(xs.length-1)));
      };
      svg.onpointermove=point;
      svg.onclick=point;
    }
    if(b.kind==='plot'&&b.mode!=='pie') {
      const nav=element(footer,'div','viz-row');
      for(const [dir,name] of [[-1,'上一点'],[1,'下一点']]) button(nav,name,()=>inspect(dir)).classList.add('iui-ghost');
    }
    let lastWidth=-1;
    if(typeof ResizeObserver==='function') {
      const observer=new ResizeObserver(entries=>{
        if(!root.isConnected) { observer.disconnect(); return; }
        const width=entries[0].contentRect.width;
        if(width&&width!==lastWidth) {lastWidth=width; try {render();} catch {problem('图形不可用。');}}
      });
      observer.observe(box);
    }
    redraw.add(render);
    return ()=>valid;
  }
