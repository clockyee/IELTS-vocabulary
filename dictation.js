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

const key = 'ielts.11.1.dictation.v1.';
const groupSize = 20;
const audio = $('audio');
const stats = new Map();
const clips = new Map();
const drafts = new Map();
const byWord = new Map();
const attempts = new Map();
let bank, recording, groups, current, currentKey;
let allErrors = false;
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
function read(name) {
  try { return JSON.parse(localStorage.getItem(key+name)); }
  catch { return null; }
}
function write(name, value) {
  try { localStorage.setItem(key+name, JSON.stringify(value)); }
  catch { warnStorage(); }
}
function saveDraft() {
  if (!current) return;
  drafts.set(currentKey, current);
  write(currentKey, current);
}
function saveSettings() {
  write('settings', {mode, groupIndex, speed: $('speed').value, gap: $('gap').value});
}
function statsFor(id) {
  return stats.get(id) || {right:0, wrong:0, streak:0, lastWrong:'', missedAt:0};
}
function updateStats() {
  stats.clear();
  const history = [...attempts.values()].sort((a,b) => a.time-b.time);
  for (const attempt of history) {
    for (const r of attempt.rows) {
      const s = statsFor(r.id);
      if (r.ok) {
        s.right++;
        s.streak++;
      } else {
        s.wrong++;
        s.streak = 0;
        s.lastWrong = r.answer;
        s.missedAt = attempt.time;
      }
      stats.set(r.id,s);
    }
  }
  const count = [...stats.values()].filter(s => s.wrong && s.streak < 2).length;
  $('badge').textContent = count || '';
}
function readHistory() {
  try {
    for (let i=0; i<localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k?.startsWith(key+'result.')) continue;
      const result = read(k.slice(key.length));
      if (result?.rows) attempts.set(result.id,result);
    }
  } catch { warnStorage(); }
  updateStats();
}
function rank(id) {
  const s = statsFor(id);
  const word = byWord.get(id).word;
  const spelling = word.length + 2*(word.split(' ').length-1) + (/(.)\1|tion|ough|ei|ie|[-']/.test(word) ? 3 : 0);
  const seen = s.right+s.wrong;
  const errorRate = seen ? s.wrong/seen : 0;
  const priority = s.wrong && s.streak<2 ? 2 : seen ? 0 : 1;
  return priority*1000 + 100*errorRate + 12*Math.log2(s.wrong+1) + spelling;
}
function hardest(ids) { return [...ids].sort((a,b) => rank(b)-rank(a)); }
function mistakeIds() {
  return hardest([...stats.keys()].filter(id => byWord.has(id) && statsFor(id).wrong));
}
function newRound(ids, phase='ready', learned=0) {
  return {
    id: Array.from(crypto.getRandomValues(new Uint32Array(3)), n=>n.toString(36)).join('-'),
    ids,phase,learned,index:0,answers:{},heard:[],results:null,clipped:false
  };
}
function visibleIds() {
  return mode==='learn' ? current.ids.slice(0,current.learned+1) : current.ids;
}
function draftKey() {
  return mode==='review' ? 'draft.review' : 'draft.'+mode+'.'+groupIndex;
}
function loadRound() {
  currentKey = draftKey();
  const saved = drafts.get(currentKey) || read(currentKey);
  if (saved?.ids?.length && saved.ids.every(id=>byWord.has(id))) {
    current = saved;
    if (mode==='learn' && current.phase==='intro') {
      const n=current.learned;
      current.ids=[...hardest(current.ids.slice(0,n)),...hardest(current.ids.slice(n))];
    }
    const scored = attempts.get(saved.id);
    if (scored) {
      current.phase = 'done';
      current.results = scored.rows;
    }
  } else {
    const batch = groups[groupIndex];
    current = mode==='learn' ? newRound(hardest(batch),'intro') : newRound(batch);
  }
  saveDraft();
}
function choose(nextMode, nextGroup=groupIndex) {
  stopAudio();
  saveDraft();
  mode = nextMode;
  groupIndex = nextGroup;
  current = null;
  if (mode!=='errors') loadRound();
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
  stopAudio();
  const rows = visibleIds().filter(id => current.heard.includes(id)).map(id=>{
    const answer=(current.answers[id] || '').trim();
    return {id,answer,ok:matches(byWord.get(id),answer)};
  });
  if (!rows.length) return;
  // Each round has one immutable result. Refreshing or re-entering cannot count it twice.
  const resultKey = 'result.'+current.id;
  const result = read(resultKey) || {id:current.id,time:Date.now(),mode,rows};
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
  if (!current || mode==='errors' || $('timeline').hidden || $('transport').hidden) return;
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
  stopAudio();
  if(!current) return;
  controls();
  saveDraft();
}
function playAt(index) {
  const ids=visibleIds();
  if (index<0 || index>=ids.length) return;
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
  if(mode==='learn' && lastEdit!==-Infinity && performance.now()-lastEdit<900) {
    timer=setTimeout(advance,950);
    return;
  }
  stopAudio();
  current.phase='ended';
  saveDraft();
  controls();
  if (mode==='learn') score();
}
function controls() {
  const {phase,index}=current;
  const total=visibleIds().length;
  const intro=phase==='intro';
  const ended=phase==='ended';
  const done=phase==='done';
  $('transport').hidden=done;
  $('progress').hidden=done || intro;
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
  const learn=mode==='learn';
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
  $('retry').hidden=!misses || mode==='review';
  const last=current.learned+1===current.ids.length;
  let label=groupIndex+1<groups.length?'下一组':'再练本组';
  $('again').hidden=mode==='review' || (mode==='learn' && !last) || (!current.clipped && groupIndex+1===groups.length);
  if(mode==='review' && !current.clipped) label=misses?'再练错词':'返回错题本';
  else if(current.clipped) label=mode==='learn'?'重听本轮':'继续未播题';
  else if(mode==='learn' && !last) label='学习下一个';
  $('continue').textContent=label;
}
function render(){
  const isErrors=mode==='errors';
  const isReview=mode==='review';
  const active=isReview?'errors':mode;
  document.querySelectorAll('nav button').forEach(btn=>{
    if (btn.dataset.mode===active) btn.setAttribute('aria-current','page');
    else btn.removeAttribute('aria-current');
  });
  $('work').hidden=isErrors;
  $('mistakes').hidden=!isErrors;
  document.body.dataset.phase=isErrors?'errors':current.phase;
  if(isErrors){renderErrors();return;}
  const intro=current.phase==='intro',done=current.phase==='done';
  $('groups').hidden=isReview;
  $('to-errors').hidden=!isReview;
  $('prev').disabled=groupIndex===0;
  $('next').disabled=groupIndex===groups.length-1;
  $('group').value=String(groupIndex);
  const units=new Set(current.ids.map(id=>byWord.get(id).unit));
  $('title').textContent=isReview?'错题重听':units.size>1?'单词与短语综合练习':bank.units[[...units][0]];
  $('intro').hidden=!intro;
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
  if (intro) note='难词优先。每学一个新词，从本组第一个词开始回顾。';
  else if(done) note='点击原词旁的喇叭可重听。对错次数按每次批改累计。';
  else if(mode==='learn') note='听写时保留中文和词性。最后一题填写时间结束后自动批改，按回车可提前交卷。';
  $('foot').innerHTML='<span>'+note+'</span><span>进度保存在当前浏览器</span>';
}

function filteredErrors() {
  return mistakeIds().filter(id=>allErrors || statsFor(id).streak<2);
}
function renderErrors() {
  const all=mistakeIds();
  const ids=filteredErrors();
  $('pending').textContent='待复习 '+all.filter(id=>statsFor(id).streak<2).length;
  $('all').textContent='全部错词 '+all.length;
  $('pending').setAttribute('aria-pressed',String(!allErrors));
  $('all').setAttribute('aria-pressed',String(allErrors));
  const saved=drafts.get('draft.review') || read('draft.review');
  const resume=saved?.phase==='paused' && saved.ids.some(id=>ids.includes(id));
  $('review').disabled=!ids.length;
  $('review').innerHTML=icon('play')+(resume?'继续重听':'重听错题');
  $('review').dataset.resume=resume?'yes':'no';
  $('error-table').hidden=!ids.length;
  $('empty').hidden=!!ids.length;
  $('empty').textContent=all.length?'目前没有待复习的词。':'批改后，错词会自动记在这里。';
  $('error-rows').innerHTML=ids.map(id=>{
    const w=byWord.get(id),s=statsFor(id);
    return '<tr><td><strong lang="en">'+esc(w.word)+'</strong><small>'+esc(w.pos)+' '+esc(w.zh)+'</small></td>'+
      '<td>'+esc(s.lastWrong||'未填写')+'</td><td>'+s.right+' / '+s.wrong+'<small>'+
      (s.streak>=2?'已巩固':s.streak?'再对一次':'待复习')+'</small></td><td>'+speakerButton(id)+'</td></tr>';
  }).join('');
}
function setRound(nextMode,round) {
  stopAudio();
  saveDraft();
  mode=nextMode;
  current=round;
  currentKey=draftKey();
  saveDraft();
  saveSettings();
  render();
  window.scrollTo(0,0);
}
function startReview(ids) {
  if (!ids.length) return;
  setRound('review',newRound(hardest(ids).slice(0,groupSize)));
  playAt(0);
}
function restartGroup() {
  const ids=groups[groupIndex];
  setRound(mode,mode==='learn'?newRound(hardest(ids),'intro'):newRound(ids));
}
function retryMisses() {
  startReview(current.results.filter(r=>!r.ok).map(r=>r.id));
}
function continueRound() {
  if (current.phase!=='done') return;
  if (current.clipped) {
    if(mode==='learn') {
      setRound('learn',newRound(current.ids,'ready',current.learned));
    } else {
      const rest=current.ids.filter(id=>!current.heard.includes(id));
      setRound(mode,newRound(rest));
    }
    playAt(0);
  } else if(mode==='review') {
    if(current.results.some(r=>!r.ok)) retryMisses();
    else choose('errors');
  } else if(mode==='learn' && current.learned+1<current.ids.length) {
    const n=current.learned+1;
    // Reorder only between rounds, leaving the newest word last in each recall.
    const seen=hardest(current.ids.slice(0,n));
    const unseen=hardest(current.ids.slice(n));
    setRound(mode,newRound([...seen,...unseen],'intro',n));
  } else if(groupIndex+1<groups.length) {
    choose(mode,groupIndex+1);
  } else restartGroup();
}
function bind() {
  document.querySelectorAll('nav button').forEach(btn=>btn.addEventListener('click',()=>{
    if (btn.dataset.mode!==mode) choose(btn.dataset.mode);
  }));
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
  $('listen').onclick=()=>sound(current.ids[current.learned],null,null,$('listen'));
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
  $('retry').onclick=retryMisses;
  $('again').onclick=restartGroup;
  $('continue').onclick=continueRound;
  $('to-errors').onclick=()=>choose('errors');
  $('review').onclick=()=>{
    if($('review').dataset.resume==='yes') {
      choose('review');
      playAt(current.index);
    } else startReview(filteredErrors());
  };
  for(const id of ['all','pending']) $(id).onclick=()=>{
    stopAudio();
    allErrors=id==='all';
    renderErrors();
  };
  document.addEventListener('click',event=>{
    const btn=event.target.closest('[data-say]');
    if(btn) sound(Number(btn.dataset.say),null,null,btn);
  });
  $('rows').addEventListener('input',event=>{
    if(!event.target.matches('input')) return;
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
    } else if(!running && mode==='learn' && current.heard.length===visibleIds().length) score();
  });
  window.addEventListener('resize',()=>{if(!running)draw();});
  window.visualViewport?.addEventListener('resize',()=>requestAnimationFrame(revealActiveInput));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  window.addEventListener('pagehide',pause);
}
async function init() {
  if (window.offlineLesson) {
    bank=window.offlineLesson.bank;
    recording=new Blob([Uint8Array.from(atob(window.offlineLesson.mp3),c=>c.charCodeAt(0))],{type:'audio/mpeg'});
    delete window.offlineLesson;
  } else {
    const [wordsFile, audioFile]=await Promise.all([fetch('bank.json'),fetch('section1.mp3')]);
    if(!wordsFile.ok || !audioFile.ok) throw Error('Lesson files unavailable');
    [bank,recording]=await Promise.all([wordsFile.json(),audioFile.blob()]);
  }
  for (const w of bank.words) {
    if (!w.clips.length || w.clips.some(c=>c.offset+c.size>recording.size)) throw Error('Incomplete audio');
    byWord.set(w.id,w);
  }
  groups=[];
  for(let i=0;i<bank.words.length;i+=groupSize) {
    groups.push(bank.words.slice(i,i+groupSize).map(w=>w.id));
    $('group').add(new Option('第 '+groups.length+' 组 / '+Math.ceil(bank.words.length/groupSize),groups.length-1));
  }
  for(const n of [0,1,2,3,4,5,6,7,8,9,10,12,15,20,25,30]) $('gap').add(new Option(n+' 秒',n));
  const pref=read('settings') || {};
  $('gap').value=pref.gap || '5';
  $('speed').value=pref.speed || '1';
  if(!$('gap').value) $('gap').value='5';
  if(!$('speed').value) $('speed').value='1';
  readHistory();
  bind();
  $('loading').hidden=true;
  const savedMode=['test','learn','errors','review'].includes(pref.mode)?pref.mode:'test';
  choose(savedMode,groups[pref.groupIndex]?pref.groupIndex:0);
}
init().catch(error=>{
  console.error(error);
  $('loading').hidden=false;
  $('loading').innerHTML='词库或音频加载失败。 <button class="outline">重新载入</button>';
  $('loading').querySelector('button').onclick=()=>location.reload();
});
