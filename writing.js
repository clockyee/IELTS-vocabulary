'use strict';

// A writing result belongs to one group and one direction. Never replay these
// as listening attempts or infer knowledge of meaning from a sound or spelling.
const Writing = (() => {
  const base='ielts.rw.v1.', pref=base+'settings', size=PairStudy.size;
  const maxBook=Math.ceil(ReadingWords.length/size);
  const indices=n=>Array.from({length:n},(_,i)=>i);
  let book=true, page=0, direction='cn', state, words, direct=false;
  let view='study', passage=false;
  const paired=()=>book && view!=='words';
  const idx=()=>book?page:groupIndex;
  const other=()=>direction==='cn'?'en':'cn';
  const storage=(d=direction,i=idx())=>base+(book?'book':lesson.code)+'.'+d+'.'+i;
  const count=()=>book?maxBook:groups.length;
  const tested=(i)=>!book && statsFor(words[i].id).right>0;
  const correctIds=()=>indices(words.length).filter(tested);
  const missedIds=()=>indices(words.length).filter(i=>!book && statsFor(words[i].id).wrong>0);
  const full=()=>indices(words.length);
  const emptyTask=ids=>({ids,values:ids.map(()=>''),done:false});
  const isInput=a=>a===null || (typeof a==='string' && a.length<=200);
  const hasInput=a=>a===null || !!a.trim();
  function valid(k,v,lessons){
    if(!v || !Number.isSafeInteger(v.updatedAt) || v.updatedAt<0)return false;
    if(k.startsWith(PassageStudy.prefix))return PassageStudy.valid(k,v);
    if(k.startsWith(PairStudy.prefix))return PairStudy.valid(k,v);
    if(k===pref)return typeof v.book==='boolean' && ['cn','en'].includes(v.direction)
      && Number.isInteger(v.page) && v.page>=0 && v.page<maxBook;
    const m=k.slice(base.length).match(/^(book|\d+\.t?\d+)\.(cn|en)\.(\d+)$/);
    if(!m)return false;
    const unit=m[1]==='book'?size:20, total=m[1]==='book'?ReadingWords.length:lessons.get(m[1])?.count;
    const n=Math.min(unit,total-unit*Number(m[3])), t=v.task;
    return n>0 && Array.isArray(v.latest) && v.latest.length===n &&
      v.latest.every(r=>r===null || (r && isInput(r.text) && ['ok','bad','check'].includes(r.mark))) &&
      t && typeof t.done==='boolean' && Array.isArray(t.ids) && t.ids.length>0 && t.ids.length<=n &&
      t.ids.every(i=>Number.isInteger(i) && i>=0 && i<n) && new Set(t.ids).size===t.ids.length &&
      Array.isArray(t.values) && t.values.length===t.ids.length && t.values.every(isInput);
  }
  function save(){
    state.updatedAt=Date.now();
    Progress.put(storage(),state);
  }
  function preference(){Progress.put(pref,{book,page,direction,view,passage,updatedAt:Date.now()});}
  function clearLink(){
    if(!direct)return;
    direct=false;
    try{history.replaceState(null,'',location.href.split('#')[0]);}catch{}
  }
  function link(){
    const params=new URLSearchParams(location.hash.slice(1));
    if(params.get('passage')==='birds'){
      passage=true;direct=true;PassageStudy.route(params.get('view'));return {};
    }
    const n=Number(params.get('reading')),i=Number(params.get('group')||1);
    const target=catalog.find(l=>l.code===params.get('wang'));
    if(target && Number.isInteger(i) && i>=1 && i<=target.groups){
      passage=false;book=false;direction='cn';direct=true;
      return {code:target.code,index:i-1};
    }
    if(!(Number.isInteger(n) && n>=1 && n<=maxBook))return false;
    view=['words','quiz'].includes(params.get('view'))?params.get('view'):'study';
    page=PairStudy.open(n-1,params.get('focus'),params.get('tier'));
    passage=false;book=true;direction='cn';direct=true;return {};
  }
  function init(){
    const p=Progress.get(pref);
    if(p && valid(pref,p)){passage=p.passage===true;book=p.book;page=p.page;direction=p.direction;if(['words','study','quiz'].includes(p.view))view=p.view;}
    return link();
  }
  function english(s){return normalize(s).replace(/[.。!！]+$/g,'').trim();}
  function chinese(s){
    return s.normalize('NFKC').replace(/\b(?:n|v|adj|vt|vi|adv|conj|prep|pron|det|aux|phr)\./gi,'')
      .replace(/[（(〔【][^()）〕】]*[)）〕】]/g,'').replace(/[\s.…。！!，,、;；]/gu,'').trim();
  }
  function match(w,text,d=direction){
    if(text===null)return 'bad';
    if(d==='en')return [w.word,...(w.variants||[])].some(s=>english(s) && english(s)===english(text))?'ok':'check';
    const ref=[w.zh,...w.zh.split(/[，,、;；/]/),...(w.meanings||[])].map(chinese).filter(Boolean);
    const parts=text.split(/[，,、;；/]/).map(chinese).filter(Boolean);
    return ref.includes(chinese(text)) || (parts.length && parts.every(s=>ref.includes(s)))?'ok':'check';
  }
  function numbers(v){
    const latest=v?.latest||[];
    return {ok:latest.filter(x=>x?.mark==='ok').length,bad:latest.filter(x=>x?.mark==='bad').length,
      check:latest.filter(x=>x?.mark==='check').length};
  }
  function groupList(){
    const opts=indices(count()).map(i=>{
      if(paired())return new Option('第 '+(i+1)+' 组 / '+count()+' · '+ReadingWords[i*size].word,i);
      const s=numbers(Progress.get(storage(direction,i)));
      const status=s.ok+s.bad+s.check?' · 对 '+s.ok+(s.bad?' 错 '+s.bad:'')+(s.check?' 待核 '+s.check:''):'';
      return new Option('第 '+(i+1)+' 组 / '+count()+status,i);
    });
    $('rw-group').replaceChildren(...opts);$('rw-group').value=String(idx());
    $('rw-prev').disabled=idx()===0;$('rw-next').disabled=idx()+1===count();
  }
  function go(i){
    if(i<0 || i>=count())return;
    clearLink();
    if(!book)return choose('writing',i);
    PairStudy.open(i);page=i;render();window.scrollTo(0,0);
  }
  function switchTo(isBook,d){
    clearLink();passage=false;book=isBook;direction=d;render();
  }
  function start(ids,d=direction){
    if(!ids.length)return;
    const target=Progress.get(storage(d));
    if(target && !target.task.done && target.task.values.some(hasInput) &&
       !confirm('这一方向还有未批改的作答。要替换这份草稿吗？'))return;
    clearLink();direction=d;
    state=target || {latest:words.map(()=>null)};
    state.task=emptyTask(ids);
    save();render();window.scrollTo(0,0);
  }
  function incomplete(){return state.task.ids.filter((id,k)=>!hasInput(state.task.values[k]));}
  function errors(){return full().filter(i=>state.latest[i]?.mark==='bad');}
  function toolbar(){
    const t=state.task, n=t.ids.length, rest=incomplete().length, entered=n-rest;
    const now=numbers({latest:t.ids.map((id,k)=>hasInput(t.values[k])?state.latest[id]:null)});
    const gap=t.ids.filter((id,k)=>hasInput(t.values[k]) && tested(id) && state.latest[id]?.mark==='bad').length;
    const done=t.done, wrong=errors();
    $('rw-meter').textContent=done?
      '答对 '+now.ok+' · 需复习 '+now.bad+(now.check?' · 待核对 '+now.check:'')+(rest?' · 跳过 '+rest:'')+
      (direction==='cn' && gap?' · 听对但忘义 '+gap:''):'已答 '+entered+' / '+n;
    $('rw-bar').style.width=(100*entered/n)+'%';
    $('rw-submit').hidden=done;$('rw-submit').disabled=!entered;
    $('rw-all').hidden=!done && n===words.length;
    $('rw-correct').hidden=book || !correctIds().length;
    $('rw-correct').textContent='听对查义 '+correctIds().length;
    $('rw-audio-misses').hidden=book || done || !missedIds().length;
    $('rw-audio-misses').textContent='听写错词 '+missedIds().length;
    $('rw-rest').hidden=!done || !rest;
    $('rw-retry').hidden=$('rw-reverse').hidden=!wrong.length;
    $('rw-retry').textContent='重练错词 '+wrong.length;
    $('rw-forward').hidden=!done || idx()===count()-1;
    $('rw-tip').textContent=done?
      '其余表达请对照参考答案，点“也对”或“需复习”。重练和反写取本组当前方向所有需复习词。':
      (direction==='cn'?'写一个符合语境的中文意思。':'按提示拼出目标英文词或词组。')+
      ' 回车跳到下一题，留空不计分。“不会”会计入复习。';
  }
  function totals(){
    const a=numbers(state), b=numbers(Progress.get(storage(other())));
    const cn=direction==='cn'?a:b, en=direction==='en'?a:b;
    $('rw-label').textContent='整组 '+words.length+' 词　英译中答对 '+cn.ok+'　中译英答对 '+en.ok+
      (!book?'　听写曾对 '+correctIds().length:'');
    groupList();
  }
  function hint(w){
    if(direction==='cn')return w.word;
    const noLeak=w.zh.replace(/[A-Za-z]+(?:[ -][A-Za-z]+)*/g,s=>s.toLowerCase().includes(w.word.toLowerCase())?'':s);
    return (w.pos?w.pos+' ':'')+noLeak;
  }
  function result(i,k){
    const w=words[i], row=state.latest[i], text=state.task.values[k];
    if(!hasInput(text) || !row)return '<span class="rw-skipped">本次未答</span>';
    const status={ok:'正确',bad:'需复习',check:'待核对'}[row.mark];
    const ref=direction==='cn'?w.zh:w.word;
    const audio=!book && direction==='en'?speakerButton(w.id):'';
    const info=[w.gloss,w.note,...(w.example||[])].filter(Boolean);
    const special=direction==='cn' && tested(i) && row.mark==='bad';
    return '<div class="rw-response"><div class="rw-mark '+row.mark+'">'+status+'　'+esc(text??'不会')+
      (special?' · 听对但忘义':'')+'</div><div class="rw-ref">参考　'+esc(ref)+audio+'</div>'+
      (info.length?'<details><summary>用法与辨析</summary>'+info.map(x=>'<p>'+esc(x)+'</p>').join('')+'</details>':'')+
      '</div><div class="rw-self">'+(row.mark!=='ok' && text!==null?'<button data-mark="ok">也对</button>':'')+
      (row.mark!=='bad'?'<button data-mark="bad">需复习</button>':'')+'</div>';
  }
  function row(i,k){
    const w=words[i], t=state.task, val=t.values[k];
    const speak=!book && direction==='cn'?speakerButton(w.id):'';
    const num=book?page*size+i+1:i+1, lang=direction==='cn'?'zh-CN':'en';
    const prompt='<div class="rw-question"><span>'+num+'</span><strong>'+esc(hint(w))+'</strong>'+speak+'</div>';
    const answer=t.done?result(i,k):'<input data-rw="'+k+'" id="rw-input-'+k+'" lang="'+lang+
      '" aria-label="第 '+num+' 题，填写'+(direction==='cn'?'中文':'英文')+'" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="next" maxlength="200" value="'+esc(val??'')+'" '+
      (val===null?'disabled placeholder="已标不会"':'')+'><button class="rw-forget" aria-pressed="'+(val===null)+'">'+(val===null?'撤销':'不会')+'</button>';
    return '<div class="rw-row" data-row="'+k+'">'+prompt+answer+'</div>';
  }
  function render(){
    stopAudio();
    $('passage-panel').hidden=!passage;
    $('writing').querySelector('.heading').hidden=passage;
    $('rw-passage').setAttribute('aria-pressed',String(passage));
    if(passage){
      for(const id of ['scope','rw-direction','pair-tabs','pair-panel','rw-sheet','rw-note'])$(id).hidden=true;
      for(const id of ['rw-book','rw-bank'])$(id).setAttribute('aria-pressed','false');
      PassageStudy.render();preference();return;
    }
    $('passage-panel').replaceChildren();
    if(direct && !book && new URLSearchParams(location.hash.slice(1)).get('wang')!==lesson.code)clearLink();
    $('scope').hidden=book;
    words=book?ReadingWords.slice(page*size,(page+1)*size):groups[groupIndex].map(i=>byWord.get(i));
    const value=Progress.get(storage());
    state=value || {latest:words.map(()=>null),task:emptyTask(full())};
    $('rw-title').textContent=(direction==='cn'?'看英文，写中文':'看中文，写英文');
    for(const [id,on] of Object.entries({book,bank:!book,cn:direction==='cn',en:direction==='en'}))
      $('rw-'+id).setAttribute('aria-pressed',String(on));
    $('pair-tabs').hidden=!book;
    for(const tab of $('pair-tabs').children)tab.setAttribute('aria-pressed',tab.dataset.pairTab===view);
    $('pair-panel').hidden=!paired();
    $('rw-direction').hidden=$('rw-sheet').hidden=$('rw-note').hidden=paired();
    if(paired()){
      $('rw-rows').replaceChildren();
      groupList();preference();PairStudy.render(page,view);
      return;
    }
    $('pair-panel').replaceChildren();
    $('rw-rows').classList.toggle('reviewed',state.task.done);
    $('rw-rows').innerHTML=state.task.ids.map(row).join('');
    $('rw-note').textContent=(book?'《考点词真经》分级表 · '+ReadingWords.length+' 个主词条 · 本组第 '+[...new Set(words.map(w=>w.tier))].join('、')+' 档。':'本组包含熟词。“听对查义”只测有过正确拼写记录的词，含循环记忆。')+
      ' 两个方向分别保留每组最新结果，独立于听写错题与熟词标记。';
    toolbar();totals();preference();
  }
  function grade(){
    const t=state.task;
    if(t.done || !t.values.some(hasInput))return;
    t.ids.forEach((i,k)=>{
      const text=t.values[k];
      if(hasInput(text))state.latest[i]={text,mark:match(words[i],text)};
    });
    t.done=true;save();render();window.scrollTo(0,0);
  }
  function bind(){
    window.addEventListener('hashchange',()=>{
      const target=link();
      if(target)switchLesson(target.code||lesson.code,'writing',target.index);
    });
    const changeView=(next,p=page)=>{clearLink();page=p;view=next;render();window.scrollTo(0,0);};
    for(const tab of $('pair-tabs').children)tab.onclick=()=>changeView(tab.dataset.pairTab);
    PairStudy.bind(changeView);
    PassageStudy.bind();
    $('rw-passage').onclick=()=>{clearLink();passage=true;PassageStudy.route('study');render();};
    $('rw-book').onclick=()=>switchTo(true,direction);
    $('rw-bank').onclick=()=>switchTo(false,direction);
    $('rw-cn').onclick=()=>switchTo(book,'cn');
    $('rw-en').onclick=()=>switchTo(book,'en');
    $('rw-from-errors').onclick=()=>{clearLink();passage=false;book=false;direction='cn';choose('writing');};
    const move=delta=>{if(!paired() || !PairStudy.step(delta,view))go(idx()+delta);};
    $('rw-prev').onclick=()=>move(-1);
    $('rw-next').onclick=$('rw-forward').onclick=()=>move(1);
    $('rw-group').onchange=e=>{
      const v=e.target.value;
      if(paired() && /^t[123]$/.test(v))PairStudy.selectTier(v,view);
      else go(Number(v));
    };
    $('rw-submit').onclick=grade;
    $('rw-audio-misses').onclick=()=>start(missedIds());
    $('rw-correct').onclick=()=>start(correctIds(),'cn');
    $('rw-all').onclick=()=>start(full());
    $('rw-rest').onclick=()=>start(incomplete());
    $('rw-retry').onclick=()=>start(errors());
    $('rw-reverse').onclick=()=>start(errors(),other());
    $('rw-rows').oninput=e=>{
      if(!e.target.matches('input'))return;
      state.task.values[Number(e.target.dataset.rw)]=e.target.value;save();toolbar();
    };
    $('rw-rows').onkeydown=e=>{
      if(e.key!=='Enter'||e.isComposing||e.keyCode===229||!e.target.matches('input'))return;
      e.preventDefault();
      const next=[...$('rw-rows').querySelectorAll('input:enabled')].find(x=>Number(x.dataset.rw)>Number(e.target.dataset.rw));
      if(next)next.focus();else $('rw-submit').focus();
    };
    $('rw-rows').onclick=e=>{
      const btn=e.target.closest('button');
      if(!btn || btn.dataset.say)return;
      const node=btn.closest('.rw-row'), k=Number(node.dataset.row), t=state.task, i=t.ids[k];
      if(btn.dataset.mark && t.done)state.latest[i].mark=btn.dataset.mark;
      else if(!t.done && btn.classList.contains('rw-forget'))t.values[k]=t.values[k]===null?'':null;
      else return;
      save();node.outerHTML=row(i,k);toolbar();totals();
    };
  }
  return {init,bind,render,valid,clearLink,match};
})();

