'use strict';

// A prompt belongs to a particular row of the book. The same spelling may
// occur in other rows with a different sense, so it cannot serve as an ID.
const PairStudy=(()=>{
  const size=16, batch=12, prefix='ielts.rw.v1.pairs.', settings=prefix+'settings';
  const modes={forward:'主词写对应',back:'对应写主词',cn:'英译中',en:'中译英'};
  const hints={
    forward:'看主词，根据下方词义和首字母写出指定的对应表达。',
    back:'看对应表达，回想表中左栏的主词。下方提示主词的词义和首字母。',
    cn:'主词和对应表达混在一起，写出一个符合该词条的中文意思。',
    en:'主词和对应表达混在一起，根据中文和首字母写英文。'
  };
  const groups=ExamPairs.map((g,i)=>({...g,i,main:ReadingWords[i],note:g.note||ReadingWords[i].note}));
  const entries=new Map();
  for(const g of groups){
    [g.main,...g.items].forEach((item,j)=>entries.set(g.i*32+j,{g,item,head:j===0}));
  }
  const pages=Math.ceil(groups.length/size);
  const group=p=>groups.slice(p*size,(p+1)*size);
  const tiers=[1,2,3].map(t=>groups.filter(g=>g.main.tier===t));
  const tierOptions=()=>tiers.map((a,i)=>new Option('原书第 '+(i+1)+' 档 · '+a.length+' 主词','t'+(i+1)));
  const isTier=s=>/^t[123]$/.test(s);
  const tierPage=s=>Math.floor(tiers[Number(s[1])-1][0].i/size);
  const studyGroups=()=>isTier(scope)?tiers[Number(scope[1])-1]:group(page);
  const accepted=x=>Object.hasOwn(modes,x);
  const present=x=>x===null || !!x.trim();
  const labels={ok:'正确',bad:'需复习',check:'待核对'};
  let page=0,scope='g0',dir='forward',mask='show',state,changeView;
  const key=()=>prefix+scope+'.'+dir;
  function pool(s,d){
    const ids=[];
    for(const [id,{g,head}] of entries){
      if(s!=='all' && s!=='t'+g.main.tier && s!=='g'+Math.floor(g.i/size) && s!=='h'+g.i)continue;
      if(!head || d==='cn'||d==='en')ids.push(id);
    }
    return ids;
  }
  function valid(k,v){
    if(k===settings)return accepted(v.dir) && Number.isInteger(v.page) && v.page>=0 && v.page<pages &&
      ['all','t1','t2','t3','g'+v.page,...group(v.page).map(g=>'h'+g.i)].includes(v.scope);
    const m=k.slice(prefix.length).match(/^(all|t[123]|[gh]\d{1,3})\.(forward|back|cn|en)$/);
    if(!m)return false;
    const allowed=new Set(pool(m[1],m[2]));
    const unique=a=>Array.isArray(a) && new Set(a).size===a.length && a.every(id=>allowed.has(id));
    return allowed.size>0 && v.order?.length===allowed.size && unique(v.order) &&
      Number.isInteger(v.end) && v.end>0 && v.end<=allowed.size &&
      unique(v.ids) && v.ids.length>0 && v.ids.length<=batch &&
      Array.isArray(v.answers) && v.answers.length===v.ids.length &&
      v.answers.every(x=>x===null || typeof x==='string' && x.length<=200) &&
      typeof v.done==='boolean' && typeof v.review==='boolean' &&
      v.marks && typeof v.marks==='object' && !Array.isArray(v.marks) &&
      Object.entries(v.marks).every(([id,x])=>String(Number(id))===id && allowed.has(Number(id)) && Object.hasOwn(labels,x)) &&
      (!v.done || v.ids.every((id,i)=>!present(v.answers[i]) || Object.hasOwn(labels,v.marks[id])));
  }
  function open(p,focus,tier){
    const i=Number(focus)-1;
    const saved=Progress.get(settings);
    page=p;
    dir=saved && accepted(saved.dir)?saved.dir:'forward';
    scope=Number.isInteger(i) && i>=0 && Math.floor(i/size)===p && i<groups.length?'h'+i:'g'+p;
    if(isTier('t'+tier)){
      scope='t'+tier;page=tierPage(scope);
    }
    if(focus || tier)dir='forward';
    remember();
    return page;
  }
  function selectTier(value,view){
    scope=value;page=tierPage(scope);remember();
    changeView(view,page);
  }
  function mountPicker(){
    const sel=$('rw-group'),options=document.createElement('optgroup');
    sel.querySelector('optgroup')?.remove();
    options.label='按原书分档';
    options.append(...tierOptions());
    const old=sel.value;
    sel.prepend(options);
    sel.value=isTier(scope)?scope:old;
    if(isTier(scope)){
      $('rw-prev').disabled=scope==='t1';
      $('rw-next').disabled=scope==='t3';
    }
  }
  function step(delta,view){
    if(!isTier(scope))return false;
    const to='t'+(Number(scope[1])+delta);
    if(isTier(to))selectTier(to,view);
    return true;
  }
  function remember(){
    Progress.put(settings,{page,scope,dir,updatedAt:Date.now()});
  }
  function save(){state.updatedAt=Date.now();Progress.put(key(),state);}
  function shuffle(ids,old=[]){
    const a=ids.slice();
    for(let i=a.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [a[j],a[i]]=[a[i],a[j]];
    }
    if(a.length>1 && old[0]===a[0])a.push(a.shift());
    return a;
  }
  function task(ids,review=false){
    Object.assign(state,{ids,answers:ids.map(()=>''),review,done:false});
  }
  function advance(){
    const start=state.end;
    state.end=Math.min(start+batch,state.order.length);
    task(state.order.slice(start,state.end));
  }
  function fresh(old){
    state={order:shuffle(pool(scope,dir),old),marks:{},end:0,updatedAt:0};
    advance();
  }
  function studyLine(g,active){
    return '<div class="pair-list">'+g.items.map(x=>
      '<div class="pair-term'+(active===x?' pair-active':'')+'"><b lang="en">'+esc(x.word)+'</b>'+
      '<span class="pair-kind'+(['辨析','关联'].includes(x.rel)?' compare':'')+'">'+esc(x.rel)+'</span>'+
      '<span class="pair-zh">'+esc(x.zh)+'</span></div>').join('')+'</div>'+
      (g.note?'<p class="pair-note">'+esc(g.note)+'</p>':'');
  }
  function card(g){
    return '<article class="pair-card" id="pair-card-'+(g.i+1)+'">'+
      '<div class="pair-head"><div class="pair-num">'+String(g.i+1).padStart(3,'0')+'　·　PDF '+g.page+' 页</div>'+
      '<h2 lang="en">'+esc(g.word)+'</h2><div class="pair-zh">'+esc(g.main.zh)+'</div>'+
      '<div class="pair-buttons"><button data-reveal aria-expanded="true">遮住对应</button>'+
      '<button data-focus="'+g.i+'">单测这 '+g.items.length+' 条</button></div></div>'+
      '<div class="pair-content">'+studyLine(g)+'</div><button class="pair-cover" data-open hidden>回想 '+g.items.length+' 条对应表达，再点开核对</button></article>';
  }
  function maskCard(node,type){
    const hide=type==='terms',cn=type==='zh',btn=node.querySelector('[data-reveal]');
    node.classList.toggle('hide-zh',cn);
    node.querySelector('.pair-content').hidden=hide;
    node.querySelector('.pair-cover').hidden=!hide;
    btn.textContent=hide?'显示对应':cn?'显示中文':mask==='zh'?'遮住中文':'遮住对应';
    btn.setAttribute('aria-expanded',String(!hide&&!cn));
  }
  function applyMask(){
    for(const btn of $('pair-mask').children)btn.setAttribute('aria-pressed',String(btn.dataset.mask===mask));
    for(const node of $('pair-panel').querySelectorAll('.pair-card'))maskCard(node,mask);
  }
  function study(gs){
    const action=isTier(scope)?'乱序测本档':'乱序测本组';
    $('rw-title').textContent='雅思阅读真题考点对应';
    $('rw-label').textContent=gs.length+' 个主词 · '+gs.reduce((n,g)=>n+g.items.length,0)+' 条对应表达　《考点词真经》剑19版';
    $('pair-panel').innerHTML='<div class="rw-head"><div id="pair-mask" class="rw-switch" role="group" aria-label="遮挡模式">'+
      '<button data-mask="show">全部显示</button><button data-mask="terms">遮住对应</button><button data-mask="zh">遮住中文</button></div>'+
      '<input type="search" id="pair-search" maxlength="80" placeholder="全书查主词、对应词或中文" aria-label="查找全书考点" autocomplete="off">'+
      '<div class="rw-actions"><button id="pair-test" class="primary">' +action+'</button></div></div>'+
      '<p class="pair-tip">先看主词，再回想同组表达。标为「关联」「辨析」的词要分清意思，不能直接替换。</p>'+
      '<div id="pair-found" hidden><span role="status"></span><button data-clear>返回背诵</button></div>'+
      '<div id="pair-cards">'+gs.map(card).join('')+'</div>'+
      '<div class="pair-end"><button class="outline" data-top>回到顶部</button><button class="primary" data-test>' +action+'</button></div>';
    applyMask();
  }
  function search(){
    const q=normalize($('pair-search').value);
    const hits=!q?studyGroups():groups.filter(g=>[g.main,...g.items].some(x=>normalize(x.word+' '+x.zh).includes(q)));
    if(q)hits.sort((a,b)=>Number([b.main,...b.items].some(x=>normalize(x.word)===q))-Number([a.main,...a.items].some(x=>normalize(x.word)===q)));
    $('pair-found').hidden=!q;
    $('pair-found').firstChild.textContent=hits.length?'全书找到 '+hits.length+' 个主词，按原组展示对应表达。':'没找到对应词，试试更短的拼写。';
    $('pair-cards').innerHTML=hits.map(card).join('');
    $('pair-test').hidden=!!q;
    $('pair-panel').querySelector('[data-test]').hidden=!!q;
    applyMask();
    window.scrollTo(0,0);
  }
  function target(id){
    const e=entries.get(id);
    return dir==='back'?e.g.main:e.item;
  }
  function prompt(id){
    const {g,item}=entries.get(id),w=target(id);
    const cue=dir==='forward'?g.word:dir==='en'?w.zh:item.word;
    const ambiguous=dir==='forward' && g.items.some(x=>x!==w && x.zh===w.zh && x.word[0]===w.word[0]);
    const first=w.word.slice(0,ambiguous?2:1).toLowerCase()+'…';
    const tip=dir==='cn'?'':dir==='en'?first:item.rel+' · '+w.zh+' · '+first;
    return '<div><strong>'+esc(cue)+'</strong>'+(tip?'<small>'+esc(tip)+'</small>':'')+'</div>';
  }
  function result(id,value){
    const w=target(id),{g,item}=entries.get(id),mark=state.marks[id];
    if(!present(value))return '<div class="rw-skipped">本次未答</div>';
    const text=dir==='cn'?w.zh:w.word+' · '+w.zh;
    return '<div class="rw-response"><div class="rw-mark '+mark+'">'+labels[mark]+'　'+esc(value??'不会')+
      '</div><div class="rw-ref">参考　'+esc(text)+'</div><details><summary>同组对照 · '+esc(g.word)+
      '</summary><p><b>'+esc(g.word)+'</b>　'+esc(g.main.zh)+'</p>'+studyLine(g,item)+'</details></div>'+
      '<div class="rw-self">'+(mark!=='ok' && value!==null?'<button data-mark="ok">也对</button>':'')+
      (mark!=='bad'?'<button data-mark="bad">需复习</button>':'')+'</div>';
  }
  function row(id,k){
    const val=state.answers[k],n=k+1,cn=dir==='cn';
    const answer=state.done?result(id,val):
      '<input id="pair-input-'+k+'" data-input="'+k+'" lang="'+(cn?'zh-CN':'en')+'" aria-label="第 '+n+' 题，填写'+(cn?'中文':'英文')+
      '" autocorrect="off" autocomplete="off" spellcheck="false" autocapitalize="none" maxlength="200" enterkeyhint="next" value="'+
      esc(val??'')+'" '+(val===null?'disabled placeholder="已标不会"':'')+'><button class="rw-forget" aria-pressed="'+
      (val===null)+'">'+(val===null?'撤销':'不会')+'</button>';
    return '<div class="rw-row" data-k="'+k+'"><div class="rw-question"><span>'+n+'</span>'+prompt(id)+'</div>'+answer+'</div>';
  }
  function missed(){return state.order.filter(id=>['bad','check'].includes(state.marks[id]));}
  function skipped(){return state.order.slice(0,state.end).filter(id=>!state.marks[id]);}
  function meter(){
    const t=state,n=t.ids.length,entered=t.answers.filter(present).length;
    const count=m=>t.ids.filter((id,i)=>present(t.answers[i]) && t.marks[id]===m).length;
    $('pair-meter').textContent=t.done?'答对 '+count('ok')+' · 需复习 '+count('bad')+' · 待核对 '+count('check')+
      (n>entered?' · 跳过 '+(n-entered):''):'已答 '+entered+' / '+n;
    $('pair-bar').style.width=(100*entered/n)+'%';
    $('pair-grade').hidden=t.done;$('pair-grade').disabled=!entered;
    $('pair-more').hidden=!t.done || t.end===t.order.length;
    for(const [btn,txt,total] of [['pair-misses','重练错词与待核',missed().length],['pair-skip','继续未答',skipped().length]]){
      $(btn).hidden=!t.done || !total;
      $(btn).textContent=txt+' '+total;
    }
    $('pair-reset').textContent=t.done && t.end===t.order.length?'新一轮乱序':'重新打乱';
    $('pair-reset').className=t.done && t.end===t.order.length?'primary':'outline';
    $('rw-label').textContent=(t.review?'复练 '+n+' 题':'第 '+(t.end-n+1)+'–'+t.end+' 题')+' / 共 '+t.order.length+' 题　有记录 '+Object.keys(t.marks).length+' 题';
  }
  function quiz(gs){
    const saved=Progress.get(key());
    if(saved && valid(key(),saved))state=saved;
    else {fresh();Progress.put(key(),state);}
    $('rw-title').textContent='考点乱序测试';
    $('pair-panel').innerHTML='<div class="pair-setup"><div id="pair-dir" class="rw-switch" role="group" aria-label="测试方向">'+
      Object.entries(modes).map(([d,label])=>'<button data-dir="'+d+'" aria-pressed="'+(d===dir)+'">'+label+'</button>').join('')+
      '</div><label class="pair-scope">范围<select id="pair-scope" aria-label="测试范围"></select></label></div>'+
      '<div class="rw-head"><div id="pair-meter" role="status"></div><div class="rw-actions">'+
      '<button id="pair-reset" class="outline">重新打乱</button><button id="pair-misses" class="outline"></button>'+
      '<button id="pair-skip" class="outline"></button><button id="pair-grade" class="primary">批改</button>'+
      '<button id="pair-more" class="primary">下一轮</button></div></div><div class="progress"><div id="pair-bar"></div></div>'+
      '<p class="pair-tip">'+(state.done?'点「同组对照」看全部关联。其他合理答案可标「也对」。错词和待核对项可以一起重练。':
        hints[dir]+' 回车切到下一题，留空可补答。关联和辨析按书中对应关系考查。')+'</p>'+
      '<div id="pair-rows" class="'+(state.done?'reviewed':'')+'">'+state.ids.map(row).join('')+'</div>';
    $('pair-scope').replaceChildren(new Option('第 '+(page+1)+' 组全部','g'+page),...tierOptions(),new Option('全书混抽','all'),
      ...gs.map(g=>new Option('只测 '+g.word,'h'+g.i)));
    $('pair-scope').value=scope;
    meter();
  }
  function render(p,view){
    page=p;
    const s=Progress.get(settings);
    if(s && valid(settings,s)){dir=s.dir;scope=s.page===p?s.scope:'g'+page;}
    else scope='g'+page;
    mountPicker();
    if(view==='study')study(studyGroups());
    else quiz(group(page));
  }
  function grade(){
    if(state.done || !state.answers.some(present))return;
    const asEnglish=s=>s.replace(/(?:\.{2,}|…+|⋯+)/g,' ').trim();
    state.ids.forEach((id,k)=>{
      const value=state.answers[k];
      if(!present(value))return;
      const w=target(id);
      if(dir==='cn')state.marks[id]=Writing.match(w,value,'cn');
      else state.marks[id]=Writing.match({...w,word:asEnglish(w.word)},value===null?null:asEnglish(value),'en');
    });
    state.done=true;
  }
  function change(s,d){
    scope=s;dir=d;
    if(isTier(s))page=tierPage(s);
    remember();changeView('quiz',page);
  }
  function onClick(e){
    const btn=e.target.closest('button');
    if(!btn)return;
    const data=btn.dataset,card=btn.closest('.pair-card'),node=btn.closest('.rw-row');
    if(data.mask){mask=data.mask;applyMask();return;}
    if(data.top!=null)return window.scrollTo(0,0);
    if(data.clear!=null){$('pair-search').value='';search();return;}
    if(data.focus!=null){
      page=Math.floor(Number(data.focus)/size);
      scope='h'+data.focus;dir='forward';remember();changeView('quiz',page);return;
    }
    if(data.test!=null || btn.id==='pair-test')return change(isTier(scope)?scope:'g'+page,dir);
    if(card){
      const shown=card.querySelector('[data-reveal]').getAttribute('aria-expanded')==='true';
      maskCard(card,shown?(mask==='zh'?'zh':'terms'):'show');
      return;
    }
    if(data.dir)return change(scope,data.dir);
    if(node){
      const k=Number(node.dataset.k),id=state.ids[k];
      if(data.mark && state.done)state.marks[id]=data.mark;
      else if(!state.done && btn.classList.contains('rw-forget'))state.answers[k]=state.answers[k]===null?'':null;
      else return;
      save();node.outerHTML=row(id,k);meter();return;
    }
    switch(btn.id){
      case 'pair-grade':grade();break;
      case 'pair-more':advance();break;
      case 'pair-reset':
        if(!state.done && state.answers.some(present) && !confirm('重新打乱会替换这次未批改的作答，继续吗？'))return;
        {const old=state;fresh(old.ids);state.marks=old.marks;}
        break;
      case 'pair-misses':task(shuffle(missed()).slice(0,batch),true);break;
      case 'pair-skip':task(shuffle(skipped()).slice(0,batch),true);break;
      default:return;
    }
    save();quiz(group(page));window.scrollTo(0,0);
  }
  function bind(switchView){
    changeView=switchView;
    const panel=$('pair-panel');
    panel.onclick=onClick;
    panel.onchange=e=>{if(e.target.id==='pair-scope')change(e.target.value,dir);};
    panel.oninput=e=>{
      if(e.target.id==='pair-search'){search();return;}
      if(!e.target.matches('[data-input]'))return;
      state.answers[Number(e.target.dataset.input)]=e.target.value;save();meter();
    };
    panel.onkeydown=e=>{
      if(e.key!=='Enter' || e.isComposing || e.keyCode===229 || !e.target.matches('[data-input]'))return;
      e.preventDefault();
      const next=[...panel.querySelectorAll('input:enabled')].find(el=>Number(el.dataset.input)>Number(e.target.dataset.input));
      (next||$('pair-grade')).focus();
    };
  }
  return {prefix,size,render,bind,valid,open,step,selectTier};
})();
