// Bound fields use a response-local Map. Expression data never becomes source code.
  function evaluate(e,x) {
    if(!Array.isArray(e)) {
      if(e==='$x') return x;
      if(typeof e==='string' && e.startsWith('$')) return shared.get(e.slice(1))?.value ?? null;
      return e;
    }
    const [op,left,right,otherwise]=e;
    const a=evaluate(left,x);
    if(a===null) return null;
    if(op==='if') return evaluate(a?right:otherwise,x);
    if(op==='not') return !a;
    if(op==='count') return Array.isArray(a)?a.length:null;
    const b=evaluate(right,x);
    if(op==='==') return a===b;
    if(op==='and') return Boolean(a&&b);
    if(op==='or') return Boolean(a||b);
    if(!Number.isFinite(a) || (e.length===3 && !Number.isFinite(b))) return null;
    const result={
      '+':()=>a+b, '-':()=>a-b, '*':()=>a*b, '/':()=>a/b, pow:()=>Math.pow(a,b),
      min:()=>Math.min(a,b), max:()=>Math.max(a,b), neg:()=>-a, abs:()=>Math.abs(a),
      sin:()=>Math.sin(a), cos:()=>Math.cos(a), round:()=>Math.round(a), sqrt:()=>Math.sqrt(a),
      '>':()=>a>b,'<':()=>a<b,'>=':()=>a>=b,'<=':()=>a<=b
    }[op]();
    return typeof result==='boolean'||Number.isFinite(result) ? result : null;
  }
  function display(v) {
    if(typeof v==='boolean') return v?'是':'否';
    if(typeof v==='number') return v.toLocaleString('zh-CN',{maximumFractionDigits:5});
    if(Array.isArray(v)) return v.join('、') || '无';
    return v==null?'—':String(v);
  }
  function mountUI(scene,spec) {
    const fields=[], parts=[], resets=[], checks=[];
    function input(box,b) {
      const k=b.kind, unit=b.unit||'', groupId=root.id+'-input-'+b.id;
      const f={id:b.id, label:b.label, value:null};
      fields.push(f);
      shared.set(b.id,f);
      const error=element(box,'div','text-destructive text-small');
      error.setAttribute('role','alert');
      error.id=groupId+'-error';
      error.hidden=true;
      function assign(value,message='') {
        f.value=message?null:value;
        error.textContent=message;
        error.hidden=!message;
        changed();
      }
      function caption(txt) {
        const label=element(box,'div','',txt);
        label.id=groupId;
        box.setAttribute('role','group');
        box.setAttribute('aria-labelledby',groupId);
        return label;
      }
      if(['tabs','quiz','radio','tasks','select'].includes(k)) {
        caption(b.label);
        const task=k==='tasks';
        const group=element(box,'div',k==='tabs'||k==='radio'?'viz-row':'iui-stack');
        const items=[];
        let select;
        if(k==='select') {
          select=element(group,'select','iui-editor');
          select.setAttribute('aria-labelledby',groupId);
          element(select,'option','','请选择').value='';
          select.onchange=()=>assign(select.value||null,select.value?'':'请选择一项。');
        }
        b.options.forEach(v=>{
          if(select) element(select,'option','',v).value=v;
          else if(k==='tabs'||k==='quiz') items.push(button(group,v,()=>assign(v)));
          else {
            const label=element(group,'label','iui-check cursor-interaction');
            const opt=element(label,'input','iui-mark cursor-interaction');
            opt.name=groupId;
            opt.type=task?'checkbox':'radio';
            items.push(opt);
            element(label,'span','',v);
            opt.onchange=()=>assign(task?b.options.filter((_,i)=>items[i].checked):v);
          }
        });
        const feedback=element(box,'div','text-small');
        feedback.setAttribute('aria-live','polite');
        f.defaultValue=task?[]:b.value??null;
        f.valid=v=>task?Array.isArray(v)&&v.length<=b.options.length&&v.every(o=>b.options.includes(o))&&new Set(v).size===v.length:b.options.includes(v);
        f.paint=()=>{
          if(select) select.value=f.value||'';
          items.forEach((item,i)=>{
            const v=b.options[i];
            if(item.tagName==='BUTTON') item.setAttribute('aria-pressed',String(v===f.value));
            else item.checked=task?f.value.includes(v):f.value===v;
          });
          feedback.textContent=task&&f.value.length?'已完成 '+f.value.join('、'):
            k==='quiz' && f.value ? (f.value===b.answer?'答对了。':'再想一想。')+b.explain:'';
          feedback.hidden=!feedback.textContent;
        };
      } else {
        const check=k==='check', numeric=k==='range'||k==='number';
        const label=element(box,'label',check?'iui-check cursor-interaction':'iui-field');
        const captionEl=check?null:element(label,'span','tabular-nums');
        const el=element(label,k==='textarea'?'textarea':'input',check?'iui-mark cursor-interaction':k==='range'?'iui-slider cursor-interaction':'iui-editor');
        if(check) element(label,'span','',b.label);
        el.setAttribute('aria-describedby',error.id);
        if(k!=='textarea') el.type=check?'checkbox':k;
        else el.rows=4;
        if(numeric) Object.assign(el,{min:b.min,max:b.max,step:b.step});
        if(k==='textarea'||k==='text') el.maxLength=k==='text'?256:4000;
        if(b.required) el.required=true;
        f.defaultValue=b.value??(check?false:'');
        f.valid=v=>{
          if(check) return typeof v==='boolean';
          if(numeric) return Number.isFinite(v)&&v>=b.min&&v<=b.max&&Math.abs((v-b.min)/b.step-Math.round((v-b.min)/b.step))<1e-6;
          if(typeof v!=='string') return false;
          if(k==='date') return !v || (/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v);
          return v.length<=el.maxLength;
        };
        const read=()=>check?el.checked:numeric?el.valueAsNumber:el.value;
        el.oninput=()=>{
          const v=read();
          const message=numeric&&(!f.valid(v)||!el.validity.valid)?'请输入 '+b.min+' 至 '+b.max+' 之间的数，步长 '+b.step+'。':
            (b.required&&!String(v).trim())||!el.validity.valid?'请填写有效的'+b.label+'。':'';
          el.setAttribute('aria-invalid',String(Boolean(message)));
          assign(v,message);
        };
        f.paint=()=>{
          if(captionEl) captionEl.textContent=b.label+(k==='range'?'　'+display(f.value)+unit:unit?'（'+unit+'）':'');
          if(check) el.checked=f.value;
          else if(f.value!==null && read()!==f.value) el.value=f.value;
          if(k==='range') paintSlider(el);
        };
        f.clear=()=>{ el.removeAttribute('aria-invalid'); if(!check) el.value=f.value; };
      }
      box.append(error);
      f.restore=v=>{
        f.value=f.valid(v)?v:f.defaultValue;
        error.hidden=true;
        error.textContent='';
        f.clear?.();
      };
      f.restore();
      redraw.add(f.paint);
      parts.push({box, get:()=>f.value===null || (b.required&&!String(f.value).trim())?null:
        f.value===''?'':b.label+' '+display(f.value)+unit});
    }
    function mount(parent,b) {
      const k=b.kind;
      const box=element(parent,'div','iui-stack');
      if(b.when!==undefined) redraw.add(()=>{box.hidden=!evaluate(b.when);});
      if(b.children) {
        let wrap=box;
        if(k==='details') {
          wrap=element(box,'details');
          element(wrap,'summary','',b.label);
        }
        const inner=element(wrap,'div',k==='grid'?'viz-grid':k==='row'?'viz-row':'iui-stack');
        inner.setAttribute('aria-label',b.label);
        for(const c of b.children) mount(inner,c);
      } else if(k==='matrix') {
        const field=mountMatrix(box,b);
        fields.push(field);
        shared.set(b.id,field);
        parts.push({box,get:field.decision});
      } else if(b.id) input(box,b);
      else if(['value','progress','note','badge'].includes(k)) {
        const label=element(box,'div','text-small',b.label);
        const output=element(box,'div',k==='value'?'iui-number tabular-nums':k==='badge'?'viz-badge':'');
        output.setAttribute('aria-live','polite');
        let track,bar;
        if(k==='progress') {
          track=element(box,'div','track');
          track.setAttribute('role','progressbar');
          track.setAttribute('aria-label',b.label);
          track.setAttribute('aria-valuemin','0');
          track.setAttribute('aria-valuemax',b.max);
          bar=element(track,'div','bar');
        }
        let current;
        redraw.add(()=>{
          current=evaluate(b.expr);
          if(track && !Number.isFinite(current)) current=null;
          output.textContent=current===null?'请检查输入或计算范围。':display(current)+(b.unit||'');
          if(track) {
            const n=Math.max(0,Math.min(current??0,b.max));
            bar.style.width=(100*n/b.max)+'%';
            track.setAttribute('aria-valuenow',n);
          }
        });
        if(k==='value'||k==='progress') parts.push({box,get:()=>current===null?null:label.textContent+' '+output.textContent});
      } else if(k==='plot'||k==='graph') {
        checks.push({box,ok:figure(box,b)});
      } else {
        const extra=accessory(box,b);
        if(extra?.decision) parts.push({box,get:extra.decision});
        if(extra?.reset) resets.push(extra.reset);
      }
    }
    for(const block of spec.blocks) mount(scene,block);
    const actions=spec.reset?element(scene,'div','viz-row'):null;
    if(actions) {
      button(actions,'恢复初始状态',()=>{
        for(const field of fields) field.restore();
        for(const reset of resets) reset();
        changed();
      }).classList.add('iui-ghost');
    }
    const visible=box=>!box.closest('[hidden]')&&!box.closest('details:not([open])');
    scene.addEventListener('toggle',()=>sync(),true);
    return {
      actions,
      save:()=>Object.fromEntries(fields.map(f=>[f.id,f.save ? f.save() : f.value])),
      load:s=>fields.forEach(f=>f.restore(s&&Object.hasOwn(s,f.id)?s[f.id]:undefined)),
      summary(){
        if(checks.some(c=>visible(c.box)&&!c.ok())) return null;
        const list=parts.filter(p=>visible(p.box)).map(p=>p.get());
        if(!list.length||list.includes(null)) return null;
        return list.filter(Boolean).join('，').replace(/[\r\u000a\u2028\u2029]+/g,' ');
      }
    };
  }
