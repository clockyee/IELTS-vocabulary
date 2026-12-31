'use strict';

// Passage practice is independent of dictation and reading-book group numbers.
// Private sentences are injected by the standalone builder, never fetched.
const PassageStudy=(()=>{
  const prefix='ielts.rw.v1.passage.birds.';
  const originals=window.privateBirdExamples;
  const modes={study:'按文背诵',cn:'英译中',en:'中译英',cloze:'语境填空',pairs:'考点对应'};
  const links=BirdWords.flatMap((w,i)=>{
    if(!w.pair)return [];
    const {base,links}=w.pair;
    const list=links.map(([word,zh])=>({i,word,zh,base}));
    if(base!==w.word)list.unshift({i,word:base,zh:'分泌',base:w.word});
    return list;
  });
  const topics=[...new Set(BirdWords.map(w=>w.topic))];
  let mode='study', topic='', original=!!originals, hidden=false, task;
  const key=()=>prefix+(mode==='cloze' && original?'original':mode);
  const length=m=>m==='pairs'?links.length:BirdWords.length;
  function valid(k,v){
    const m=k.slice(prefix.length), n=length(m);
    return ['cn','en','cloze','original','pairs'].includes(m) && Array.isArray(v.ids) &&
      v.ids.length>0 && v.ids.length<=n && v.ids.length===new Set(v.ids).size &&
      v.ids.every(i=>Number.isInteger(i)&&i>=0&&i<n) &&
      Array.isArray(v.values) && v.values.length===v.ids.length &&
      v.values.every(a=>a===null || (typeof a==='string' && a.length<=200)) &&
      typeof v.done==='boolean' && Array.isArray(v.accepted) &&
      v.accepted.every(i=>v.done && v.ids.includes(i)) && Array.isArray(v.flagged) && v.flagged.every(i=>v.done && v.ids.includes(i));
  }
  function save(){task.updatedAt=Date.now();Progress.put(key(),task);}
  function start(ids=Array.from({length:length(mode)},(_,i)=>i)){
    for(let i=ids.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [ids[i],ids[j]]=[ids[j],ids[i]];
    }
    task={ids,values:ids.map(()=>''),done:false,accepted:[],flagged:[]};save();
  }
  function example(w){return original?originals[w.src]:w;}
  const form=w=>original?w.form:w.token;
  function marked(w,gap=false){
    const text=example(w).en;
    const pattern=new RegExp('\\b'+form(w).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','ig');
    let out='',end=0;
    for(const match of text.matchAll(pattern)){
      out+=esc(text.slice(end,match.index))+(gap?'<b class="bird-gap">______</b>':'<mark>'+esc(match[0])+'</mark>');
      end=match.index+match[0].length;
    }
    return out+esc(text.slice(end));
  }
  function relation(w){
    if(!w.pair)return '';
    const {base,links,tip}=w.pair;
    return `<aside class="bird-relation"><strong>考点对应 · ${esc(base)}${base!==w.word?' <span>v. 分泌</span>':''}</strong>
      <div>${links.map(([a,b])=>`<span lang="en">${esc(a)} <small lang="zh">${esc(b)}</small></span>`).join('')}</div>
      <p>${esc(tip)}</p></aside>`;
  }
  function context(w,hide=false){
    return `<p class="bird-example" lang="en">${marked(w)}</p>
      <div class="bird-explain" ${hide?'hidden':''}><p>${esc(example(w).cn)}</p>
      <p><strong>${esc(w.collocation)}</strong> · ${esc(w.note)}</p>${relation(w)}</div>`;
  }
  function study(){
    return BirdWords.map((w,i)=>topic && w.topic!==topic?'':`<article class="bird-card" data-word="${i}">
      <div class="bird-meta">${String(i+1).padStart(2,'0')}　${esc(w.topic)} · ${esc(w.src[0])} 段 · PDF ${esc(w.page)}</div>
      <div class="bird-title"><h2 lang="en">${esc(w.word)}</h2><small>${esc(w.pos)}</small>
      <span class="bird-zh" ${hidden?'hidden':''}>${esc(w.zh)}</span>
      <button data-act="reveal" aria-expanded="${!hidden}">${hidden?'看释义':'收起释义'}</button></div>
      ${context(w,hidden)}</article>`).join('');
  }
  function prompt(i){
    if(mode==='pairs'){
      const l=links[i];
      return `<strong>${esc(l.word)}</strong>　${esc(l.zh)} <small>→ ${l.word==='secrete'?'写名词':'写对应的考点词'}</small>`;
    }
    const w=BirdWords[i];
    if(mode==='cloze')return `${marked(w,true)} <small>（${esc(w.zh.split('，')[0])}）</small>`;
    return `<strong>${esc(mode==='cn'?w.word:w.zh)}</strong>　<small>${esc(w.pos)}</small>`;
  }
  function answer(i){
    if(mode==='pairs')return {word:links[i].base};
    const w=BirdWords[i];
    if(mode!=='cloze')return w;
    return {word:form(w),variants:w.word==='odour'?[form(w).replace('ou','o')]:[]};
  }
  const right=(i,k)=>task.accepted.includes(i) ||
    (!task.flagged.includes(i) && Writing.match(answer(i),task.values[k],mode==='cn'?'cn':'en')==='ok');
  const missed=()=>task.ids.filter((i,k)=>!right(i,k));
  const filled=()=>task.values.filter(v=>v===null||v.trim()).length;
  function row(i,k){
    const val=task.values[k], num=k+1;
    const question=`<div class="bird-q"><small>${num}</small><div>${prompt(i)}</div></div>`;
    if(!task.done)return `<div class="bird-row" data-k="${k}">${question}
      <input data-answer="${k}" aria-label="第 ${num} 题" maxlength="200" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="next"
      value="${esc(val??'')}" ${val===null?'disabled placeholder="已标不会"':''}>
      <button data-act="skip" aria-pressed="${val===null}">${val===null?'撤销':'不会'}</button></div>`;
    const ok=right(i,k), w=BirdWords[mode==='pairs'?links[i].i:i];
    return `<div class="bird-result" data-k="${k}">${question}
      <p class="${ok?'bird-ok':'bird-miss'}">${ok?'正确':val===null?'不会':!val.trim()?'未答':'待核'}　${esc(val??'')}　
      <strong>参考　${esc(mode==='cn'?w.zh:answer(i).word)}</strong>
      ${val && val.trim()?`<button data-act="accept">${ok?'标为需复习':'也对'}</button>`:''}</p>
      <details><summary>看例句与用法</summary>${context(w)}</details></div>`;
  }
  function quiz(){
    task=Progress.get(key());
    if(!task || !valid(key(),task))start();
    const n=task.ids.length, wrong=task.done?missed().length:0;
    const status=task.done?`正确 ${n-wrong} / ${n} · 待复习 ${wrong}`:`已答 ${filled()} / ${n}`;
    const guide={cn:'写一个语境义即可。',en:'按词条写英文，留意固定的复数形式。',cloze:'按句意写出空缺处的实际词形。',pairs:'根据提示，写出本组对应词。注意词性和含义的差别。'};
    return `<div class="rw-head"><strong id="bird-count" role="status">${status}</strong>
      <div class="rw-actions"><button class="outline" data-act="restart">全组乱序重测</button>
      ${task.done?(wrong?'<button class="primary" data-act="retry">重练错词</button>':''):'<button class="primary" id="bird-grade" data-act="grade" '+(!filled()?'disabled':'')+'>批改</button>'}</div></div>
      <div class="bird-guide">${guide[mode]} 各模式分别保存进度。${task.done?'未答题也会加入重练。':'按回车跳到下一题。'}</div>
      <div class="bird-rows ${mode==='cloze'?'bird-cloze':''}">${task.ids.map(row).join('')}</div>`;
  }
  function render(){
    const root=$('passage-panel');
    root.innerHTML=`<header class="bird-heading"><div><h1>01　鸟类定向</h1>
      <p class="guide">阅读真经 5 · Orientation of Birds　${BirdWords.length} 词 · 5 组考点</p></div>
      ${originals?`<button data-act="source" class="outline">${original?'切换到改写句':'切换到教材原句'}</button>`:''}</header>
      <div class="bird-controls"><div class="rw-switch" role="group" aria-label="阅读做题词汇练习">${Object.entries(modes).map(([m,label])=>`<button data-view="${m}" aria-pressed="${m===mode}">${label}</button>`).join('')}</div>
      ${mode==='study'?`<div class="bird-options"><select aria-label="按主题筛选" id="bird-topic"><option value="">全部主题</option>${topics.map(t=>`<option ${t===topic?'selected':''}>${esc(t)}</option>`).join('')}</select>
      <button data-act="hide" class="outline">${hidden?'全部显示':'遮住释义'}</button></div>`:''}</div>
      <p class="bird-source">${original?'教材原句 · 已规范标点':'按原文语境改写'}　${mode==='study'?'可遮住释义逐词回忆。切换练习后自动乱序。':'乱序测试'}</p>
      <div class="sheet">${mode==='study'?study():quiz()}</div>`;
  }
  function route(view){
    mode=Object.hasOwn(modes,view)?view:view==='quiz'?'cn':'study';
    topic='';hidden=false;
  }
  function bind(){
    const root=$('passage-panel');
    const tally=()=>{
      const n=filled();
      $('bird-count').textContent=`已答 ${n} / ${task.ids.length}`;
      $('bird-grade').disabled=!n;
    };
    root.onchange=e=>{if(e.target.id==='bird-topic'){topic=e.target.value;render();}};
    root.oninput=e=>{
      if(e.target.dataset.answer==null)return;
      task.values[+e.target.dataset.answer]=e.target.value;save();tally();
    };
    root.onkeydown=e=>{
      if(e.isComposing || e.key!=='Enter' || e.target.dataset.answer==null)return;
      e.preventDefault();
      const inputs=[...root.querySelectorAll('input:enabled')];
      (inputs[inputs.indexOf(e.target)+1]||$('bird-grade')).focus();
    };
    root.onclick=e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.dataset.view){
        mode=b.dataset.view;
        if(location.hash.includes('passage=birds')){
          try{history.replaceState(null,'','#passage=birds&view='+mode);}catch{}
        }
        render();return;
      }
      const host=b.closest('[data-k]'), k=Number(host?.dataset.k);
      switch(b.dataset.act){
        case 'source':original=!original;break;
        case 'hide':hidden=!hidden;break;
        case 'reveal':{
          const card=b.closest('article'), show=b.getAttribute('aria-expanded')==='false';
          for(const el of card.querySelectorAll('.bird-zh,.bird-explain'))el.hidden=!show;
          b.setAttribute('aria-expanded',String(show));b.textContent=show?'收起释义':'看释义';return;
        }
        case 'skip':
          task.values[k]=task.values[k]===null?'':null;
          save();host.outerHTML=row(task.ids[k],k);tally();return;
        case 'grade':if(!filled())return;task.done=true;save();break;
        case 'restart':
          if(!task.done && filled() && !confirm('清除本次作答并重新乱序？'))return;
          start();break;
        case 'retry':start(missed());break;
        case 'accept':{
          const i=task.ids[k];
          const toReview=right(i,k);
          task.accepted=task.accepted.filter(j=>j!==i);
          task.flagged=task.flagged.filter(j=>j!==i);
          (toReview?task.flagged:task.accepted).push(i);
          save();break;
        }
        default:return;
      }
      render();if(!['source','accept'].includes(b.dataset.act))window.scrollTo(0,0);
    };
  }
  return {prefix,valid,route,bind,render};
})();
