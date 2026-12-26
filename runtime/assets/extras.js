function citeSource(holder,item) {
    if(item.asOf) element(holder,'div','text-small','资料时间 · '+item.asOf);
    if(item.url) {
      const a=element(holder,'a','text-small',item.source);
      Object.assign(a,{href:item.url,target:'_blank',rel:'noopener noreferrer'});
      a.addEventListener('click',event=>{if(!event.isTrusted) event.preventDefault();});
    } else if(item.source) element(holder,'div','text-small',item.source);
  }
  function accessory(box,b) {
    const k=b.kind;
    element(box,'div','',b.label);
    if(k==='rich') {
      const content=element(box,'div');
      let list;
      for(const part of b.parts) {
        const {style,text}=part;
        if(style==='li') {
          if(!list) list=element(content,'ul');
          element(list,'li','',text);
          continue;
        }
        list=null;
        if(style==='icon') {
          const icon=element(content,'i');
          icon.setAttribute('data-lucide',text);
          icon.setAttribute('aria-hidden','true');
        } else if(style==='hint') {
          const hint=button(content,'说明',()=>{note.hidden=!note.hidden;hint.setAttribute('aria-expanded',String(!note.hidden));});
          hint.classList.add('iui-ghost');
          hint.setAttribute('data-tooltip',text);
          hint.setAttribute('aria-expanded','false');
          const note=element(content,'span','text-small',text);
          note.hidden=true;
        } else element(content,style,'',text);
      }
      return;
    }
    if(k==='table') {
      const wrap=element(box,'div','table-responsive');
      const table=element(wrap,'table','table table-sm');
      table.setAttribute('aria-label',b.label);
      const head=element(element(table,'thead'),'tr');
      for(const col of b.columns) element(head,'th','',col).scope='col';
      const body=element(table,'tbody');
      const cells=b.rows.map(row=>{
        const tr=element(body,'tr');
        return row.map(()=>element(tr,'td'));
      });
      redraw.add(()=>b.rows.forEach((r,i)=>r.forEach((e,j)=>{cells[i][j].textContent=display(evaluate(e));})));
      return;
    }
    if(k==='timer'||k==='clock') {
      const out=element(box,'time','iui-number tabular-nums');
      let remaining=b.seconds*1000, end=0, interval, toggle;
      const stop=()=>{clearInterval(interval);interval=undefined;};
      const updateTime=()=>{
        if(!root.isConnected) return stop();
        if(k==='clock') {out.textContent=new Date().toLocaleTimeString('zh-CN',{hour12:false});return;}
        if(end) remaining=Math.max(0,end-Date.now());
        const t=Math.ceil(remaining/1000);
        out.textContent=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
        if(!t) {stop();end=0;}
        toggle.textContent=end?'暂停':remaining===0?'重新开始':'开始';
      };
      if(k==='clock') {updateTime();interval=setInterval(updateTime,1000);return;}
      const actions=element(box,'div','viz-row');
      toggle=button(actions,'开始',()=>{
        if(end) {updateTime();end=0;stop();}
        else {
          end=Date.now()+(remaining||b.seconds*1000);
          interval=setInterval(updateTime,200);
        }
        updateTime();
      });
      const reset=()=>{stop();end=0;remaining=b.seconds*1000;updateTime();};
      button(actions,'重置',reset);
      reset();
      return {reset};
    }
    function source(parent,item) {
      const holder=element(parent,'div','iui-stack');
      const media=item.media;
      if(media) {
        const type=media.startsWith('data:image/')?'img':media.startsWith('data:audio/')?'audio':'video';
        const node=element(holder,type,'iui-media');
        if(type==='img') node.alt=item.title;
        else { node.controls=true; node.preload='none'; }
        node.onerror=()=>{
          node.hidden=true;
          element(holder,'span','text-small','媒体不可用，可查看下方来源。');
        };
        node.src=media;
      }
      element(holder,'div','',item.detail);
      if(item.facts) {
        const facts=element(holder,'dl','iui-stack');
        for(const [name,value] of item.facts) {
          const pair=element(facts,'div','line');
          element(pair,'dt','text-small',name);
          element(pair,'dd','tabular-nums',value);
        }
      }
      citeSource(holder,item);
    }
    if(k==='catalog') {
      const grid=element(box,'div','viz-grid');
      const detail=element(box,'div','iui-stack');
      detail.setAttribute('aria-live','polite');
      let index=0;
      const buttons=b.items.map((item,i)=>{
        const pick=button(grid,'',()=>{index=i;render();sync();});
        pick.classList.add('iui-block');
        if(item.media?.startsWith('data:image/')) {
          const thumb=element(pick,'img');
          thumb.alt='';
          thumb.width=32; thumb.height=32;
          thumb.onerror=()=>{thumb.hidden=true;};
          thumb.src=item.media;
        }
        element(pick,'span','',item.title);
        return pick;
      });
      function render(){
        buttons.forEach((p,i)=>p.setAttribute('aria-pressed',String(i===index)));
        detail.replaceChildren();
        source(detail,b.items[index]);
      }
      render();
      return {decision:()=>b.label+' '+b.items[index].title+'（'+b.items[index].key+'）',reset:()=>{index=0;render();}};
    }
    if(k==='sources') {
      for(const item of b.items) {
        const wrap=element(box,'details');
        element(wrap,'summary','',item.title);
        source(wrap,item);
      }
      return;
    }
    const current=element(box,'div','iui-stack');
    current.setAttribute('aria-live','polite');
    const controls=element(box,'div','viz-row');
    let index=0, reverse=false;
    const move=delta=>{index+=delta;reverse=false;render();sync();};
    const prev=button(controls,'上一张',()=>move(-1));
    const counter=element(controls,'span','tabular-nums text-small');
    const next=button(controls,'下一张',()=>move(1));
    const flip=k==='deck'?button(controls,'查看答案',()=>{reverse=!reverse;render();}):null;
    function render() {
      current.replaceChildren();
      counter.textContent=(index+1)+' / '+b.items.length;
      prev.disabled=index===0;
      next.disabled=index===b.items.length-1;
      const item=b.items[index];
      if(flip) {
        element(current,'div','card',reverse?item.detail:item.title);
        flip.textContent=reverse?'查看问题':'查看答案';
      } else {
        element(current,'strong','',item.title);
        source(current,item);
      }
    }
    render();
    return {decision:()=>b.label+' '+b.items[index].title,reset:()=>{index=0;reverse=false;render();}};
  }
