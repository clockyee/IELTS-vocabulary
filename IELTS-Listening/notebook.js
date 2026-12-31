'use strict';
function createListeningNotebook({$,esc,fmt,message,lesson,stop,match}){
 const reasons=['没听清','听到但反应慢','不懂意思','拼写错'];
 const tokens=text=>Array.from(text.matchAll(/[a-zA-Z0-9]+(?:[’'][a-zA-Z0-9]+|,(?=\d)\d+)*/g));
 const keyOf=s=>s.toLowerCase().replace(/’/g,"'").trim();
 const lookup=(l,s)=>l.gloss?.[keyOf(s)]||listeningLexicon[keyOf(s)]||'';
 const byId=new Map(),scratch=new Map();
 const tab=()=>$('wordTab'),box=()=>$('wordPane');
 const labels={all:'全部',due:'待复习',miss:'上次写错',known:'已掌握'};
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const getGloss=(l,s)=>typeof lookup(l,s)==='string'?lookup(l,s):'';
 const rec=new Audio();
 let clipVersion=0,recTimer=0,recURL='',recKey='',speaking=false,currentButton;
 let choose=null,sequence=[],cursor=0,submitted=null,filter='all',reason='',quiz=false,missed=new Set(),tested=new Set(),speed=1;
 let dbPromise;
 function db(){
  if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
   const r=indexedDB.open('ielts-listening-words',1);
   r.onupgradeneeded=()=>{r.result.createObjectStore('cards',{keyPath:'id'});r.result.createObjectStore('sources')};
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)
  });
  return dbPromise
 }
 async function transact(write,action){
  const d=await db();
  return new Promise((resolve,reject)=>{
   const tx=d.transaction(['cards','sources'],write?'readwrite':'readonly');
   const req=action(tx.objectStore('cards'),tx.objectStore('sources'));
   tx.oncomplete=()=>resolve(req?.result);tx.onabort=()=>reject(tx.error)
  })
 }
 function updateCount(){if(tab())tab().textContent='错词集 '+byId.size}
 const ready=transact(false,c=>c.getAll()).then(rows=>{rows.forEach(r=>byId.set(r.id,r));updateCount()}).catch(()=>{});
 function sourceId(d,p){
  const raw=d.parts[p].audio||'';
  return [d.id,p,raw.length,raw.slice(Math.floor(raw.length*.45),Math.floor(raw.length*.45)+18)].join(':')
 }
 // Audio is shared by cards from the same recording, independently of the last lesson cache.
 async function put(row,audio){
  let saved=true;
  try{
   await transact(true,(cards,sources)=>{
    if(audio){const r=sources.count(row.source);r.onsuccess=()=>{if(!r.result)sources.put(audio,row.source)}}
    cards.put(row)
   })
  }catch{if(audio)scratch.set(row.source,audio);saved=false}
  byId.set(row.id,row);updateCount();
  if(!saved)message('浏览器存储空间不足或不可用。请在离开前导出错词。');
  return saved
 }
 async function readSource(r){
  if(r.demo)return '';
  if(scratch.has(r.source))return scratch.get(r.source);
  const d=lesson();
  if(d.parts[r.p]&&sourceId(d,r.p)===r.source)return d.parts[r.p].audio;
  return transact(false,(_,s)=>s.get(r.source))
 }
 function halt(){
  clipVersion++;clearTimeout(recTimer);rec.pause();rec.onended=rec.onerror=rec.onloadedmetadata=null;
  if(speaking)window.speechSynthesis?.cancel();speaking=false;
  if(currentButton){currentButton.classList.remove('playing');currentButton=null}
 }
 function clearURL(){rec.removeAttribute('src');rec.load();if(recURL)URL.revokeObjectURL(recURL);recURL=recKey=''}
 async function listen(r,kind='piece',rate=1,times=1,button=null){
  const toggle=currentButton===button&&button;
  stop();if(toggle)return;
  const token=clipVersion;
  if(button){currentButton=button;button.classList.add('playing')}
  const full=kind==='line',a=full?r.left:r.a,b=full?r.right:r.b;
  const fail=()=>{if(token===clipVersion){halt();message('声音暂时无法播放，请检查本机录音或设备朗读。')}};
  const finish=()=>{
   if(token!==clipVersion)return;
   clearTimeout(recTimer);rec.pause();
   if(--times>0)recTimer=setTimeout(begin,550);else halt()
  };
  function begin(){
   if(token!==clipVersion)return;
   if(r.demo){
    if(!window.speechSynthesis)return fail();
    const u=new SpeechSynthesisUtterance(full?r.line:r.word);u.lang='en-GB';u.rate=rate*.93;u.onend=finish;u.onerror=fail;
    speaking=true;window.speechSynthesis.speak(u);return
   }
   if(a>=rec.duration)return fail();
   let finished=false;
   const done=()=>{if(!finished&&clipVersion===token){finished=true;finish()}};
   function poll(){
    if(token!==clipVersion||finished)return;
    if(!rec.seeking&&rec.currentTime>=b-.009)return done();
    recTimer=setTimeout(poll,Math.min(100,Math.max(14,(b-rec.currentTime)*1000/rate)))
   }
   rec.onended=done;rec.currentTime=a;rec.playbackRate=rate;
   rec.play().then(poll).catch(fail)
  }
  try{
   if(r.demo)return begin();
   if(recKey!==r.source){
    const raw=await readSource(r);if(token!==clipVersion)return;
    const [meta,str]=raw.split(','),bin=atob(str),bytes=new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
    clearURL();recKey=r.source;recURL=URL.createObjectURL(new Blob([bytes],{type:meta.slice(5).split(';')[0]}));
    rec.src=recURL
   }
   rec.onerror=fail;
   if(rec.readyState>=1)begin();else{rec.onloadedmetadata=()=>{rec.onloadedmetadata=null;begin()};rec.load()}
  }catch{fail()}
 }
 let translator;
 async function translate(text,el,manual=false){
  const opts={sourceLanguage:'en',targetLanguage:'zh'};
  try{
   if(!('Translator' in window))throw Error();
   const status=await Translator.availability(opts);
   if(status==='unavailable')throw Error();
   if(!manual&&status!=='available'){
    el.innerHTML='<button class="link">启用浏览器本地翻译</button> <small>首次需下载语言包</small>';
    el.querySelector('button').onclick=()=>translate(text,el,true);return
   }
   el.textContent='正在使用设备翻译…';
   translator=translator||await Translator.create(opts);
   el.textContent=await translator.translate(text)
  }catch{
   el.innerHTML='<small>此句没有附带译文，当前浏览器的本地翻译也不可用。可导入双语练习，或为本句补充中文。</small>'
  }
 }
 const zhKey=(d,p,i)=>'ielts.listen.v1.zh.'+d.id+'.'+p+'.'+i;
 function getZh(d,p,i){
  try{return localStorage.getItem(zhKey(d,p,i))||d.parts[p].lines[i].zh||''}
  catch{return d.parts[p].lines[i].zh||''}
 }
 function result(p,i){
  const d=lesson(),l=d.parts[p].lines[i],ts=tokens(l.text);
  let last=0;
  const html=ts.map((t,n)=>{
   const s=esc(l.text.slice(last,t.index));last=t.index+t[0].length;
   return s+'<span data-token="'+n+'">'+esc(t[0])+'</span>'
  }).join('')+esc(l.text.slice(last));
  return `<div class="collector" data-p="${p}" data-i="${i}"><div class="row"><small>点一个词，或从首词划到末词</small><button class="link" id="translateToggle">收起中文</button></div>
   <p class="line selectable" id="pickText" lang="en">${html}</p>
   <div id="translation"><p id="sentenceZh">${esc(getZh(d,p,i))}</p>${l.zh?'':'<details><summary>补充译文</summary><textarea id="customZh" maxlength="1200" rows="2" placeholder="只保存在此浏览器"></textarea><button id="keepZh">保存译文</button></details>'}</div>
   <div class="chunks flex" id="chunkButtons"></div><div id="selectionTools" hidden></div>
  </div>`
 }
 function bind(){
  choose=null;updateCount();
  const root=document.querySelector('.collector');if(!root)return;
  const d=lesson(),p=+root.dataset.p,i=+root.dataset.i,l=d.parts[p].lines[i],ts=tokens(l.text),ref=$('pickText'),zh=$('sentenceZh');
  if(!getZh(d,p,i)&&!zh.textContent)translate(l.text,zh);
  $('translateToggle').onclick=e=>{const t=$('translation');t.hidden=!t.hidden;e.currentTarget.textContent=t.hidden?'显示中文':'收起中文'};
  if($('keepZh'))$('keepZh').onclick=()=>{
   const value=$('customZh').value.trim();if(!value)return;
   try{localStorage.setItem(zhKey(d,p,i),value)}catch{message('设备存储不可用')}
   zh.textContent=value;$('keepZh').closest('details').open=false
  };
  const string=(u,v)=>l.text.slice(ts[u].index,ts[v].index+ts[v][0].length);
  function pick(x,y=x){
   const u=Math.min(x,y),v=Math.max(x,y),word=string(u,v);
   if(choose&&choose.id===d.id+':'+p+':'+i+':'+u+':'+v&&choose.word===word)return;
   halt();
   const hasTime=l.times?.length===ts.length;
   const approx=n=>l.a+(l.b-l.a)*n/l.text.length;
   const a=hasTime?l.times[u][0]:approx(ts[u].index),b=hasTime?l.times[v][1]:approx(ts[v].index+ts[v][0].length);
   const id=d.id+':'+p+':'+i+':'+u+':'+v;
   let prior=byId.get(id);if(prior?.line!==l.text)prior=null;
   const model={id,p,i,u,v,word,lesson:d.title,lessonId:d.id,source:sourceId(d,p),line:l.text,
    zh:zh.querySelector('small,button')?'':zh.textContent,gloss:getGloss(l,word),left:l.a,right:l.b,
    demo:d.id==='demo',exact:hasTime,a:Math.max(l.a,a-.055),b:Math.min(l.b,b+.065),reason:reasons[0],
    tries:0,streak:0,last:null,created:Date.now()};
   choose=prior?{...model,...prior,source:model.source,zh:model.zh||prior.zh}:model;
   ref.querySelectorAll('span').forEach((z,k)=>z.classList.toggle('picked',k>=u&&k<=v));
   pickPanel(choose,d.parts[p].audio,!!prior);
  }
  let first=null;
  ref.onclick=e=>{
   const t=e.target.closest('[data-token]');if(!t)return;
   if(!getSelection().isCollapsed&&fromSelection())return;
   const k=+t.dataset.token;
   if(first!==null&&first!==k){pick(first,k);first=null}
   else{pick(k);first=k}
  };
  function fromSelection(){
   const sel=getSelection();if(!sel.rangeCount||sel.isCollapsed)return false;
   const range=sel.getRangeAt(0);if(!ref.contains(range.startContainer)||!ref.contains(range.endContainer))return false;
   const offset=(node,n)=>{const r=document.createRange();r.selectNodeContents(ref);r.setEnd(node,n);return r.toString().length};
   const a=offset(range.startContainer,range.startOffset),b=offset(range.endContainer,range.endOffset);
   const indices=ts.map((t,k)=>t.index<b&&t.index+t[0].length>a?k:-1).filter(k=>k>=0);
   if(!indices.length)return false;
   first=null;pick(indices[0],indices.at(-1));return true
  }
  // Also works with the drag handles on iOS and Android.
  ref.onpointerup=()=>setTimeout(()=>{if(ref.isConnected)fromSelection()},0);
  root.selectRange=pick;root.getSelectionWords=fromSelection;root.clearFirst=()=>{first=null};
  $('chunkButtons').replaceChildren();
  const groups=[];
  for(let j=0;j<ts.length;j++){
   for(let end=Math.min(ts.length-1,j+6);end>=j;end--){
    const k=keyOf(string(j,end));
    if(l.gloss&&own(l.gloss,k)&&(end>j||ts[j][0].length>=7)){
     groups.push([j,end]);j=end;break
    }
   }
  }
  groups.slice(0,5).forEach(([u,v])=>{
   const b=document.createElement('button');b.textContent='▶ '+string(u,v);
   b.onclick=()=>{first=null;pick(u,v);listen(choose,'piece',1,1,b)};$('chunkButtons').append(b)
  })
 }
 let delay;
 document.addEventListener('selectionchange',()=>{
  clearTimeout(delay);
  if(!getSelection()?.isCollapsed)delay=setTimeout(()=>document.querySelector('.collector')?.getSelectionWords?.(),130)
 });
 function trimUI(r){
  if(r.demo)return '<small>示例使用设备朗读。</small>';
  return `<details class="trim"><summary>${r.exact?'按词定位':'按字幕估算，建议试听'} · 微调原声</summary>
   <div class="trimGrid">${[['a','起点'],['b','终点']].map(([k,t])=>`<label>${t} <output>${r[k].toFixed(2)} 秒</output><input type="range" data-edge="${k}" min="${r.left}" max="${r.right}" step=".01" value="${r[k]}"></label>`).join('')}</div></details>`
 }
 function wireTrim(el,row){
  el.querySelectorAll('[data-edge]').forEach(input=>input.oninput=()=>{
   halt();const k=input.dataset.edge;
   row[k]=k==='a'?Math.max(row.left,Math.min(+input.value,row.b-.07)):Math.min(row.right,Math.max(+input.value,row.a+.07));
   input.value=row[k];input.previousElementSibling.textContent=row[k].toFixed(2)+' 秒'
  })
 }
 function reasonsList(selected){return reasons.map(v=>`<option ${v===selected?'selected':''}>${v}</option>`).join('')}
 function pickPanel(r,source,exists){
  const el=$('selectionTools');el.hidden=false;
  el.innerHTML=`<div class="row"><strong lang="en">${esc(r.word)}</strong><button class="link" id="resetPick">重新选词</button></div>
   <div class="flex"><button id="tryClip" class="soft">▶ 听选段</button><button id="slowClip">0.8× 听三遍</button><button id="tryLine">听整句</button></div>
   ${trimUI(r)}
   <div class="flex editWord"><input aria-label="词义或笔记" id="gloss" placeholder="词义或笔记，可留空" maxlength="250" value="${esc(r.gloss)}"><select id="why" aria-label="错因">${reasonsList(r.reason)}</select><button class="primary" id="keepWord">${exists?'更新错词':'加入错词集'}</button></div>
   <small>释义可修改。收藏后可遮住原文再听写。</small>`;
  wireTrim(el,r);
  $('resetPick').onclick=()=>{halt();getSelection().removeAllRanges();el.hidden=true;$('pickText').querySelectorAll('.picked').forEach(s=>s.classList.remove('picked'));bind()};
  $('tryClip').onclick=e=>listen(r,'piece',1,1,e.currentTarget);
  $('slowClip').onclick=e=>listen(r,'piece',.8,3,e.currentTarget);
  $('tryLine').onclick=e=>listen(r,'line',1,1,e.currentTarget);
  $('keepWord').onclick=async e=>{
   const btn=e.currentTarget;btn.disabled=true;
   r.gloss=$('gloss').value.trim();r.reason=$('why').value;
   if(!$('sentenceZh').querySelector('small,button'))r.zh=$('sentenceZh').textContent;
   el.closest('.collector').clearFirst();
   const saved=await put({...r},source);
   if(btn.isConnected){btn.disabled=false;btn.textContent='更新错词'}
   if(saved)message('已保存「'+r.word+'」和'+(r.demo?'设备朗读。':'录音原声。'))
  }
 }
 function records(){
  return [...byId.values()].filter(r=>(!reason||r.reason===reason)&&
    (filter==='all'||filter==='known'&&r.streak>=2||filter==='due'&&r.streak<2||filter==='miss'&&r.last===false))
    .sort((a,b)=>b.created-a.created)
 }
 function origin(r){return esc(r.lesson)+' · Part '+(r.p+1)+' 第 '+(r.i+1)+' 句'+(r.demo?' · 设备朗读':' · '+fmt(r.a))}
 function options(){
  return `<div class="flex filters"><select aria-label="筛选掌握程度" id="statusFilter">${Object.entries(labels).map(([id,name])=>`<option value="${id}" ${filter===id?'selected':''}>${name}</option>`).join('')}</select><select aria-label="筛选错因" id="whyFilter"><option value="">所有错因</option>${reasonsList(reason)}</select></div>`
 }
 function list(){
  stop();quiz=false;const rows=records();
  box().innerHTML=`<section class="card deck"><div class="row"><div><h2>我的错词　${rows.length} / ${byId.size}</h2><p class="minor">听选段 → 写英文 → 说中文 → 回到整句。连续两轮都对，才记作已掌握。</p></div>
   <div class="flex"><button class="primary" id="testWords" ${rows.length?'':'disabled'}>乱序听写</button><button id="closeWords">回精听</button></div></div>
   <div class="row filtersRow">${options()}<div class="flex"><button class="link" id="exportWords" ${byId.size?'':'disabled'}>导出含录音备份</button><button class="link" id="importWords">导入备份</button><input type="file" accept=".json" hidden id="wordBackup"></div></div>
   ${!rows.length?`<div class="emptyWords"><h3>${byId.size?'本组没有词条':'从没听清的那一小段开始'}</h3><p>${byId.size?'切回「全部」或换个错因。':'听完一句并核对，在英文原句中划选单词或短语。试听没有问题后，点「加入错词集」。'}</p><button id="resumeLesson" class="soft">回精听 →</button></div>`:''}
   ${rows.map((r,k)=>`<article class="wordItem" data-n="${k}"><div class="row"><strong lang="en">${esc(r.word)}</strong><div class="flex"><small>${esc(r.reason)} · ${r.streak>=2?'已掌握':r.last===false?'待重听':r.tries?'已答对一轮':'未复测'}</small>
   <button class="soft" data-do="piece">▶ ${r.demo?'朗读':'原声'}</button><button data-do="line">整句</button></div></div>
   ${r.gloss?'<p>'+esc(r.gloss)+'</p>':''}<p class="minor">${origin(r)}</p>
   <details><summary>原句、中文与编辑</summary><p class="wordLine" lang="en">${esc(r.line)}</p><p>${esc(r.zh)}</p>
   ${trimUI(r)}<div class="flex editWord"><input aria-label="词义或笔记" maxlength="250" value="${esc(r.gloss)}" placeholder="词义或笔记"><select aria-label="错因">${reasonsList(r.reason)}</select>
   <button data-do="edit">保存</button><button class="link" data-do="delete">移除</button></div></details></article>`).join('')}
   <p class="minor">仅保存在本机此浏览器。含录音备份包含关联的整段录音和个人笔记，请私下保管。</p></section>`;
  $('closeWords').onclick=close;
  if($('resumeLesson'))$('resumeLesson').onclick=close;
  $('statusFilter').onchange=e=>{filter=e.target.value;list()};
  $('whyFilter').onchange=e=>{reason=e.target.value;list()};
  $('testWords').onclick=()=>begin(rows.map(r=>r.id));
  $('exportWords').onclick=exportAll;
  $('importWords').onclick=()=>$('wordBackup').click();
  $('wordBackup').onchange=e=>importAll(e.target.files[0]);
  box().querySelectorAll('.wordItem').forEach((el,i)=>{
   const r={...rows[i]};wireTrim(el,r);
   el.onclick=async e=>{
    const b=e.target.closest('[data-do]');if(!b)return;
    const act=b.dataset.do;
    if(act==='piece'||act==='line')return listen(r,act,1,1,b);
    if(act==='edit'){
     r.gloss=el.querySelector('.editWord input').value.trim();r.reason=el.querySelector('.editWord select').value;
     if(await put(r))message('已更新');list()
    }else if(act==='delete'&&confirm('从错词集移除「'+r.word+'」？')){
     stop();
     const removeSource=![...byId.values()].some(z=>z.source===r.source&&z.id!==r.id);
     try{await transact(true,(c,s)=>{c.delete(r.id);if(removeSource)s.delete(r.source)})}catch{if(!scratch.has(r.source)&&!r.demo)return message('移除失败，请稍后再试。')}
     if(removeSource){scratch.delete(r.source);clearURL()}
     byId.delete(r.id);updateCount();list()
    }
   }
  })
 }
 function begin(ids){
  sequence=[...new Set(ids)].filter(id=>byId.has(id));
  for(let i=sequence.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[sequence[i],sequence[j]]=[sequence[j],sequence[i]]}
  missed.clear();tested.clear();cursor=0;submitted=null;quiz=true;showItem()
 }
 function showItem(){
  stop();const r=byId.get(sequence[cursor]);
  if(!r){
   quiz=false;
   box().innerHTML=`<section class="card deck"><h2>本轮已完成</h2><p>拼写和意思都对　${tested.size-missed.size} / ${tested.size}　·　再练 ${missed.size} 项</p>
   <div class="flex"><button class="primary" id="retryWords" ${missed.size?'':'disabled'}>只听写本轮错词</button><button id="allWords">回错词集</button></div></section>`;
   $('retryWords').onclick=()=>begin([...missed]);$('allWords').onclick=list;return
  }
  box().innerHTML=`<section class="card deck drill"><div class="row"><h2>听音写词　${cursor+1} / ${sequence.length}</h2><button id="allWords">回错词集</button></div>
   <p class="minor">${r.demo?'设备朗读':'原录音'} · 先听一遍，写下听见的内容，在心里说出意思。</p>
   <div class="flex playDrill"><button id="hearWord" class="primary">▶ 重听选段</button><button id="slowWord">0.8× 三遍</button><button id="hearLine">整句提示</button></div>
   <form id="spelling"><input lang="en" id="spellWord" autocomplete="off" spellcheck="false" autocapitalize="off" placeholder="听到的单词或短语" aria-label="听写英文"><button class="primary">核对</button><button type="button" id="passWord" class="link">没听出</button></form>
   <div id="wordFeedback" aria-live="polite"></div></section>`;
  $('allWords').onclick=list;
  $('hearWord').onclick=e=>listen(r,'piece',speed,1,e.currentTarget);
  $('slowWord').onclick=e=>listen(r,'piece',.8,3,e.currentTarget);
  $('hearLine').onclick=e=>listen(r,'line',1,1,e.currentTarget);
  function grade(skip){
   if(submitted!==null)return;
   const text=$('spellWord').value.trim();
   if(!text&&!skip)return message('请先作答，或点「没听出」。');
   stop();submitted=!skip&&match(text,r.word);
   $('spelling').querySelectorAll('input,button').forEach(el=>el.disabled=true);
   $('wordFeedback').innerHTML=`<div class="result"><span class="${submitted?'ok':'miss'}">${submitted?'拼写正确':'再听听这段发音'}</span>　<strong lang="en">${esc(r.word)}</strong>
    <p class="wordLine" lang="en">${esc(r.line)}</p><p>${esc(r.gloss||'')}</p><p>${esc(r.zh||'')}</p>
    <small>${origin(r)}</small></div>
    <p>刚才只听声音时，你能马上说出意思吗？</p>
    <div class="flex"><button id="understood" class="primary">能，下一项 →</button><button id="unclear">没反应过来，再练</button></div>`;
   async function next(understood){
    if(submitted===null)return;const right=submitted&&understood;
    const id=r.id;tested.add(id);if(!right)missed.add(id);
    const result={...r,tries:r.tries+1,streak:right?r.streak+1:0,last:right,reviewed:Date.now()};
    if(submitted&&!understood&&result.reason!=='不懂意思')result.reason='听到但反应慢';
    submitted=null;const node=$('wordFeedback');
    await put(result);if(!node.isConnected)return;
    cursor++;showItem()
   }
   $('understood').onclick=()=>next(true);$('unclear').onclick=()=>next(false)
  }
  $('spelling').onsubmit=e=>{e.preventDefault();grade(false)};$('passWord').onclick=()=>grade(true);
  if(matchMedia('(pointer:fine)').matches)$('spellWord').focus({preventScroll:true});listen(r)
 }
 async function exportAll(){
  try{
   const cards=[...byId.values()],sources=Object.create(null);
   for(const r of cards)if(!r.demo&&!own(sources,r.source)){
    sources[r.source]=await readSource(r);if(!sources[r.source])throw Error()
   }
   const a=document.createElement('a');a.download='IELTS-精听错词-'+new Date().toISOString().slice(0,10)+'.json';
   a.href=URL.createObjectURL(new Blob([JSON.stringify({format:'listening-vocab-v1',cards,sources})],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
  }catch{message('备份未完成，请先检查浏览器对本机录音的访问权限。')}
 }
 async function importAll(file){
  if(!file)return;
  try{
   const d=JSON.parse(await file.text());
   if(d.format!=='listening-vocab-v1'||!d.sources||!Array.isArray(d.cards))throw Error();
   const rows=d.cards.filter(r=>!byId.has(r.id));
   for(const r of rows){
    if(![r.id,r.word,r.line,r.zh,r.lesson,r.source,r.gloss].every(x=>typeof x==='string')||
      ![r.p,r.i,r.tries,r.streak].every(x=>Number.isInteger(x)&&x>=0)||
      ![r.a,r.b,r.left,r.right,r.created].every(Number.isFinite)||r.left<0||r.a<r.left||r.b>r.right||r.a>=r.b||
      !reasons.includes(r.reason)||(!r.demo&&(!own(d.sources,r.source)||!/^data:audio\/[\w.+-]+;base64,/i.test(d.sources[r.source]))))throw Error()
   }
   await transact(true,(cards,sources)=>{
    const seen=new Set();
    for(const r of rows){
     cards.put(r);
     if(!r.demo&&!seen.has(r.source)){seen.add(r.source);const c=sources.count(r.source);c.onsuccess=()=>{if(!c.result)sources.put(d.sources[r.source],r.source)}}
    }
   });
   rows.forEach(r=>byId.set(r.id,r));updateCount();filter='all';reason='';list();message('新增 '+rows.length+' 条，重复项保留本机记录。')
  }catch{message('未能导入。请使用精听错词备份，并确认本机有足够空间。')}
 }
 function close(){
  stop();box().hidden=true;box().innerHTML='';$('workspace').hidden=false;tab()?.classList.remove('active');
  $('tabs').querySelectorAll('[data-was-active]').forEach(b=>{b.classList.add('active');delete b.dataset.wasActive});
  $('intro').hidden=false;quiz=false
 }
 async function open(){
  stop();await ready;
  if(!box().hidden)return list();
  $('intro').hidden=true;$('workspace').hidden=true;box().hidden=false;
  $('tabs').querySelectorAll('button.active').forEach(b=>{b.dataset.wasActive='1';b.classList.remove('active')});tab().classList.add('active');
  filter='all';reason='';list()
 }
 async function clear(){
  close();clearURL();byId.clear();scratch.clear();updateCount();
  await transact(true,(c,s)=>{c.clear();s.clear()})
 }
 return {open,close,bind,result,halt,clear,visible:()=>!box().hidden,count:()=>byId.size};
}
