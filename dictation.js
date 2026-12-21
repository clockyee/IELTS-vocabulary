'use strict';

const $ = id => document.getElementById(id);
const esc = text => String(text).replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const icons = {
  play: '<path fill="currentColor" stroke="none" d="M6 4.8a1 1 0 0 1 1.5-.86l12 7.2a1 1 0 0 1 0 1.72l-12 7.2A1 1 0 0 1 6 19.2Z"/>',
  pause: '<path stroke-width="3.7" d="M8 5v14M16 5v14"/>',
  repeat: '<path d="M3 4v6h6M3 10a9 9 0 1 1 2.5 8.5"/>',
  grade: '<rect x="5" y="4" width="14" height="17" rx="2"/><rect fill="white" x="9" y="2" width="6" height="4" rx="1"/><path d="m8.5 13 2.5 2.5 4.5-5"/>',
  book: '<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  down: '<path d="m6 9 6 6 6-6"/>', left: '<path d="m15 6-6 6 6 6"/>',
  right: '<path d="m9 6 6 6-6 6"/>', check: '<path d="m4 12 5 5L20 6"/>',
  cross: '<path d="M6 6 18 18M6 18 18 6"/>',
  sound: '<path d="M3 9h4l5-4v14l-5-4H3Zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>'
};
function icon(name) {
  return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[name]+'</svg>';
}
document.querySelectorAll('[data-icon]').forEach(el => el.outerHTML = icon(el.dataset.icon));

let catalog, lesson, key, historyView='map';
const groupSize = 20;
const audio = $('audio');
const stats = new Map();
const clips = new Map();
const drafts = new Map();
const byWord = new Map();
const attempts = new Map();
let bank, recording, groups, current, currentKey;
const mastered=new Set();
const groupOf=new Map();
const clock=Practice.clock();
let filter='pending',undo=null,undoTimer;
const learnable=ids=>ids.filter(id=>!mastered.has(id));
const looping=()=>mode==='learn' || mode==='focus';
// A focus run belongs to one graded test. A previously familiar word that was
// missed today still belongs to this run, without modifying the familiar list.
function focusSource(){
  const test=read('draft.test.'+groupIndex);
  if(test?.phase!=='done')return null;
  const ids=test.results.filter(r=>!r.ok && groupOf.get(r.id)===groupIndex).map(r=>r.id);
  return ids.length?{id:test.id,ids}:null;
}
function batch(){
  if(mode==='focus')return focusSource().ids;
  return mode==='learn'?learnable(groups[groupIndex]):groups[groupIndex].slice();
}
function track(limit=60000) {
  if (current && !document.hidden && !['done','finished'].includes(current.phase)) {
    clock.start(current,performance.now(),limit);
  }
}
function freeze(){clock.pause(performance.now());}

let mode = 'test';
let groupIndex = 0;
let running = false;
let timer, animation, generation = 0, turn = 0;
let activeSpeaker = null;
let lastEdit = -Infinity;
let storageWarning = false;

function notice(message) {
  $('notice').textContent = message;
  $('notice').hidden = !message;
}
function warnStorage() {
  storageWarning = true;
  notice('浏览器无法保存进度。当前页面仍可继续练习。');
}
function read(name) { return Progress.get(key+name); }
function write(name,value) { return Progress.put(key+name,value); }
function saveDraft() {
  if (!current) return;
  clock.flush(performance.now());
  if(mode==='focus')current.testId=focusSource().id;
  current.updatedAt=Date.now();
  drafts.set(currentKey, current);
  write(currentKey, current);
}
function saveSettings() {
  write('settings', {mode, groupIndex,updatedAt:Date.now(), speed: $('speed').value, gap: $('gap').value});
}
function statsFor(id) {
  return stats.get(id) || Practice.blank();
}
function pendingIds() {
  return mistakeIds().filter(id=>statsFor(id).due<=Date.now());
}
function updateBadge() { $('badge').textContent=pendingIds().length || ''; }
function updateStats() {
  stats.clear();
  const history=[...attempts.values()].sort((a,b)=>a.time-b.time);
  for (const attempt of history) {
    for (const r of attempt.rows) {
      const s=statsFor(r.id);
      Practice.apply(s,r,attempt);
      stats.set(r.id,s);
    }
  }
  updateBadge();
}
function readHistory() {
  attempts.clear();
  for(const a of Progress.grades(lesson.code))attempts.set(a.id,a);
  updateStats();
}
function rank(id) {
  const s = statsFor(id);
  const word = byWord.get(id).word;
  const spelling = word.length + 2*(word.split(' ').length-1) + (/(.)\1|tion|ough|ei|ie|[-']/.test(word) ? 3 : 0);
  const seen = s.right+s.wrong;
  const errorRate = seen ? s.wrong/seen : 0;
  const priority = s.wrong && (s.due<=Date.now() || s.streak<2) ? 2 : seen ? 0 : 1;
  return priority*1000 + 100*errorRate + 12*Math.log2(s.wrong+1) + spelling;
}
function hardest(ids) { return [...ids].sort((a,b) => rank(b)-rank(a)); }
function mistakeIds() {
  return hardest([...stats.keys()].filter(id => byWord.has(id) && statsFor(id).wrong));
}
function newRound(ids, phase='ready', learned=0, run=null) {
  const round={
    id: Array.from(crypto.getRandomValues(new Uint32Array(3)), n=>n.toString(36)).join('-'),
    ids,phase:ids.length?phase:'finished',learned,index:0,answers:{},heard:[],results:null,clipped:false,activeMs:0
  };
  round.run=run||round.id;
  return round;
}
function visibleIds() {
  return looping() ? current.ids.slice(0,current.learned+1) : current.ids;
}
function draftKey() {
  return mode==='review' ? 'draft.review' : 'draft.'+mode+'.'+groupIndex;
}
function nextIntro(seen,run) {
  const first=hardest(mode==='focus'?seen:learnable(seen));
  const left=hardest(batch().filter(id=>!first.includes(id)));
  return newRound([...first,...left],left.length?'intro':'finished',first.length,run);
}
function adjustDraft(saved) {
  if (saved.phase==='done') return saved;
  if (mode==='review' || mode==='focus') return saved;
  if (mode==='test') {
    // Legacy drafts could omit familiar words. Keep entered answers and the
    // playback cursor; never inflate scores for words that weren't heard.
    if (saved.continuation) return saved;
    const full=batch();
    if (saved.phase==='finished') return newRound(full);
    if (full.length===saved.ids.length) return saved;
    const missing=full.filter(id=>!saved.ids.includes(id));
    if (!saved.heard.length) return {...saved,ids:full,index:0};
    return {...saved,ids:[...saved.ids,...missing],
      index:saved.phase==='ended'?saved.ids.length:saved.index,
      phase:saved.phase==='ended'?'paused':saved.phase};
  }
  const ids=learnable(saved.ids);
  const focus=saved.ids[saved.index];
  const seen=learnable(saved.ids.slice(0,saved.learned));
  // A temporary drill may change difficulty ranks but must not move the open word.
  if (saved.phase==='intro' && ids.length===saved.ids.length && ids.length===batch().length) return saved;
  if (['intro','finished'].includes(saved.phase)) {
    const intro=nextIntro(seen,saved.run);
    if (saved.ids[saved.learned]===intro.ids[intro.learned]) intro.activeMs=saved.activeMs||0;
    return intro;
  }
  const resume={...saved,ids,heard:learnable(saved.heard)};
  const prefix=learnable(saved.ids.slice(0,saved.learned+1));
  if (!prefix.length) return nextIntro([],saved.run);
  resume.learned=prefix.length-1;
  resume.ids=[...prefix,...batch().filter(id=>!prefix.includes(id))];
  const length=prefix.length;
  const before=learnable(saved.ids.slice(0,saved.index)).length;
  resume.index=Math.min(length-1,ids.includes(focus)?ids.indexOf(focus):before);
  if (resume.phase==='paused' && !ids.includes(focus) && before>=length) {
    resume.phase=resume.heard.length?'ended':'ready';
  }
  return resume;
}
function focusDraft(source){
  const saved=read('draft.focus.'+groupIndex);
  if(!saved || saved.testId!==source.id || saved.ids.length!==source.ids.length ||
     !saved.ids.every(id=>source.ids.includes(id)))return null;
  return saved;
}
function focusComplete(round){
  return round?.phase==='done' && !round.clipped && round.learned+1===round.ids.length;
}
function loadRound(fromTest=false) {
  currentKey=draftKey();
  let saved=mode==='focus'?focusDraft(focusSource()):drafts.get(currentKey)||read(currentKey);
  if(fromTest && focusComplete(saved))saved=null;
  if (saved?.ids?.every(id=>byWord.has(id))) {
    const scored=attempts.get(saved.id);
    if(scored) {
      saved.phase='done';
      saved.results=scored.rows;
    }
    current=adjustDraft(saved);
  } else {
    current=looping()?nextIntro([]):newRound(batch());
  }
  saveDraft();
}
function choose(nextMode, nextGroup=groupIndex,fromTest=false) {
  freeze();
  stopAudio();
  saveDraft();
  if(nextMode==='history' && mode!=='history')historyView='map';
  if(mode==='writing' && nextMode!=='writing')Writing.clearLink();
  groupIndex = nextGroup;
  mode = nextMode==='focus' && !focusSource()?'test':nextMode;
  current = null;
  if (!['errors','history','writing'].includes(mode)) loadRound(fromTest);
  if(current?.phase==='intro') track();
  saveSettings();
  render();
  window.scrollTo(0,0);
}
function normalize(value) {
  return value.normalize('NFKC').toLowerCase().trim().replace(/[’‘]/g,"'").replace(/[‐‑–—]/g,'-').replace(/\s+/g,' ');
}
function matches(w, value) {
  return [w.word,...w.variants].some(v => normalize(value)===normalize(v));
}
function score() {
  if (!current || current.phase==='done' || current.phase==='intro' || !current.heard.length) return;
  freeze();
  stopAudio();
  const rows = visibleIds().filter(id => current.heard.includes(id)).map(id=>{
    const answer=(current.answers[id] || '').trim();
    return {id,answer,ok:matches(byWord.get(id),answer)};
  });
  if (!rows.length) return;
  // Each round has one immutable result. Refreshing or re-entering cannot count it twice.
  const resultKey = 'result.'+current.id;
  const result = read(resultKey) || {
    id:current.id,time:Date.now(),mode,rows,run:current.run||current.id,
    speed:Number($('speed').value),gap:Number($('gap').value),activeMs:Math.round(current.activeMs||0)
  };
  write(resultKey,result);
  attempts.set(result.id,result);
  current.results = result.rows;
  current.clipped = rows.length < visibleIds().length;
  current.phase='done';
  updateStats();
  saveDraft();
  render();
  window.scrollTo(0,0);
}

// One network request, with independent, frame-aligned MP3s for exact endings at any speed.
function clipFor(id) {
  const word=byWord.get(id);
  const s=statsFor(id);
  const justGraded=current?.phase==='done' && current.results.some(r=>r.id===id);
  const take=s.right+s.wrong-(justGraded?1:0);
  return word.clips[Math.max(0,take)%word.clips.length];
}
function sourceFor(clip) {
  if (!clips.has(clip.offset)) {
    const part=recording.slice(clip.offset,clip.offset+clip.size,'audio/mpeg');
    clips.set(clip.offset,URL.createObjectURL(part));
  }
  return clips.get(clip.offset);
}
function stopAudio() {
  generation++;
  clearTimeout(timer);
  cancelAnimationFrame(animation);
  audio.onplaying=audio.onended=audio.onerror=null;
  audio.pause();
  running=false;
  activeSpeaker?.classList.remove('sounding');
  activeSpeaker=null;
}
function sound(id, onStart, onEnd, speaker) {
  stopAudio();
  const ticket=generation;
  const clip=clipFor(id);
  activeSpeaker=speaker;
  const fail=()=>{
    if (ticket!==generation) return;
    freeze();
    stopAudio();
    notice('未能播放录音，请点播放按钮重试。');
    if (current) controls();
  };
  audio.onplaying=()=>{
    if(ticket!==generation) return;
    if(!storageWarning) notice('');
    audio.onplaying=null;
    speaker?.classList.add('sounding');
    onStart?.();
  };
  audio.onended=()=>{
    if(ticket!==generation) return;
    speaker?.classList.remove('sounding');
    activeSpeaker=null;
    onEnd?.();
  };
  audio.onerror=fail;
  audio.src=sourceFor(clip);
  audio.playbackRate=Number($('speed').value);
  audio.preservesPitch=true;
  audio.play().catch(fail);
}
function draw(progress=0) {
  if (!current || current.phase==='finished' || $('timeline').hidden || $('transport').hidden) return;
  const canvas=$('wave');
  if (!canvas.clientWidth) return;
  const clip=clipFor(visibleIds()[current.index]);
  const w=canvas.clientWidth, h=canvas.clientHeight;
  const dpr=Math.min(devicePixelRatio,3);
  if(canvas.width!==Math.round(w*dpr) || canvas.height!==Math.round(h*dpr)) {
    canvas.width=Math.round(w*dpr);
    canvas.height=Math.round(h*dpr);
  }
  const pen=canvas.getContext('2d');
  pen.setTransform(dpr,0,0,dpr,0,0);
  pen.clearRect(0,0,w,h);
  pen.lineCap='round';
  const count=Math.max(1,Math.floor(w/4.5));
  pen.lineWidth=2.5;
  for(let i=0;i<count;i++){
    const x=(i+.5)*w/count;
    const level=clip.peaks[Math.floor(i*clip.peaks.length/count)];
    const extent=Math.max(1,Math.sqrt(level/100)*(h/2-2));
    pen.strokeStyle=i/count<progress?'#2757cc':'#b4c4e1';
    pen.beginPath();
    pen.moveTo(x,h/2-extent);
    pen.lineTo(x,h/2+extent);
    pen.stroke();
  }
}
function trackAudio() {
  draw(audio.duration ? audio.currentTime/audio.duration : 0);
  if (running && !audio.ended) animation=requestAnimationFrame(trackAudio);
}
function focusRow() {
  const box=$('answer-'+current.index);
  if (!box) return;
  box.focus({preventScroll:true});
  revealActiveInput();
}
function revealActiveInput() {
  const box=document.activeElement;
  if (box?.tagName!=='INPUT' || !current) return;
  const rect=box.getBoundingClientRect();
  const top=$('transport').getBoundingClientRect().bottom+12;
  const view=window.visualViewport;
  const bottom=view ? view.height+view.offsetTop : innerHeight;
  if (rect.top<top || rect.bottom>bottom-24) {
    window.scrollBy(0,rect.top-top-Math.max(0,(bottom-top-rect.height)*.33));
  }
}
function pause() {
  freeze();
  stopAudio();
  if(!current || current.phase==='finished') return;
  controls();
  saveDraft();
}
function playAt(index) {
  const ids=visibleIds();
  if (index<0 || index>=ids.length) return;
  track();
  current.index=index;
  current.phase='paused';
  const id=ids[index];
  focusRow();
  sound(id,()=>{
    if (!current.heard.includes(id)) current.heard.push(id);
    saveDraft();
    trackAudio();
  },()=>{
    cancelAnimationFrame(animation);
    draw(1);
    turn=performance.now();
    waitForAnswer();
  });
  running=true;
  controls();
  saveDraft();
}
function waitForAnswer() {
  clearTimeout(timer);
  if(!running) return;
  const wait=Number($('gap').value)*1000;
  const remaining=wait-(performance.now()-turn);
  if(remaining>0) {
    $('position').textContent=String(current.index+1).padStart(2,'0')+' · '+Math.ceil(remaining/1000)+'s';
    timer=setTimeout(waitForAnswer,Math.min(remaining,200));
    return;
  }
  advance();
}
function advance() {
  if (current.index+1 < visibleIds().length) {
    playAt(current.index+1);
    return;
  }
  if(looping() && lastEdit!==-Infinity && performance.now()-lastEdit<900) {
    timer=setTimeout(advance,950);
    return;
  }
  stopAudio();
  current.phase='ended';
  freeze();
  saveDraft();
  controls();
  if (looping()) score();
}
function controls() {
  const {phase,index}=current;
  const total=visibleIds().length;
  const intro=phase==='intro';
  const ended=phase==='ended';
  const done=phase==='done';
  $('transport').hidden=done;
  $('progress').hidden=done || intro;
  $('manage').hidden=mode==='review' || mode==='focus' || !(intro || done || (phase==='ready' && mode==='test'));
  $('grade').hidden=intro;
  $('play').disabled=false;
  $('play').innerHTML=running ? icon('pause')+'暂停' : icon('play')+
    (ended?'重新播放':phase==='ready'?'开始听写':'继续听写');
  $('grade').disabled=running || !current.heard.length || done;
  $('repeat').disabled=phase==='ready';
  $('grade').title=running?'暂停后可以批改已播放的题目':'批改已播放的题目';
  $('position').textContent=ended?'已播完':String(index+1).padStart(2,'0')+' / '+total;
  $('progress').firstElementChild.style.width=(ended?100:100*(index+(running?1:0))/total)+'%';
  $('rows').querySelectorAll('tr').forEach((row,i)=>row.classList.toggle('active',!done && !ended && i===index));
  if(!done && !intro)draw(ended?1:0);
}
function speakerButton(id) {
  return '<button class="speaker" data-say="'+id+'" aria-label="重听 '+esc(byWord.get(id).word)+'">'+icon('sound')+'</button>';
}
function renderPaper() {
  const done=current.phase==='done';
  const learn=looping();
  const hiddenHeader=done?'':'<span class="lock">'+icon('lock')+'</span>';
  $('paper').className=done?'completed':learn?'cued':'blind';
  $('columns').innerHTML='<th scope="col">序号</th><th scope="col">听写内容</th><th scope="col">原词'+hiddenHeader+'</th><th scope="col">'+(learn?'中文及词性':'中文释义')+(learn?'':hiddenHeader)+'</th>';
  const results=new Map(current.results?.map(r=>[r.id,r]));
  $('rows').innerHTML=visibleIds().map((id,i)=>{
    let answer, original='<span class="masked">—</span>', meaning=original;
    if (!done) {
      answer='<input type="text" lang="en" id="answer-'+i+'" data-item="'+id+'" aria-label="第 '+(i+1)+' 题听写" value="'+esc(current.answers[id]||'')+'" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" maxlength="120" enterkeyhint="next">';
    } else {
      const r=results.get(id);
      if (!r) return '<tr><td>'+(i+1)+'</td><td class="masked">未播放</td><td></td><td></td></tr>';
      const s=statsFor(id);
      answer='<div class="answer '+(r.ok?'good':'bad')+'">'+icon(r.ok?'check':'cross')+'<span><span class="sr">'+(r.ok?'正确':'错误')+'</span>'+esc(r.answer||'未填写')+'</span></div><small>对 '+s.right+' · 错 '+s.wrong+'</small>';
      original='<div class="reference"><span lang="en">'+esc(byWord.get(id).word)+'</span>'+speakerButton(id)+'</div>';
    }
    if (done || learn) {
      const w=byWord.get(id);
      meaning='<em>'+esc(w.pos)+'</em>'+esc(w.zh);
      if(done && mode!=='focus') meaning+=knownButton(id);
      if (done && w.note) meaning+='<small>'+esc(w.note)+'</small>';
    }
    return '<tr><td>'+(i+1)+'</td><td>'+answer+'</td><td>'+original+'</td><td>'+meaning+'</td></tr>';
  }).join('');
}
function renderIntro(){
  const w=byWord.get(current.ids[current.learned]);
  $('learn-label').textContent='新词 '+(current.learned+1)+' / '+current.ids.length;
  $('new-word').textContent=w.word;
  $('new-pos').textContent=w.pos;
  $('new-zh').textContent=w.zh;
  $('new-note').textContent=w.note;
  $('new-note').hidden=!w.note;
  $('learn-explain').textContent=current.learned?'从第 1 个词听写到第 '+(current.learned+1)+' 个词':'听录音，拼出刚学的词';
  $('numbers').innerHTML=visibleIds().map((_,i)=>'<span>'+(i+1)+'</span>').join('');
}
function renderResults(){
  const results=current.results;
  const right=results.filter(r=>r.ok).length;
  const misses=results.length-right;
  const remaining=visibleIds().length-results.length;
  const summary=(misses?'已收录 '+misses+' 个错词':'全部正确')+(remaining?' · '+remaining+' 题未播放，未计分':'');
  $('result-text').innerHTML='<strong>答对 '+right+' / '+results.length+'</strong><small>'+summary+'</small>';
  const last=!batch().some(id=>!visibleIds().includes(id));
  const focused=mode==='focus';
  $('focus-misses').hidden=mode!=='test' || !misses;
  if(mode==='test' && misses){
    const prior=focusDraft(focusSource());
    const label=focusComplete(prior)?'再练错词循环':prior?'继续错词循环':'错词循环记忆';
    $('focus-misses').textContent=label+' · '+misses+' 词';
  }
  $('rw-from-errors').hidden=mode==='review' || focused;
  $('retry').hidden=!misses || mode==='review' || focused;
  $('again').textContent=focused?'再练这组错词':'重练本组';
  let label=groupIndex+1<groups.length?'下一组':'再练本组';
  $('again').hidden=mode==='review' || (mode==='learn' && !last) || (!current.clipped && groupIndex+1===groups.length);
  if(focused){
    $('again').hidden=!focusComplete(current);
    label=current.clipped?'重听本轮':last?'完成，返回批改':'学习下一个';
  } else if(mode==='review' && !current.clipped) label=misses?'再练错词':'返回错题本';
  else if(current.clipped) label=mode==='learn'?'重听本轮':'继续未播题';
  else if(mode==='learn' && !last) label='学习下一个';
  $('continue').textContent=label;
}
function render(){
  const isErrors=mode==='errors';
  const isReview=mode==='review';
  const focused=mode==='focus';
  const active=isReview?'errors':focused?'learn':mode;
  document.querySelectorAll('nav button').forEach(btn=>{
    if (btn.dataset.mode===active) btn.setAttribute('aria-current','page');
    else btn.removeAttribute('aria-current');
  });
  $('writing').hidden=mode!=='writing';
  $('work').hidden=isErrors || mode==='history' || mode==='writing';
  $('history').hidden=mode!=='history';
  $('mistakes').hidden=true;
  $('scope').hidden=mode==='history' && historyView!=='times';
  if(mode==='writing'){
    document.body.dataset.phase='writing';
    Writing.render();
    return;
  }
  if(mode==='history'){
    document.body.dataset.phase='history';
    renderOverview();
    return;
  }
  $('mistakes').hidden=!isErrors;
  document.body.dataset.phase=isErrors?'errors':current.phase;
  if(isErrors){renderErrors();return;}
  const intro=current.phase==='intro',done=current.phase==='done';
  $('groups').hidden=isReview || focused;
  $('to-test').hidden=!focused;
  $('known-new').hidden=focused;
  $('to-errors').hidden=!isReview;
  $('prev').disabled=groupIndex===0;
  $('next').disabled=groupIndex===groups.length-1;
  $('group').value=String(groupIndex);
  const units=new Set(current.ids.map(id=>byWord.get(id).unit));
  if(!units.size)groups[groupIndex].forEach(id=>units.add(byWord.get(id).unit));
  $('title').textContent=focused?'第 '+(groupIndex+1)+' 组 · 错词循环':isReview?'错题重听':units.size>1?'单词与短语综合练习':bank.units[[...units][0]];
  const finished=current.phase==='finished';
  $('finished').hidden=!finished;
  $('exercise').hidden=finished;
  $('manage').hidden=!finished || isReview || focused;
  $('intro').hidden=!intro;
  renderPace();
  if (finished) {
    $('finish-title').textContent=isReview?'没有待重听的词':batch().length?'本组已完成':'本组已全部标为掌握';
    $('finish-note').textContent=isReview?'可以回到错题本查看计划。':'可以在「筛选熟词」中恢复单词。';
    $('redo').hidden=isReview || !batch().length;
    $('finish-next').hidden=!isReview && groupIndex+1===groups.length;
    $('finish-next').textContent=isReview?'返回错题本':'下一组';
    $('foot').textContent='';
    return;
  }
  $('learned').hidden=!intro;
  $('results').hidden=!done;
  $('paper').hidden=intro;
  $('group').title='共 '+groups.length+' 组，本组 '+groups[groupIndex].length+' 题';
  if (intro) {
    renderIntro();
    $('rows').replaceChildren();
  } else {
    $('new-word').textContent='';
    $('new-zh').textContent='';
    $('new-pos').textContent='';
    $('new-note').textContent='';
    renderPaper();
    if(done) renderResults();
  }
  controls();
  let note='播放后自动切到下一题，按回车可提前切换。暂停后可批改已播放的题目。';
  if (mode==='focus') note='仅练本次听错的 '+current.ids.length+' 个词。整组成绩、熟词标记和原循环进度保留。';
  else if (intro) note='难词优先。每学一个新词，从本组第一个词开始回顾。';
  else if(done) note='点击原词旁的喇叭可重听。对错次数按每次批改累计。';
  else if(mode==='learn') note='听写时保留中文和词性。最后一题填写时间结束后自动批改，按回车可提前交卷。';
  $('foot').innerHTML='<span>'+note+'</span><span>进度保存在当前浏览器</span>';
}

function setRound(nextMode,round) {
  freeze();
  stopAudio();
  saveDraft();
  mode=nextMode;
  current=round;
  if(current.phase==='intro')track();
  currentKey=draftKey();
  saveDraft();
  saveSettings();
  render();
  window.scrollTo(0,0);
}
function startReview(ids) {
  const available=ids;
  if (!available.length) return choose('errors');
  setRound('review',newRound(available.slice(0,groupSize)));
  playAt(0);
}
function restartGroup() {
  setRound(mode,looping()?nextIntro([]):newRound(batch()));
}
function retryMisses() {
  startReview(hardest(current.results.filter(r=>!r.ok).map(r=>r.id)));
}
function continueRound() {
  if (current.phase!=='done') return;
  if(mode==='focus'){
    if(current.clipped){
      setRound(mode,newRound(current.ids.slice(),'ready',current.learned,current.run));
      playAt(0);
    } else if(focusComplete(current))choose('test');
    else setRound(mode,nextIntro(visibleIds(),current.run));
    return;
  }
  if (current.clipped) {
    if(mode==='learn') {
      const heard=learnable(visibleIds());
      if (!heard.length) return setRound(mode,nextIntro([],current.run||current.id));
      setRound('learn',newRound([...heard,...batch().filter(id=>!heard.includes(id))],
        'ready',heard.length-1,current.run||current.id));
    } else {
      const rest=current.ids.filter(id=>!current.heard.includes(id));
      if(!rest.length && mode==='review')return choose('errors');
      setRound(mode,{...newRound(rest),continuation:true});
    }
    if(current.ids.length)playAt(0);
  } else if(mode==='review') {
    retryMisses();
  } else if(mode==='learn' && batch().some(id=>!visibleIds().includes(id))) {
    setRound(mode,nextIntro(visibleIds(),current.run||current.id));
  } else if(groupIndex+1<groups.length) {
    choose(mode,groupIndex+1);
  } else restartGroup();
}
function bind() {
  document.querySelectorAll('nav button').forEach(btn=>btn.addEventListener('click',()=>{
    if (btn.dataset.mode!==mode) choose(btn.dataset.mode);
  }));
  $('chapter').onchange=()=>{
    const next=catalog.find(l=>l.chapter===Number($('chapter').value));
    switchLesson(next.code,mode==='review'?'errors':mode==='focus'?'test':mode);
  };
  $('section').onchange=()=>switchLesson($('section').value,mode==='review'?'errors':mode==='focus'?'test':mode);
  bindOverview();
  Writing.bind();
  $('group').onchange=()=>choose(mode,Number($('group').value));
  $('prev').onclick=()=>choose(mode,groupIndex-1);
  $('next').onclick=()=>choose(mode,groupIndex+1);
  $('speed').onchange=()=>{
    audio.playbackRate=Number($('speed').value);
    saveSettings();
  };
  $('gap').onchange=()=>{
    saveSettings();
    if(running && audio.ended) waitForAnswer();
  };
  $('listen').onclick=()=>{track();sound(current.ids[current.learned],null,null,$('listen'));};
  $('memorised').onclick=()=>{
    if (current.phase!=='intro') return;
    current.phase='ready';
    render();
    playAt(0);
  };
  $('play').onclick=()=>{
    if (running) pause();
    else playAt(current.phase==='ended'?0:current.index);
  };
  $('repeat').onclick=()=>{
    if (running) playAt(current.index);
    else sound(visibleIds()[current.index],null,null,$('repeat'));
  };
  $('grade').onclick=()=>{if(!running)score();};
  $('focus-misses').onclick=()=>{
    if(mode==='test' && current.phase==='done' && current.results.some(r=>!r.ok))choose('focus',groupIndex,true);
  };
  $('to-test').onclick=()=>choose('test');
  $('retry').onclick=retryMisses;
  $('again').onclick=restartGroup;
  $('continue').onclick=continueRound;
  $('to-errors').onclick=()=>choose('errors');
  bindPractice();
  $('rows').addEventListener('input',event=>{
    if(!event.target.matches('input')) return;
    if(running || current.phase==='ended')track();
    lastEdit=performance.now();
    current.answers[event.target.dataset.item]=event.target.value;
    saveDraft();
  });
  $('rows').addEventListener('keydown',event=>{
    if(event.key!=='Enter' || event.isComposing || !event.target.matches('input')) return;
    event.preventDefault();
    if(event.repeat) return;
    const i=Number(event.target.id.split('-')[1]);
    if (running && i===current.index) {
      if(!current.heard.includes(visibleIds()[i])) return;
      lastEdit=-Infinity;
      if(i+1===visibleIds().length) advance();
      else playAt(i+1);
    } else if(i+1<visibleIds().length) {
      $('answer-'+(i+1)).focus({preventScroll:true});
      revealActiveInput();
    } else if(!running && looping() && current.heard.length===visibleIds().length) score();
  });
  window.addEventListener('resize',()=>{if(!running)draw();});
  window.visualViewport?.addEventListener('resize',()=>requestAnimationFrame(revealActiveInput));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  window.addEventListener('pagehide',pause);
}
function readKnown() {
  mastered.clear();
  const list=read('mastered');
  if(Array.isArray(list))list.forEach(id=>{if(byWord.has(id))mastered.add(id);});
}
function knownButton(id) {
  const on=mastered.has(id);
  return '<button class="archive" data-archive="'+id+'" aria-pressed="'+on+'" aria-label="'+
    (on?'恢复 ':'标为已掌握 ')+esc(byWord.get(id).word)+'">'+(on?'恢复':'已掌握')+'</button>';
}
function saveKnown(next,allowUndo=true) {
  const before=[...mastered];
  const prior=current;
  const added=next.filter(id=>!mastered.has(id)).length;
  const removed=before.filter(id=>!next.includes(id)).length;
  if(!added && !removed)return;
  clearTimeout(undoTimer);
  $('undo-bar').hidden=!allowUndo;
  if(allowUndo) {
    undo={before,prior};
    $('undo-message').textContent=[added?'循环跳过 '+added+' 词':'',removed?'已恢复 '+removed+' 词':''].filter(Boolean).join('，');
    undoTimer=setTimeout(()=>{$('undo-bar').hidden=true;undo=null;},6500);
  }
  stopAudio();
  freeze();
  mastered.clear();
  next.forEach(id=>mastered.add(id));
  write('mastered',next);
  write('masteredAt',Date.now());
  updateBadge();
  if(mode==='learn' && current && current.phase!=='done') {
    current=adjustDraft(current);
    saveDraft();
    if(current.phase==='intro')track();
  }
  render();
  if(allowUndo)undo.after=current;
}
function toggleWord(id) {
  saveKnown(mastered.has(id)?[...mastered].filter(item=>item!==id):[...mastered,id]);
}
const sums=n=>n*(n+1)/2;
function wordSelection() {
  const list=groups[groupIndex];
  $('list-title').textContent='第 '+(groupIndex+1)+' 组 · 循环记忆筛选熟词';
  $('choices').innerHTML=list.map(id=>{
    const w=byWord.get(id),s=statsFor(id);
    return '<label><input type="checkbox" value="'+id+'" '+(mastered.has(id)?'checked':'')+'>'+
      '<span>'+esc(w.word)+'<small>'+esc(w.zh)+'</small></span><small>'+
      (s.right+s.wrong?'对 '+s.right+' · 错 '+s.wrong:'未练')+'</small></label>';
  }).join('');
  updateSavings();
  freeze();
  $('word-list').returnValue='cancel';
  $('word-list').showModal();
  $('choices').scrollTop=0;
}
function updateSavings() {
  const count=groups[groupIndex].length;
  const remains=count-$('choices').querySelectorAll(':checked').length;
  $('savings').textContent='保留 '+remains+' 词 · 循环少拼 '+(sums(count)-sums(remains))+' 次';
}
function duration(ms) {
  let n=Math.round(ms/1000);
  return (n>=3600?Math.floor(n/3600)+' 小时 ':'')+(n>=60?Math.floor(n%3600/60)+' 分 ':'')+(n%60)+' 秒';
}
function at(ms,seconds=false) {
  const d=new Date(ms);
  const pad=n=>String(n).padStart(2,'0');
  return (d.getMonth()+1)+' 月 '+d.getDate()+' 日 '+pad(d.getHours())+':'+pad(d.getMinutes())+(seconds?':'+pad(d.getSeconds()):'');
}
function remainingTime(ms) {
  const diff=ms-Date.now();
  if(diff<=0)return '已到期';
  if(diff<=3600000)return Math.ceil(diff/60000)+' 分钟后';
  return at(ms);
}
function renderPace() {
  if (!current) return;
  const count=mastered.size && mode==='learn'?groups[groupIndex].length-batch().length:0;
  const elapsed=clock.value(current,performance.now());
  const ids=batch();
  const countLabel=count?'已跳过 '+count+' 词':'';
  const msg=current.phase==='finished'?'':elapsed>=1000?'本轮 '+duration(elapsed):
    looping()?'本组 '+ids.length+' 词 · 循环 '+sums(ids.length)+' 次':visibleIds().length+' 题';
  $('time-label').textContent=[msg,countLabel].filter(Boolean).join(' · ');
}
function filteredErrors() {
  if(filter==='known')return [...mastered];
  if(filter==='pending')return pendingIds();
  return mistakeIds().sort((a,b)=>statsFor(a).due-statsFor(b).due);
}
function renderErrors() {
  const ids=filteredErrors(),all=mistakeIds(),due=pendingIds();
  const known=filter==='known';
  const pending=filter==='pending';
  $('pending').textContent='到期 '+due.length;
  $('all').textContent='全部错词 '+all.length;
  $('known').textContent='已掌握 '+mastered.size;
  for(const id of ['pending','all','known'])$(id).setAttribute('aria-pressed',String(filter===id));
  const saved=drafts.get('draft.review') || read('draft.review');
  const resume=saved?.phase==='paused' && saved.ids.length>0 && saved.ids.every(id=>ids.includes(id));
  $('review').hidden=known;
  $('review').disabled=!ids.length;
  $('review').innerHTML=icon('play')+(resume?'继续重听':pending?'复习到期词':'重练错词');
  $('review').dataset.resume=resume?'yes':'no';
  $('error-table').hidden=!ids.length;
  $('empty').hidden=!!ids.length;
  $('empty').textContent=known?'标为已掌握的词可以在这里恢复。':all.length?'暂时没有到期的词。':'批改后，错词会自动记在这里。';
  const next=all.map(id=>statsFor(id).due).filter(t=>t>Date.now()).sort((a,b)=>a-b)[0];
  $('schedule-note').textContent=known?'熟词只在循环记忆中跳过。听写测试、错题复习和双向读写仍包含这些词。':
    [pending?'复习时不显示答案，最多 20 词。':'到期后无提示听写正确，才会延长间隔。',next?'下次到期 '+at(next):''].filter(Boolean).join(' ');
  $('error-table').className=known?'restoring':pending?'due':'listed';
  $('error-head').innerHTML=(known?['词汇','对 / 错','操作']:pending?['待复习','对 / 错','到期时间']:['原词和释义','上次错答','对 / 错','下次复习']).map(t=>'<th>'+t+'</th>').join('');
  $('error-rows').innerHTML=ids.map((id,i)=>{
    const w=byWord.get(id),s=statsFor(id);
    const name='<strong lang="en">'+esc(w.word)+'</strong><small>'+esc(w.pos)+' '+esc(w.zh)+'</small>';
    const counts='<td>'+s.right+' / '+s.wrong+'</td>';
    if(known)return '<tr><td>'+name+'</td>'+counts+'<td>'+knownButton(id)+'</td></tr>';
    if(pending)return '<tr><td>第 '+(groupOf.get(id)+1)+' 组 · 词 '+(groups[groupOf.get(id)].indexOf(id)+1)+'</td>'+
      counts+'<td>'+at(s.due)+'</td></tr>';
    return '<tr><td><div class="reference"><span>'+name+'</span>'+speakerButton(id)+'</div></td><td>'+
      esc(s.lastWrong||'未填写')+'</td>'+counts+'<td>'+remainingTime(s.due)+knownButton(id)+'</td></tr>';
  }).join('');
}
function renderHistory() {
  const runs=Practice.sessions(attempts.values(),groupOf);
  const model=Practice.model(byWord,Number($('speed').value),Number($('gap').value));
  const learned=runs.filter(run=>run.mode==='learn');
  let total=0,work=0,samples=0;
  for(const run of learned) {
    const measurement=model.measure(run);
    if(measurement.measuredSize<5)continue;
    total+=measurement.measured;
    work+=measurement.base;
    if(++samples>=3)break;
  }
  const scale=work?total/work:1;
  const formatRun=run=>{
    const t=model.measure(run);
    const name=run.mode==='review'?'错题复习':'第 '+(run.index+1)+' 组 · '+(run.mode==='focus'?'错词循环':run.mode==='learn'?'循环记忆':'听写测试');
    const heading='<strong>'+name+'</strong><span>'+(t.estimated?'约 ':'')+duration(t.duration)+'</span>';
    const span=run.rows.length>1?'首末交卷 '+at(run.start,true)+' 至 '+at(run.end,true)+'，相隔 '+duration(t.span):'交卷于 '+at(run.end,true);
    const table=run.rows.map((a,i)=>'<tr><td>'+(i+1)+'</td><td>'+at(a.time,true).split('日 ')[1]+'</td><td>'+a.rows.length+'</td><td>'+a.rows.filter(r=>!r.ok).length+'</td></tr>').join('');
    return '<details class="run"><summary>'+heading+'</summary><p>'+span+'</p><p>'+run.ids.size+' 词 · '+run.rows.length+
      ' 轮 · 拼写 '+run.size+' 次 · 错 '+run.wrong+' 次</p><p>'+
      (t.estimated?'旧记录只有交卷时间。首轮和过长的停顿按题量估算，旧记录中的短暂停顿无法扣除。':'计入看新词和听写用时，扣除暂停与后台时间。')+
      '</p><details class="breakdown"><summary>逐轮交卷时间</summary><table><thead><tr><th>轮次</th><th>交卷</th><th>题量</th><th>错题</th></tr></thead><tbody>'+table+'</tbody></table></details></details>';
  };
  const recent=runs.slice(0,10);
  if(learned.length && !recent.includes(learned[0]))recent.push(learned[0]);
  $('recent').innerHTML=recent.length?'<h2>最近练习</h2>'+recent.map(formatRun).join(''):'<p>完成听写后，这里会按组记录用时和正确率。</p>';
  const latest=$('recent').querySelector('details');
  if(latest)latest.open=true;
  $('basis').textContent=(samples?'按最近 '+samples+' 次循环记忆的速度估算':'暂按录音长度和填写时间估算')+' · '+$('speed').value+'× · 间隔 '+$('gap').value+' 秒';
  const first=learned.length?learned[0].index+1:0;
  const later=groups.slice(first).map(list=>hardest(learnable(list)));
  const times=later.map(ids=>model.estimate(ids,scale));
  const totalLater=times.reduce((a,b)=>a+b,0);
  const reduced=times.reduce((sum,t,i)=>sum+(later[i].length===20?t*120/210:t),0);
  function approx(t){
    const min=Math.round(t/60000);
    return (min>=60?Math.floor(min/60)+' 小时 ':'')+(min%60)+' 分钟';
  }
  $('plan').hidden=!totalLater;
  if(totalLater) {
    $('plan').textContent='第 '+(first+1)+(first+1<groups.length?'–'+groups.length:'')+' 组各练一轮循环，合计约 '+approx(totalLater)+'。'+
      (reduced<totalLater?'若每个满组先跳过 5 个熟词，粗估约 '+approx(reduced)+'。':'');
  }
  const pretty=t=>t>=60000?'约 '+Math.round(t/60000)+' 分钟':duration(t);
  $('estimates').innerHTML=groups.map((group,i)=>{
    const ids=hardest(learnable(group));
    return '<tr><td><button data-group="'+i+'">第 '+(i+1)+' 组</button></td><td>'+ids.length+'</td><td>'+pretty(model.estimate(ids,scale))+
      '</td><td>'+pretty(model.estimate(group,1,false))+'</td></tr>';
  }).join('');
}
function bindPractice() {
  $('known-new').onclick=()=>toggleWord(current.ids[current.learned]);
  $('manage').onclick=wordSelection;
  $('choices').onchange=updateSavings;
  $('word-list').onclose=()=>{
    if(current?.phase==='intro')track();
    if($('word-list').returnValue!=='save')return;
    const checked=[...$('choices').querySelectorAll(':checked')].map(el=>Number(el.value));
    saveKnown([...mastered].filter(id=>groupOf.get(id)!==groupIndex).concat(checked));
  };
  $('undo-known').onclick=()=>{
    if(!undo)return;
    if(undo.after===current && current?.phase==='intro' && undo.prior?.phase==='intro')current=undo.prior;
    saveKnown(undo.before,false);
    undo=null;
  };
  $('redo').onclick=restartGroup;
  $('finish-next').onclick=()=>mode==='review'?choose('errors'):choose(mode,groupIndex+1);
  $('review').onclick=()=>{
    if($('review').dataset.resume==='yes') {
      choose('review');
      playAt(current.index);
    } else startReview(filteredErrors());
  };
  for (const id of ['pending','all','known'])$(id).onclick=()=>{
    stopAudio();
    filter=id;
    renderErrors();
  };
  document.addEventListener('click',event=>{
    const btn=event.target.closest('button');
    if(!btn)return;
    if(btn.dataset.say)sound(Number(btn.dataset.say),null,null,btn);
    if(btn.dataset.archive)toggleWord(Number(btn.dataset.archive));
    if(btn.dataset.group!==undefined)choose('learn',Number(btn.dataset.group));
  });
  function refreshSchedule() {
    const old=$('badge').textContent;
    updateBadge();
    if(mode==='errors' && (old!==$('badge').textContent || filter==='all') && !activeSpeaker)renderErrors();
  }
  setInterval(()=>{if(!document.hidden && current)renderPace();},1000);
  setInterval(()=>{if(!document.hidden && (running || current?.phase==='intro'))saveDraft();},5000);
  setInterval(()=>{if(!document.hidden)refreshSchedule();},15000);
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden){
      if(current?.phase==='intro' && !$('word-list').open)track();
      refreshSchedule();
    }
  });
}

const lessonName=l=>'第 '+l.chapter+' 章 · '+l.label;
const percent=r=>Number(r.rate.toFixed(1))+'%';
const tone=r=>!r?'none':!r.wrong?'great':r.rate<=10?'low':r.rate<=30?'mid':'high';
function renderMap(){
  const chapters=new Map();
  let total=0,practiced=0,due=0;
  for(const l of catalog){
    if(!chapters.has(l.chapter))chapters.set(l.chapter,[]);
    const result=Progress.summary(l);
    chapters.get(l.chapter).push({l,...result});
    total+=l.groups;
    practiced+=result.latest.size;
    due+=result.due;
  }
  $('summary').textContent='已练 '+practiced+' / '+total+' 组'+(due?' · 到期 '+due+' 词':'');
  $('matrix').innerHTML=[...chapters].map(([chapter,entries])=>{
    const done=entries.reduce((s,e)=>s+e.latest.size,0);
    const count=entries.reduce((s,e)=>s+e.l.groups,0);
    return '<section class="sheet block"><h2>Chapter '+chapter+'<span>已练 '+done+' / '+count+' 组</span></h2>'+
      entries.map(({l,latest,due})=>{
        const cells=Array.from({length:l.groups},(_,i)=>{
          const r=latest.get(i), partial=r && r.count<r.size;
          const label=lessonName(l)+' · 第 '+(i+1)+' 组 · '+(r?'错词率 '+percent(r)+'，错 '+r.wrong+' / '+r.count+' 题':'未练');
          return '<button class="square'+(partial?' partial':'')+'" data-lesson="'+l.code+'" data-no="'+(i+1)+'" data-index="'+i+
            '" data-tone="'+tone(r)+'" aria-label="'+esc(label)+'" title="'+esc(label)+'">'+
            (r?Math.round(r.rate)+'%':i+1)+'</button>';
        }).join('');
        return '<div class="map-row"><div class="row-label">'+esc(l.label)+
          (due?'<button data-due="'+l.code+'">到期 '+due+'</button>':'')+'</div><div class="squares">'+cells+'</div></div>';
      }).join('')+'</section>';
  }).join('');
}
function showGroup(l,index){
  const r=Progress.summary(l).latest.get(index);
  const size=Math.min(groupSize,l.count-index*groupSize);
  $('group-title').textContent=lessonName(l)+' · 第 '+(index+1)+' 组';
  $('group-rate').textContent=r?'错词率 '+percent(r):'还没批改过';
  $('group-summary').textContent=r?
    at(r.time)+' · '+(r.mode==='test'?'听写测试':'循环记忆')+'\n本次批改 '+r.count+' 题，答错 '+r.wrong+' 题'+
    (r.count<size?'。全组共 '+size+' 题。':'。'):'本组共 '+size+' 题。';
  for(const m of ['test','learn'])$('map-'+m).onclick=()=>{
    $('detail').close();
    switchLesson(l.code,m,index);
  };
  $('detail').showModal();
}
function renderOverview(){
  for(const b of document.querySelectorAll('[data-view]')){
    const selected=historyView===b.dataset.view;
    b.setAttribute('aria-pressed',String(selected));
    $(b.dataset.view).hidden=!selected;
  }
  $('scope').hidden=historyView!=='times';
  if(historyView==='map')renderMap();
  $('time-scope').textContent=lessonName(lesson);
  renderHistory();
}
function bindOverview(){
  document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{
    historyView=b.dataset.view;
    renderOverview();
  });
  $('matrix').onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if(b.dataset.due)switchLesson(b.dataset.due,'errors');
    else showGroup(catalog.find(l=>l.code===b.dataset.lesson),Number(b.dataset.index));
  };
  $('export').onclick=()=>{
    const file=new Blob([Progress.snapshot()],{type:'application/json'});
    const link=document.createElement('a');
    link.href=URL.createObjectURL(file);
    link.download='雅思听写进度-'+new Date().toLocaleDateString('sv-SE')+'.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),60000);
  };
  $('import').onclick=()=>$('file').click();
  $('file').onchange=async()=>{
    const file=$('file').files[0];
    if(!file)return;
    $('file').value='';
    $('resume-import').hidden=true;
    $('backup-message').textContent='正在核对备份…';
    setBusy(true);
    try{
      if(file.size>64*1024*1024)throw Error('size');
      const result=await Progress.merge(JSON.parse(await file.text()));
      drafts.clear();
      Writing.init();
      undo=null;
      $('undo-bar').hidden=true;
      readKnown();
      readHistory();
      $('backup-message').textContent=result.ok?'导入完成，新增 '+result.count+' 条批改记录。重复成绩已跳过。':'部分记录未能保存，请保留原文件。';
      if(result.resume){
        const {code,mode:next,index}=result.resume;
        const target=catalog.find(l=>l.code===code);
        const button=$('resume-import');
        button.hidden=false;
        button.textContent='打开'+lessonName(target)+(next==='review'?' · 错题重听':' · 第 '+(index+1)+' 组');
        button.onclick=()=>switchLesson(code,next,index);
      }
      renderOverview();
    }catch{
      $('backup-message').textContent='文件无法读取，请选择听写本导出的 JSON 备份。';
    }finally{setBusy(false);}
  };
}
function setBusy(value){
  document.querySelector('nav').inert=value;
  for(const id of ['work','scope','history','mistakes','writing'])$(id).inert=value;
  document.body.classList.toggle('busy',value);
}
function selectors(){
  $('chapter').value=String(lesson.chapter);
  $('section').replaceChildren();
  for(const l of catalog)if(l.chapter===lesson.chapter)$('section').add(new Option(l.label,l.code));
  $('section').value=lesson.code;
  $('scope-count').textContent=lesson.count+' 题 · '+lesson.groups+' 组';
  document.title=lessonName(lesson)+' · 雅思听写本';
}
async function filesFor(l){
  let data,blob;
  if(window.offlineLessons){
    const packed=window.offlineLessons[l.code];
    data=packed.bank;
    const raw=atob(packed.mp3);
    const bytes=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
    blob=new Blob([bytes],{type:'audio/mpeg'});
  }else{
    const [a,b]=await Promise.all([fetch(l.bank),fetch(l.audio)]);
    if(!a.ok||!b.ok)throw Error('Missing lesson');
    [data,blob]=await Promise.all([a.json(),b.blob()]);
  }
  if(data.words.length!==l.count || data.words.some((w,i)=>w.id!==l.ids[i] || !w.clips.length ||
    w.clips.some(c=>c.offset+c.size>blob.size)))throw Error('Incomplete lesson');
  return [data,blob];
}
async function switchLesson(code,nextMode,nextGroup){
  const next=catalog.find(l=>l.code===code);
  if(next===lesson)return choose(nextMode,nextGroup??groupIndex);
  const first=!lesson;
  if(!first)pause();
  setBusy(true);
  $('loading').hidden=false;
  $('loading').textContent='正在读取'+lessonName(next)+'…';
  let data;
  try{
    data=await filesFor(next);
  }catch(err){
    if(first)throw err;
    selectors();
    $('loading').hidden=true;
    notice('这个小节的录音暂时无法读取，已保留原进度。请重选小节再试。');
    return;
  }finally{setBusy(false);}
  stopAudio();
  current=null;
  for(const url of clips.values())URL.revokeObjectURL(url);
  for(const cache of [clips,byWord,drafts,groupOf])cache.clear();
  lastEdit=-Infinity;
  filter='pending';
  undo=null;
  clearTimeout(undoTimer);
  $('undo-bar').hidden=true;
  lesson=next;
  key=Progress.prefix(code);
  [bank,recording]=data;
  selectors();
  for(const w of bank.words){
    w.kbps=bank.kbps||40;
    byWord.set(w.id,w);
  }
  groups=[];
  $('group').replaceChildren();
  for(let i=0;i<lesson.count;i+=groupSize){
    groups.push(lesson.ids.slice(i,i+groupSize));
    groups.at(-1).forEach(id=>groupOf.set(id,groups.length-1));
    $('group').add(new Option('第 '+groups.length+' 组 / '+lesson.groups,groups.length-1));
  }
  const pref=read('settings')||{};
  if(first){
    $('gap').value=pref.gap??'5';
    $('speed').value=pref.speed??'1';
    if(!$('gap').value)$('gap').value='5';
    if(!$('speed').value)$('speed').value='1';
  }
  readKnown();
  readHistory();
  if(!storageWarning)notice('');
  $('loading').hidden=true;
  Progress.put(Progress.last,code);
  const savedMode=['test','learn','focus','errors','review','history','writing'].includes(pref.mode)?pref.mode:'test';
  let destination=nextMode||savedMode;
  if(destination==='review' && !read('draft.review'))destination='errors';
  choose(destination,nextGroup??(groups[pref.groupIndex]?pref.groupIndex:0));
}
async function init(){
  if(window.offlineCatalog)catalog=window.offlineCatalog;
  else {
    const res=await fetch('catalog.json');
    if(!res.ok)throw Error('Missing catalog');
    catalog=await res.json();
  }
  await Progress.init(catalog,warnStorage);
  for(const ch of new Set(catalog.map(l=>l.chapter)))$('chapter').add(new Option('Chapter '+ch,ch));
  for(const n of [0,1,2,3,4,5,6,7,8,9,10,12,15,20,25,30])$('gap').add(new Option(n+' 秒',n));
  const saved=catalog.find(l=>l.code===Progress.get(Progress.last));
  const direct=Writing.init();
  await switchLesson(direct?.code||(saved||catalog[0]).code,direct?'writing':undefined,direct?.index);
  bind();
}
init().catch(error=>{
  console.error(error);
  $('loading').hidden=false;
  $('loading').innerHTML='词库或音频加载失败。 <button class="outline">重新载入</button>';
  $('loading').querySelector('button').onclick=()=>location.reload();
});
