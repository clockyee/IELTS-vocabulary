(() => {
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=t=>[Math.floor(t/60),Math.floor(t%60)].map(v=>String(v).padStart(2,'0')).join(':');
const btn=(act,label,cl='',disabled=false)=>'<button data-act="'+act+'" class="'+cl+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
const active=b=>b?'active':'';
const prefix='ielts.listen.v1.';
const builtIn=$('lesson-data');
const words=createListeningNotebook({$,esc,fmt,lesson:()=>data,message,stop,match:correct});
const demoZh=['午饭后，我沿海边散了个步。','风比我预想的还要大。','等我走到灯塔时，云已经散了。','我坐在长椅上，看着渔船进港。','回家的路上，我停下来买了点面包。'];
const demoPhrases=[{'went for a walk':'去散步','along the coast':'沿着海岸','coast':'海岸'},{'stronger than':'比……更强','expected':'预料'},{'by the time':'到……的时候','lighthouse':'灯塔','cleared':'消散了'},{'sat on a bench':'坐在长椅上','fishing boats':'渔船','come in':'进港'},{'on my way home':'回家途中','pick up':'顺便买','pick up some bread':'顺便买些面包'}];
const sample={title:'A walk by the sea',id:'demo',questions:[],parts:[{name:'A walk by the sea',lines:[
'I went for a walk along the coast after lunch.',
'The wind was stronger than I expected.',
'By the time I reached the lighthouse, the clouds had cleared.',
'I sat on a bench and watched the fishing boats come in.',
'On my way home, I stopped to pick up some bread.'
].map((text,i)=>({text,zh:demoZh[i],gloss:demoPhrases[i],a:i*6,b:i*6+6,who:'English'}))}]};
let data,qs,parts,st,mode,num,part,idx,graded,shown=false,one=false,rate=1,reps=1,loops=0;
let msgTimer;
function message(note){
 $('toast').textContent=note;$('toast').hidden=false;clearTimeout(msgTimer);
 msgTimer=setTimeout(()=>$('toast').hidden=true,3500);
}
const lineId=()=>part+'-'+idx;
const allCount=()=>parts.reduce((v,p)=>v+p.lines.length,0);
function save(){
 Object.assign(st,{mode,num,part,idx,rate,reps});
 try{localStorage.setItem(prefix+data.id,JSON.stringify(st));$('saved').textContent='进度已保存在此浏览器'}
 catch{$('saved').textContent='本机存储不可用，本次进度暂存于当前页面'}
}
function start(lesson){
 if(words.visible())words.close();stop();release();
 data=lesson;parts=data.parts;qs=data.questions;
 earItems=buildEarItems();
 let prev={};
 try{prev=JSON.parse(localStorage.getItem(prefix+data.id))||{}}catch{}
 st=Object.assign({marks:{},attempt:{},dict:{},draft:{},only:qs.some(q=>!q.ok),stars:false},prev);
 num=qs[st.num]?st.num:Math.max(0,qs.findIndex(q=>!q.ok));
 mode=qs.length&&['q','d','r'].includes(st.mode)?st.mode:qs.length?'q':'d';
 part=parts[st.part]?st.part:0;idx=parts[part].lines[st.idx]?st.idx:0;
 rate=st.rate||1;reps=st.reps||1;shown=graded=one=false;
 if(location.hash==='#chunks'||st.mode==='f')chooseEar(true);
 else if(mode==='q')locate();
 document.title=data.title+' · IELTS Listening';
 $('intro').innerHTML=data===sample?'<div class="row"><div><h2>逐句听写，听完自动停</h2><p>试做 4 道 Part 3 意群题，或听写海边散步的 5 句话。要听自己的原声，选择本机精听文件即可。</p></div>'+btn('load','选择精听文件','primary')+'</div>':'';
 $('eyebrow').textContent=data===sample?'示例练习  /  设备朗读':qs.length?'听力复盘  /  '+parts.length+' PARTS  ·  '+allCount()+' 句':'本机录音  /  逐句听写';
 $('heading').textContent=data.title;
 render();
}
function locate(){part=qs[num].p;idx=qs[num].l}
const questionList=()=>qs.map((q,i)=>i).filter(i=>!st.only||!qs[i].ok);
const marked=()=>Object.keys(st.marks).filter(k=>st.marks[k]).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
function updateHeader(){
 if(data===sample){
  $('heading').textContent=part===1?'校园调研 · Part 3':'A walk by the sea';
  $('intro').querySelector('h2').textContent=mode==='f'?'先抓动作和原因，再回到原速':'逐句听写，听完自动停';
 }
 if(mode!=='f'&&location.hash==='#chunks'){
  try{history.replaceState(null,'',location.pathname+location.search)}catch{}
 }

 const metric=(n,s)=>'<div class="metric"><strong>'+n+'</strong>'+s+'</div>';
 $('numbers').innerHTML=(qs.length?metric(qs.filter(q=>q.ok).length+' / '+qs.length,'首答')+metric(Object.keys(st.attempt).length,'已复听'):'')+metric(Object.keys(st.dict).length+' / '+allCount(),'已听写');
 $('tabs').innerHTML=(qs.length?btn('mode-q','重听答题',active(mode==='q')):'')+btn('mode-d','逐句听写',active(mode==='d'))+(qs.length?btn('mode-r','答题对照',active(mode==='r')):'')+btn('mode-f','意群训练',active(mode==='f'))+'<button id="wordTab">错词集 '+words.count()+'</button>';
 $('wordTab').onclick=words.open;
}
function side(){
 const el=$('side');
 if(mode!=='d'){
  const count=qs.filter(q=>!q.ok).length;
  el.innerHTML='<div class="seg">'+btn('wrong','错题 '+count,active(st.only),!count)+btn('all','全部 '+qs.length,active(!st.only))+'</div><div class="qparts">'+parts.map((p,i)=>{
   let here=qs.filter(q=>q.p===i);
   let buttons=questionList().filter(n=>qs[n].p===i).map(n=>btn('q'+n,n+1,[active(n===num&&mode==='q'),qs[n].ok?'':'wrong',st.attempt[n]?'done':''].join(' '))).join('');
   return buttons?'<div class="part"><div class="row">Part '+(i+1)+'<small>'+here.filter(q=>q.ok).length+' / '+here.length+'</small></div><div class="grid">'+buttons+'</div></div>':'';
  }).join('')+'</div><div class="minor">浅橙为首答错题，绿点为已核对。<br>点击题号可直接重听。</div>';
 }else{
  let stars=marked();
  const keys=st.stars?stars:parts[part].lines.map((l,i)=>part+'-'+i);
  el.innerHTML='<div class="seg">'+btn('allLines','全部句子',active(!st.stars))+btn('stars','稍后练 '+stars.length,active(st.stars),!stars.length)+'</div><div class="sep"></div>'+
   (st.stars?'':'<select id="part" aria-label="选择录音">'+parts.map((p,i)=>'<option value="'+i+'" '+(i===part?'selected':'')+'>Part '+(i+1)+' · '+esc(p.name)+'</option>').join('')+'</select>')+
   '<div class="grid linegrid">'+keys.map(k=>{let [p,i]=k.split('-').map(Number);return btn('l'+k,(st.stars?(p+1)+'·':'')+(i+1),[active(k===lineId()),st.dict[k]?'done':'',st.marks[k]?'wrong':''].join(' '))}).join('')+'</div><div class="minor">绿点为已核对，浅橙为稍后练。<br>点句号播放，句末自动停。</div>';
  if($('part'))$('part').onchange=e=>goLine(+e.target.value,0,false);
 }
 centerCurrent();
}
function centerCurrent(){
 const el=$('side'),cur=el.querySelector('.grid .active');
 if(cur){
  const box=el.querySelector('.qparts,.linegrid'),r=cur.getBoundingClientRect(),b=box.getBoundingClientRect();
  if(r.right>b.right||r.left<b.left)box.scrollLeft+=r.left-b.left-b.width/2+r.width/2;
  if(r.bottom>b.bottom||r.top<b.top)box.scrollTop+=r.top-b.top-b.height/2;
 }
}
const getLine=()=>parts[part].lines[idx];
const bounds=()=>mode==='q'&&!one?[Math.max(idx-2,0),Math.min(idx+2,parts[part].lines.length-1)]:[idx,idx];
function ranges(){
 const [a,b]=bounds(), result=[];
 for(let i=a;i<=b;i++){
  const l=parts[part].lines[i],last=result.at(-1);
  if(last&&l.a-last.b<6)last.b=Math.max(last.b,l.b);
  else result.push({a:l.a,b:l.b});
 }
 return result;
}
const total=rs=>rs.reduce((s,r)=>s+r.b-r.a,0);
const where=(i)=>data===sample?'设备朗读':fmt(parts[part].lines[i].a);
function player(){
 const [a,b]=bounds(),rs=ranges(),recorded=data!==sample;
 const label=mode==='q'?(one?'定位句':'前 '+(idx-a)+' 句 + 定位句 + 后 '+(b-idx)+' 句'):'第 '+(idx+1)+' 句 · '+esc(getLine().who||'原声');
 const controls='<div class="flex">'+btn('play','▶　播放','play','')+(recorded?btn('back','↶ 2 秒'):'')+btn('again','从头听')+'</div>';
 return '<div class="player"><div class="row"><strong>'+label+'</strong><span class="clock" id="clock">'+(recorded?fmt(rs[0].a)+' – '+fmt(rs.at(-1).b):'英语朗读')+'</span></div>'+
 (recorded?'<canvas id="wave" height="60" aria-label="点击进度条跳转"></canvas>':'<div style="height:14px"></div>')+
 '<div class="row">'+controls+'<div class="flex"><select id="rate" aria-label="播放速度">'+[.65,.75,.85,1,1.15,1.25].map(v=>'<option '+(v===rate?'selected':'')+' value="'+v+'">'+(v===1?'1.0':v)+'×</option>').join('')+'</select>'+
 '<select id="reps" aria-label="循环次数">'+[1,2,3,5,0].map(v=>'<option '+(v===reps?'selected':'')+' value="'+v+'">'+(v===0?'循环':v===1?'单次':v+' 遍')+'</option>').join('')+'</select></div></div></div>';
}
function scoreCard(){
 let q=qs[num],r=st.attempt[num];
 return '<div class="result"><div class="row"><strong class="'+(r.ok?'ok':'miss')+'">'+(r.ok?'这次答对了':r.text?'再听一次':'已查看答案')+'</strong><small>首答　'+esc(q.mine||'未填')+'　·　'+(q.ok?'正确':'错误')+'</small></div>'+
 '<p>参考答案　<strong class="ok">'+esc(q.answer)+'</strong></p>'+words.result(part,idx)+'<p><b>'+esc(q.tag)+'</b>　'+esc(q.note)+'</p>'+
 '<div class="flex">'+btn('listenTarget','只听定位句','soft')+(Number.isInteger(q.compare)?btn('c'+q.compare,'重听易混句'):'')+btn('dictate','听写本句')+btn('redo','再答一次')+'</div></div>';
}
function context(){
 const lines=parts[part].lines;
 return '<div class="card"><div class="row"><h2>对照原文</h2>'+btn('before','从前两句听写','link')+'</div><p class="minor">点击任一句单独重播</p>'+lines.map((l,i)=>Math.abs(i-idx)<=2?btn('c'+i,'<strong>▶ '+fmt(l.a)+'</strong><span><small>'+esc(l.who)+'　'+(i===idx?'定位句':'')+'</small>'+esc(l.text)+'</span>','context '+active(i===idx)):'').join('')+'</div>';
}
const qKey=()=>mode==='q'?'q'+num:'d'+lineId();
function field(){
 const val=esc(st.draft[qKey()]||''),attrs='id="answer" spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off" lang="en" aria-label="输入你的答案"';
 return '<div class="field">'+(mode==='q'?'<input '+attrs+' maxlength="200" placeholder="写下你听到的答案" value="'+val+'">':'<textarea '+attrs+' rows="3" maxlength="1600" placeholder="听完写下整句，没听清的地方用 _ 占位">'+val+'</textarea>')+btn('check',graded?'重新核对':'核对','primary')+'</div>'+
 '<div class="row"><small>'+(graded?'Enter 进入下一项':'Ctrl / ⌘ + Enter 重播 · Enter 核对')+'</small>'+(graded?'':btn('reveal',mode==='q'?'查看答案':'查看原文','link'))+'</div>';
}
function question(){
 const q=qs[num],l=getLine();
 return '<div class="card"><div class="row"><div class="crumb">Q'+(num+1)+'<span>/</span>Part '+(part+1)+' · '+esc(parts[part].name)+'</div>'+(q.page?btn('paper','原题 ↗','link'):'')+'</div>'+
 '<h2 class="prompt" lang="en">'+esc(q.prompt)+'</h2><div class="rule">'+esc(q.rule)+'</div>'+
 (q.map?'<img id="map" data-act="paper" class="map" alt="题目地图">':'')+
 (q.options?.length?'<div class="choices">'+q.options.map((v,i)=>{const c=String.fromCharCode(65+i);return btn('opt'+c,'<b>'+c+'</b><span>'+esc(v)+'</span>','choice '+active((st.draft[qKey()]||'').toUpperCase()===c))}).join('')+'</div>':'')+
 '<div class="row"><div class="seg">'+btn('wide','听前后文',active(!one))+btn('single','只听定位句',active(one))+'</div><div class="flex">'+btn('before','从前两句听写','link')+btn('dictate','听写本句 →','link')+'</div></div>'+player()+field()+(graded?scoreCard():'')+
 nav()+'</div>'+(graded?context():'');
}
function nav(){
 const d=mode==='d',i=d?(st.stars?marked().indexOf(lineId()):idx):questionList().indexOf(num),n=d?(st.stars?marked().length:parts[part].lines.length):questionList().length;
 return '<div class="row actions">'+btn('prev',d?'← 上一句':'← 上一题','',i<1)+(d&&qs.length?btn('backQ','回到 Q'+(num+1),'link'):!d?'<small>'+(i+1)+' / '+n+'</small>':'')+btn('next',d?'下一句 →':'下一题 →','soft',i>=n-1)+'</div>';
}
function dictation(){
 const p=parts[part],r=st.dict[lineId()],target=qs.findIndex(q=>q.p===part&&q.l===idx);
 const ref=qs[num],near=ref?.p===part&&Math.abs(idx-ref.l)<=2;
 const hint=near?'Q'+(num+1)+' · '+(idx===ref.l?'定位句':(idx<ref.l?'前':'后')+Math.abs(idx-ref.l)+' 句')+'　':'';
 return '<div class="card"><div class="row"><div class="crumb">Part '+(part+1)+'<span>/</span>第 '+(idx+1)+' 句，共 '+p.lines.length+' 句</div>'+btn('star',st.marks[lineId()]?'★ 已标记':'☆ 稍后练','link')+'</div>'+
 '<h2 class="prompt">'+esc(p.name)+(target>=0&&!near?' · Q'+(target+1)+' 定位句':'')+'</h2><p class="minor"><b>'+hint+'</b>听一句，写一句。核对后按 Enter 播放下一句。</p>'+player()+field()+
 (graded?'<div class="result"><div class="row"><strong>逐词核对</strong>'+btn('redo','重写','link')+'</div>'+diff(r.text,getLine().text)+words.result(part,idx)+'<div class="flex">'+btn('again','原句重播','soft')+btn('normal','原速跟读')+'</div></div>':'')+nav()+'</div>';
}
function review(){
 return '<div class="card"><div class="row"><h2>首答记录</h2>'+btn('toggle',shown?'隐藏答案':'展开答案与错因','soft')+'</div><p class="minor">点击题号回到原声。二答不改变首答分数。</p><div class="scroll"><table><thead><tr><th>题号</th><th>首答</th><th>参考答案</th><th>二答</th><th>考点</th><th>定位</th></tr></thead><tbody>'+
 questionList().map(i=>{let q=qs[i],r=st.attempt[i];return '<tr><td>'+btn('q'+i,'Q'+(i+1),'link')+'</td><td class="'+(q.ok?'ok':'miss')+'">'+(q.ok?'✓ ':'× ')+esc(q.mine||'未填')+'</td><td>'+(shown?esc(q.answer):'•••')+'</td><td>'+(r?esc(r.text||'已查看'):'—')+'</td><td>'+(shown?esc(q.tag):'—')+'</td><td>'+fmt(parts[q.p].lines[q.l].a)+'</td></tr>'}).join('')+'</tbody></table></div></div>';
}
// Original practice material. The sample uses device speech, never an imported recording.
const campus=[
 ["I thought we could interview everyone in the lab, but actually we only need the team leaders.",
  "我本想采访实验室所有人，不过其实我们只需要采访各组负责人。","only need the team leaders","只需要各组负责人",
  "他们最后打算采访谁？",["实验室的所有人","各组负责人","刚入组的学生"],1,"I thought 引出原来的想法。听到 but actually 后，跟住 only need 后面的人。"],
 ["Even though the survey was short, hardly anyone replied because the link had expired.",
  "虽然问卷很短，链接却已失效，所以几乎没人回复。","the link had expired","链接已失效",
  "为什么几乎没人回复问卷？",["问卷太长","调查时间太短","链接已失效"],2,"先放过 even though 引出的背景。because 后面的整组词才解释原因。"],
 ["So we asked the tutors to share a new link, which doubled the response rate.",
  "于是我们请导师转发新链接，回复率提高到原来的两倍。","share a new link","转发新链接",
  "他们请导师做了什么？",["转发新链接","把调查时间延长一倍","替学生填写问卷"],0,"先抓 asked 谁、to 做什么。which 后面是结果，别用结果代替动作。"],
 ["For the next round, let's recruit students with some experience of fieldwork.",
  "下一轮，咱们招一些有实地调查经验的学生吧。","some experience of fieldwork","一些实地调查经验",
  "下一轮招募学生有什么要求？",["有过实地调查经验","能带领其他学生","从未参加过调研"],0,"students 只说了招谁。继续听 with 后面的限制条件，别太早落笔。"]
];
sample.parts.push({name:'Part 3 专项 · 校园调研',lines:campus.map(([text,zh,chunk,meaning],i)=>({
 text,zh,gloss:{[chunk]:meaning},a:i*9,b:i*9+9,who:'English'
}))});
const earTokens=text=>Array.from(text.matchAll(/[a-zA-Z0-9]+(?:[’'][a-zA-Z0-9]+|,(?=\d)\d+)*/g));
function demoItems(){
 return campus.map(([text,,phrase,,prompt,options,answer,tip],i)=>{
  const first=earTokens(text.slice(0,text.indexOf(phrase))).length;
  return {id:i,key:'demo-'+i,p:1,l:i,ear:{first,last:first+earTokens(phrase).length-1,prompt,options,answer,tip}};
 })
}
// Match listening cues inside an older local import without copying its transcript to the site.
function cueExercise(l){
 const ts=earTokens(l.text),at=w=>ts.findIndex(x=>x[0].toLowerCase()===w);
 const drill=(first,last,prompt,options,answer,tip)=>({first,last,prompt,options,answer,tip});
 if(/^but actually\b/i.test(l.text)&&at('profitable')>1)
  return drill(0,1,'听到这里，导师接下来在做什么？',['重复前面的判断','修正讨论的重点','结束讨论'],1,'先抓转折。听见 but actually，暂时放下之前的推测，等导师讲完关键条件。');
 if(/^even though\b/i.test(l.text)&&at('because')>0&&at('ignored')>at('because')&&at('customers')>at('ignored'))
  return drill(at('ignored'),at('customers'),'推广效果差的原因是什么？',['忽略当地顾客的需求','品牌形象变差','产品没达到标准'],0,'让步部分说的是已经做好的事。because 后面才是原因。');
 if(at('negotiating')>=0&&at('distributors')>at('negotiating')&&at('prices')>0)
  return drill(at('negotiating'),at('distributors'),'他们采取了什么行动？',['减少雇员人数','更换供货商','与经销商谈价'],2,'先复述动作和对象，再听后面的成本变化。');
 if(at('recruiting')>=0&&at('experienced')>at('recruiting')&&at('staff')>at('experienced'))
  return drill(at('recruiting'),at('staff'),'他们开始如何调整人员？',['频繁换人','招聘经验更丰富的人','扩大培训规模'],1,'先听动作，继续听修饰人员的词。');
}
// With no authored question, use the learner's own caption for a blind repeat and self-check.
let earItems=[],earAt=0;
function buildEarItems(){
 if(data===sample)return demoItems();
 const set=qs.flatMap((q,id)=>{
  const ear=q.ear||cueExercise(parts[q.p].lines[q.l]);
  return ear?[{id,key:id,p:q.p,l:q.l,ear,question:true}]:[];
 });
 if(set.length)return set;
 return parts.flatMap((p,k)=>p.lines.map((l,i)=>({p:k,l:i,key:'line-'+k+'-'+i})))
  .map((item,id)=>({...item,id}));
}
function chooseEar(resume=false){
 const prev=earItems.find(x=>x.key===st.lastEar);
 const next=earItems.find(x=>st.ear?.[x.key]==null);
 const here=earItems.find(x=>x.p===part&&x.l===idx);
 const target=(resume&&prev)||(!earItems[0].ear&&here)||next||prev||earItems[0];
 setEar(target)
}
function setEar(item){
 earAt=earItems.indexOf(item);st.lastEar=item.key;
 mode='f';part=item.p;idx=item.l;if(item.question)num=item.id;
 graded=shown=false;one=true
}
function goEar(id){
 const item=earItems.find(x=>x.id===id);if(!item)return;
 stop();setEar(item);render();topCard()
}
function earSide(){
 const current=earItems[earAt],fixed=!!current.ear;
 const done=x=>st.ear?.[x.key]!=null;
 const rows=earItems.length<=30?earItems:earItems.slice(Math.max(0,earAt-6),earAt+7);
 const nav=rows.map(x=>btn('ear-'+x.id,(x.question?'Q'+(x.id+1):fixed?'第 '+(x.l+1)+' 句':(x.p+1)+'·'+(x.l+1))+(done(x)?' ✓':''),x===current?'primary':'')).join('');
 $('side').innerHTML=`<div class="row"><h3>先听意思</h3><small>已练 ${earItems.filter(done).length} / ${earItems.length}</small></div>
  <div class="flex earNav">${nav}</div><p class="minor">${fixed?'先选意思，再听一遍原速。这里的选择不影响听写或首答成绩。':'先用中文复述，再看原文自查。选中听不清的词组，可以调节片段、加入错词集。'}</p>`
}
function earFocus(line,r){
 const ts=earTokens(line.text);
 if(!ts.length)return {a:line.a,b:line.b,phrase:line.text};
 let first=r?.first,last=r?.last;
 if(first==null||!ts[first]||!ts[last]){
  // Prefer a complete clause; a short caption may already be one meaning unit.
  const cue=ts.findIndex((m,i)=>i>0&&i+2<ts.length&&/^(but|because|instead|so|which|although|however|until|unless)$/i.test(m[0]));
  const split=ts.findIndex((m,i)=>i>0&&i+2<ts.length&&/[,;:—]/.test(line.text.slice(ts[i-1].index+ts[i-1][0].length,m.index)));
  first=cue>0?cue:split>0?split:0;last=ts.length-1;
  for(let i=first+2;i<ts.length-1;i++){
   if(/[,;:.!?—]/.test(line.text.slice(ts[i].index+ts[i][0].length,ts[i+1].index))){last=i;break}
  }
 }
 const lo=ts[first].index,hi=ts[last].index+ts[last][0].length;
 const position=i=>line.a+(line.b-line.a)*i/line.text.length;
 const exact=line.times?.length===ts.length;
 return {first,last,phrase:line.text.slice(lo,hi),exact,
  a:Math.max(line.a,exact?line.times[first][0]-.055:position(lo)-.18),
  b:Math.min(line.b,exact?line.times[last][1]+.065:position(hi)+.18)}
}
function earCard(){
 const current=earItems[earAt],r=current.ear,line=getLine(),focus=earFocus(line,r),s=st.ear?.[current.key];
 const first=Math.max(0,idx-2),lines=parts[part].lines.slice(first,idx+1);
 const cap=data===sample?'Part 3 示例 · 设备朗读':('Part '+(part+1)+'　/　'+(current.question?'Q'+(num+1):'第 '+(idx+1)+' 句'));
 const card=$('practice'),next=earItems[(earAt+1)%earItems.length];
 const answer=r?`<strong class="${s===r.answer?'ok':'miss'}">${s===r.answer?'听懂了':'再听一次，重点是'} · ${esc(r.options[r.answer])}</strong><p>${esc(r.tip)}</p>`:
  `<div class="flex">${btn('earPick1','听懂了',s===1?'primary':'')}${btn('earPick0','还要练',s===0?'soft':'')}</div>`;
 card.innerHTML=`<div class="card earCard"><div class="row"><div class="crumb">${cap}　·　${earAt+1} / ${earItems.length}</div>${current.question?btn('backQ','回原题','link'):btn('mode-d','听写本句','link')}</div>
  <h2>${esc(r?.prompt||'这一句在说什么？')}</h2><p class="minor">先听上下文，用几个字复述。没抓住就单听短语，再回到原速。</p>
  <div class="player earPlay"><div class="flex">${btn('play','▶　听上下文','play')}${btn('earSlice','只听短语')}${btn('earSlow','短语 0.8×')}${btn('normal','原速整句')}</div>
  ${data!==sample&&!focus.exact?'<small>此材料只有句级时间，短语范围为估算。核对后可以调整起止位置。</small>':''}</div>
  ${r?'<div class="earChoices">'+r.options.map((text,k)=>btn('earPick'+k,esc(text),graded&&s===k?'soft':'',graded)).join('')+'</div>':(!graded?btn('earReveal','我复述完了，核对原文','soft'):'')}
  ${graded?`<div class="result">${answer}${words.result(part,idx)}</div>`:''}
  <div class="row actions">${btn('ear-'+current.id,'重新盲听')}${btn('ear-'+next.id,earAt===earItems.length-1?'再来一轮':'下一句 →','soft')}</div></div>`;
 card.querySelector('.play').onclick=e=>{
  e.stopPropagation();if(running)return stop();
  play(0,lines.map(l=>({a:l.a,b:l.b})),1,true,lines.map(l=>l.text).join(' '));
 };
 for(const [action,speed] of [['earSlice',1],['earSlow',.8]]){
  card.querySelector('[data-act='+action+']').onclick=e=>{e.stopPropagation();play(0,[focus],speed,true,focus.phrase)}
 }
 words.bind();
 if(graded&&focus.first!=null)card.querySelector('.collector').selectRange(focus.first,focus.last)
}
function render(){
 updateHeader();
 if(mode==='f'){earSide();earCard();save();return}
 side();
 $('practice').innerHTML=mode==='q'?question():mode==='r'?review():dictation();
 words.bind();
 if($('map'))$('map').src=data.pages.map||data.pages[qs[num].page];
 if($('wave')){$('wave').onclick=e=>{let box=e.currentTarget.getBoundingClientRect();play((e.clientX-box.left)/box.width*total(selected||ranges()),selected)};paint()}
 if($('answer')){
  $('answer').oninput=()=>{st.draft[qKey()]=$('answer').value;graded=false;save();markChoice()};
  $('rate').onchange=e=>{rate=+e.target.value;audio.playbackRate=rate;if(running&&data===sample)play();save()};
  $('reps').onchange=e=>{reps=+e.target.value;loops=0;save()};
 }
 save();
}
function markChoice(){document.querySelectorAll('.choice').forEach(b=>b.classList.toggle('active',b.dataset.act.slice(3)===$('answer').value.trim().toUpperCase()))}

// Normalise common number spellings, then align words by edit distance.
function norm(s){
 return s.toLowerCase().replace(/[’']/g,'').replace(/(\d),(?=\d{3}\b)/g,'$1')
 .replace(/\b(fifteen|twelve|ten)[ -]thousand\b/g,(_,n)=>({fifteen:15000,twelve:12000,ten:10000})[n])
 .replace(/\b(fifty|ten|twelve|three hundred)\b/g,n=>({fifty:50,ten:10,twelve:12,'three hundred':300})[n])
 .replace(/[^a-z0-9_]+/g,' ').trim();
}
function correct(s,key){
 const a=norm(s),b=norm(key);
 return !!b&&(a===b||(/^[a-z]+\d+[a-z]*$/.test(b)&&a.replaceAll(' ','')===b));
}
function diff(text,ref){
 if(!text)return '<p class="minor">先跟读，再点重写独立听写。</p>';
 const a=norm(text).split(' '),b=norm(ref).split(' ');
 if(a.join(' ')===b.join(' ')||(/\d/.test(ref)&&a.join('')===b.join('')))return '<p class="ok">词序和拼写一致，试着跟读一遍。</p>';
 let i=a.length,j=b.length,html=[];
 const cost=Array.from({length:i+1},(_,x)=>Array.from({length:j+1},(_,y)=>x+y));
 for(let x=1;x<=i;x++)for(let y=1;y<=j;y++)cost[x][y]=Math.min(cost[x-1][y]+1,cost[x][y-1]+1,cost[x-1][y-1]+(a[x-1]!==b[y-1]));
 while(i||j){
  const d=cost[i][j];
  if(i&&j&&a[i-1]===b[j-1]){html.unshift(esc(a[--i]));j--}
  else if(i&&j&&d===cost[i-1][j-1]+1){html.unshift('<del>'+esc(a[--i])+'</del> <ins>'+esc(b[--j])+'</ins>')}
  else if(j&&d===cost[i][j-1]+1)html.unshift('<ins>'+esc(b[--j])+'</ins>');
  else html.unshift('<del>'+esc(a[--i])+'</del>');
 }
 return '<div class="diff" lang="en">'+html.join(' ')+'</div><small>删除线为多写或写错，绿色为漏写或应改的词。下方为原文。</small>';
}
const audio=new Audio();
let source=-1,srcUrl='',version=0,running=false,pos=0,frame,timer,selected=null;
const playBtn=()=>document.querySelector('.play');
function release(){
 audio.removeAttribute('src');audio.load();
 if(srcUrl)URL.revokeObjectURL(srcUrl);srcUrl='';source=-1;
}
function setSource(){
 if(part===source)return;
 release();
 const [info,str]=parts[part].audio.split(','),s=atob(str),bytes=new Uint8Array(s.length);
 for(let i=0;i<s.length;i++)bytes[i]=s.charCodeAt(i);
 srcUrl=URL.createObjectURL(new Blob([bytes],{type:info.slice(5).split(';')[0]}));
 audio.src=srcUrl;audio.preload='auto';source=part;
}
function playState(){
 const b=playBtn();if(!b)return;
 if(mode==='f'){b.classList.toggle('stop',running);b.textContent=running?'■　停止':'▶　听上下文';return}
 b.classList.toggle('stop',running);b.textContent=running?(data===sample?'■　停止':'Ⅱ　暂停'):pos>0?'▶　继续':'▶　播放';
}
function stop(reset=true){
 words.halt();
 version++;cancelAnimationFrame(frame);clearTimeout(timer);audio.pause();audio.onended=audio.onloadedmetadata=audio.onerror=null;
 if(running&&data===sample)window.speechSynthesis?.cancel();
 running=false;
 if(reset){pos=0;selected=null}
 playState();
}
function paint(){
 const c=$('wave');if(!c||mode==='r')return;
 const ctx=c.getContext('2d'),dpr=Math.min(window.devicePixelRatio||1,2);
 let w=c.clientWidth,h=c.clientHeight;if(!w||!h)return;
 c.width=Math.round(w*dpr);c.height=h*dpr;ctx.scale(dpr,dpr);
 const rs=selected||ranges(),len=total(rs),lines=parts[part].lines;
 let t=rs[0].a,line=0;
 while(line<lines.length-1&&lines[line].b<t)line++;
 for(let x=1;x<w;x+=4){
  let at=len*x/w;
  for(const r of rs){t=r.a+at;if(t<=r.b)break;at-=r.b-r.a}
  while(line<lines.length-1&&lines[line].b<t)line++;
  const l=lines[line],bar=t<l.a?0:l.peaks?.[Math.max(0,Math.min(119,Math.floor((t-l.a)/(l.b-l.a)*120)))]??18;
  const height=Math.max(3,bar*.009*h);
  ctx.fillStyle=x/w<=pos/len?'#7ef0d0':line===idx?'#b7d4ff':'#6687b6';ctx.fillRect(x,(h-height)/2,2.3,height);
 }
 if(pos>0){ctx.fillStyle='#fff';ctx.fillRect(pos/len*w,0,1.6,h)}
 const now=pos>0?fmt(audio.currentTime):fmt(rs[0].a);
 $('clock').textContent=(running&&reps!==1?'第 '+(loops+1)+' 遍 · ':'')+now+' – '+fmt(rs.at(-1).b);
}
window.addEventListener('resize',()=>{paint();centerCurrent()});
function play(offset=0,custom=null,speed=rate,once=false,spoken=''){
 stop();const token=version;loops=0;
 selected=custom;const rs=selected||ranges(),duration=total(rs);
 pos=Math.max(0,Math.min(offset,duration-.05));running=true;playState();
 function fail(s){if(token!==version)return;stop();message(s)}
 function end(){
  if(version!==token)return;
  audio.pause();pos=0;loops++;
  if(!once&&(!reps||loops<reps))timer=setTimeout(begin,750);
  else {stop();paint()}
 }
 function begin(){
  if(version!==token)return;
  if(data===sample){
   if(!window.speechSynthesis)return fail('当前浏览器没有语音朗读，可导入录音练习。');
   const u=new SpeechSynthesisUtterance(spoken||getLine().text);
   u.lang='en-GB';u.rate=speed*.93;u.onend=end;u.onerror=()=>fail('设备朗读不可用，可切换浏览器或导入练习文件。');
   window.speechSynthesis.speak(u);return;
  }
  try{setSource()}catch{return fail('无法解码音频，请检查文件。')}
  audio.onerror=()=>fail('这段音频无法播放，请检查格式。');
  let ri=0,base=0;
  while(ri<rs.length-1&&pos>=base+rs[ri].b-rs[ri].a){base+=rs[ri].b-rs[ri].a;ri++}
  function segment(){
   if(version!==token)return;
   const r=rs[ri],start=r.a+Math.max(0,pos-base);
   if(start>=audio.duration)return fail('该句超出了录音时长，请检查字幕时间。');
   let last=-1,finished=false;
   function advance(){
    if(finished||token!==version)return;
    finished=true;audio.pause();cancelAnimationFrame(frame);clearTimeout(timer);
    if(++ri===rs.length)end();
    else{base+=r.b-r.a;pos=base;segment()}
   }
   function tick(time){
    if(token!==version||finished)return;
    if(!audio.seeking){
     pos=base+Math.max(0,audio.currentTime-r.a);
     if(audio.currentTime>=r.b-.012)return advance();
     if(time-last>=45){paint();last=time}
    }
    frame=requestAnimationFrame(tick);
   }
   function boundary(){
    if(token!==version||finished)return;
    if(!audio.seeking&&audio.currentTime>=r.b-.012)return advance();
    timer=setTimeout(boundary,Math.max(20,Math.min(600,(r.b-audio.currentTime)*1000/audio.playbackRate)));
   }
   audio.onended=advance;audio.currentTime=start;audio.playbackRate=speed;
   audio.play().then(()=>{if(version===token&&!finished){frame=requestAnimationFrame(tick);boundary()}}).catch(()=>fail('无法播放。请点击播放重试。'));
  }
  if(audio.readyState)segment();else{audio.onloadedmetadata=()=>{audio.onloadedmetadata=null;segment()};audio.playbackRate=speed;audio.load()}
 }
 begin();
}
function focusInput(){
 const el=$('answer');if(el&&matchMedia('(pointer:fine)').matches)el.focus({preventScroll:true});
}
function topCard(){
 if($('practice').getBoundingClientRect().top<0)$('practice').scrollIntoView({block:'start'});
}
function goQ(i){
 stop();mode='q';num=i;locate();one=graded=shown=false;
 if(qs[i].ok)st.only=false;
 render();topCard();
}
function goLine(p,i,autoplay=true){
 stop();mode='d';part=p;idx=i;graded=shown=false;
 if(!st.marks[lineId()])st.stars=false;
 if(st.dict[lineId()]?.text===st.draft[qKey()])delete st.draft[qKey()];
 render();topCard();focusInput();if(autoplay)play();
}
function step(v){
 if(mode==='f'){
  const target=earItems[earAt+v];
  if(target)goEar(target.id);else message('已到本组边界');
  return
 }
 if(mode==='q'){let l=questionList(),n=l[l.indexOf(num)+v];if(n!=null)goQ(n);else message(v>0?'已到本组最后一题':'已到第一题')}
 if(mode==='d'){
  if(st.stars){let ks=marked(),k=ks[ks.indexOf(lineId())+v];if(k)goLine(...k.split('-').map(Number));else message('已到标记列表边界');return}
  if(parts[part].lines[idx+v])goLine(part,idx+v);
  else message(v>0?'本段已结束，可从分段菜单切换录音。':'已到第一句');
 }
}
function check(reveal){
 const text=$('answer').value.trim();
 if(!text&&!reveal){message(mode==='q'?'先写答案，或点「查看答案」。':'先写一句，或点「查看原文」。');$('answer').focus();return}
 stop();
 if(mode==='q')st.attempt[num]={text,ok:correct(text,qs[num].answer)};
 else st.dict[lineId()]={text};
 graded=true;render();focusInput();
 const result=document.querySelector('.result');
 if(result&&result.getBoundingClientRect().bottom>innerHeight)result.scrollIntoView({block:'nearest'});
}
document.addEventListener('click',e=>{
 if(e.target.closest('[data-close]')){e.target.closest('dialog').close();return}
 const a=e.target.closest('[data-act]')?.dataset.act;if(!a)return;
 if(words.visible()&&a.startsWith('mode-'))words.close();
 if(a==='mode-f'){changed=true;stop();chooseEar(mode==='f');render();topCard();return}
 if(a==='earReveal'&&mode==='f'){stop();graded=true;render();return}
 if(/^ear-\d+$/.test(a))return goEar(+a.slice(4));
 if(/^earPick\d+$/.test(a)&&mode==='f'){
  stop();(st.ear??={})[earItems[earAt].key]=+a.slice(7);graded=true;render();return
 }
 if(/^q\d+$/.test(a))return goQ(+a.slice(1));
 if(/^l\d+-\d+$/.test(a))return goLine(...a.slice(1).split('-').map(Number));
 if(/^c\d+$/.test(a)){const l=parts[part].lines[+a.slice(1)];return play(0,[{a:l.a,b:l.b}],rate,true)}
 if(a.startsWith('opt')){$('answer').value=a.slice(3);$('answer').oninput();return}
 switch(a){
 case 'load':$('bundle').click();break;
 case 'mode-q':goQ(num);break;
 case 'mode-r':stop();mode='r';shown=false;render();break;
 case 'mode-d':if(mode!=='d'){st.stars=false;if(qs.length&&mode!=='f')locate();goLine(part,idx,false)}break;
 case 'dictate':case 'before':st.stars=false;goLine(part,a==='before'?Math.max(0,idx-2):idx);break;
 case 'backQ':goQ(num);break;
 case 'paper':$('paper').src=data.pages[qs[num].page];$('scan').showModal();break;
 case 'wrong':case 'all':st.only=a==='wrong';if(!questionList().includes(num)){if(mode==='q')goQ(questionList()[0]);else{num=questionList()[0];render()}}else{stop();render()}break;
 case 'toggle':shown=!shown;render();break;
 case 'allLines':st.stars=false;side();save();break;
 case 'stars':st.stars=true;goLine(...marked()[0].split('-').map(Number),false);break;
 case 'star':st.marks[lineId()]=!st.marks[lineId()];if(!st.marks[lineId()])st.stars=false;stop();render();break;
 case 'wide':case 'single':case 'listenTarget':one=a!=='wide';stop();render();play();break;
 case 'play':if(running)stop(data===sample);else play(pos,selected);break;
 case 'again':play();break;
 case 'normal':play(0,null,1,true);break;
 case 'back':play(Math.max(0,pos-2),selected);break;
 case 'check':case 'reveal':check(a==='reveal');break;
 case 'redo':graded=false;delete st.draft[qKey()];stop();render();topCard();$('answer').focus({preventScroll:true});play();break;
 case 'prev':case 'next':step(a==='next'?1:-1);break;
 }
});
document.addEventListener('keydown',e=>{
 if(e.isComposing||document.querySelector('dialog[open]'))return;
 if(words.visible()||mode==='r'){if(e.key==='Escape')stop();return}
 if(e.target.closest('.collector')&&e.key!=='Escape')return;
 if(e.key==='Escape'){stop();paint()}
 if(e.altKey&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();step(e.key==='ArrowRight'?1:-1)}
 if(e.key==='Enter'&&!e.shiftKey){
  if(e.ctrlKey||e.metaKey){e.preventDefault();if(mode==='f'){stop();playBtn().click()}else play()}
  else if(e.target===$('answer')){e.preventDefault();graded?step(1):check(false)}
 }
});
$('help').onclick=()=>$('guide').showModal();
$('open').onclick=()=>{$('err').textContent='';$('files').showModal()};

// An imported page is treated as plain text. Never insert its HTML or run its scripts.
function validate(o){
 const validAudio=v=>typeof v==='string'&&/^data:audio\/[a-z0-9.+-]+;base64,/i.test(v);
 const check=v=>{if(!v)throw Error('文件不是完整的精听练习，请选择带录音的 HTML 或 JSON。')};
 check(o&&typeof o.title==='string'&&/^[a-z0-9_-]{1,100}$/i.test(o.id)&&o.id!=='demo');
 check(Array.isArray(o.parts)&&o.parts.length&&o.parts.length<=100&&Array.isArray(o.questions)&&o.questions.length<=1000);
 for(const p of o.parts){
  check(validAudio(p.audio)&&Array.isArray(p.lines)&&p.lines.length&&p.lines.length<=6000);
  let last=-1;
  for(const l of p.lines){
   check(Number.isFinite(l.a)&&Number.isFinite(l.b)&&l.a>=0&&l.b>l.a&&l.a>=last&&typeof l.text==='string'&&l.text.length<=2000);
   if(l.zh!=null)check(typeof l.zh==='string'&&l.zh.length<=3000);
   if(l.gloss!=null)check(typeof l.gloss==='object'&&Object.values(l.gloss).every(v=>typeof v==='string'&&v.length<=500));
   if(l.times!=null)check(Array.isArray(l.times)&&l.times.length<=2000&&l.times.every(t=>Array.isArray(t)&&t.length===2&&t.every(Number.isFinite)&&t[0]>=l.a-.001&&t[1]<=l.b+.001&&t[0]<t[1]));
   last=l.a;
  }
 }
 const validImg=v=>typeof v==='string'&&/^data:image\/(jpeg|png|webp);base64,/.test(v);
 if(o.pages)Object.values(o.pages).forEach(v=>check(validImg(v)));
 for(const q of o.questions){
  check(Number.isInteger(q.p)&&Number.isInteger(q.l)&&o.parts[q.p]?.lines[q.l]&&typeof q.answer==='string'&&typeof q.mine==='string'&&Array.isArray(q.options)&&q.options.length<=26);
  if(q.ear){
   const r=q.ear,l=o.parts[q.p].lines[q.l];
   check(Array.isArray(l.times)&&Number.isInteger(r.first)&&Number.isInteger(r.last)&&r.first>=0&&r.first<=r.last&&r.last<l.times.length);
   check(typeof r.prompt==='string'&&typeof r.tip==='string'&&Array.isArray(r.options)&&r.options.length<=6&&r.options.every(x=>typeof x==='string')&&Number.isInteger(r.answer)&&r.answer>=0&&r.answer<r.options.length)
  }
  if(q.compare!=null)check(Number.isInteger(q.compare)&&o.parts[q.p].lines[q.compare]);
  if(q.page||q.map)check(validImg(o.pages?.[q.page]));
 }
 return o;
}
function unpack(s){
 const tag='<script id="lesson-data" type="application/json">',i=s.indexOf(tag);
 const raw=i===-1?s:s.slice(i+tag.length,s.indexOf('<'+'/script>',i+tag.length));
 return validate(JSON.parse(raw));
}
function cache(action,value){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('ielts-listening-files',1);
  req.onerror=()=>reject(req.error);
  req.onupgradeneeded=()=>req.result.createObjectStore('files');
  req.onsuccess=()=>{
   const db=req.result,tx=db.transaction('files',action==='get'?'readonly':'readwrite'),store=tx.objectStore('files');
   const job=action==='get'?store.get('last'):action==='clear'?store.clear():store.put(value,'last');
   tx.oncomplete=()=>{db.close();resolve(job.result)};
   tx.onabort=()=>{db.close();reject(tx.error)};
  };
 });
}
function readCaptions(s){
 const result=[],stamp=t=>t.replace(',','.').split(':').reduce((v,w)=>v*60+Number(w),0);
 for(const block of s.trim().replace(/\r/g,'').split(/\n[ \t]*\n/)){
  const lines=block.split('\n'),i=lines.findIndex(l=>l.includes('-->'));
  if(i<0)continue;
  const m=lines[i].match(/([\d:.,]+)\s*-->\s*([\d:.,]+)/);
  const content=lines.slice(i+1).map(t=>t.replace(/<[^>]*>/g,'').trim()).filter(Boolean);
  const chinese=t=>/[\u3400-\u9fff]/.test(t);
  const text=content.filter(t=>!chinese(t)).join(' '),zh=content.filter(chinese).join(' ');
  if(m&&text)result.push({a:stamp(m[1]),b:stamp(m[2]),text,zh});
 }
 if(!result.length)throw Error('未读取到带时间的字幕，请使用 UTF-8 编码的 SRT 或 VTT。');
 return result;
}
const fileData=f=>new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=no;reader.readAsDataURL(f)});
let changed=false;
async function importFile(get){
 const wasTraining=mode==='f';
 changed=true;
 try{
  $('err').textContent='正在读取本机文件…';
  const lesson=await get();start(lesson);
  if(wasTraining&&mode!=='f'){chooseEar(true);render()}
  if($('files').open)$('files').close();
  $('err').textContent='';window.scrollTo(0,0);
  try{await cache('put',lesson);message('练习已载入，仅保存在此浏览器。')}
  catch{message('已载入，本机无法缓存录音，下次需重新选择文件。')}
 }catch(e){
  $('err').textContent=e instanceof SyntaxError?'无法读取练习。请选择带录音的完整 HTML 或 JSON 文件。':e.message;
  if(!$('files').open)$('files').showModal();
 }
}
$('bundle').onchange=()=>{
 const f=$('bundle').files[0];if(!f)return;
 $('bundle').value='';importFile(async()=>unpack(await f.text()));
};
$('combine').onclick=()=>importFile(async()=>{
 const track=$('track').files[0],captions=$('captions').files[0];
 if(!track||!captions)throw Error('请同时选择录音和字幕。');
 const lines=readCaptions(await captions.text()),title=track.name.replace(/\.[^.]+$/,'');
 const id='track-'+track.size+'-'+track.lastModified+'-'+captions.size+'-'+captions.lastModified;
 return validate({title,id,questions:[],parts:[{name:title,audio:await fileData(track),lines}]});
});
$('sample').onclick=()=>{changed=true;$('files').close();start(sample)};
$('forget').onclick=async()=>{
 if(!confirm('移除这个浏览器里 IELTS Listening 的全部听写进度、错词原声和导入缓存？原始文件及词汇听写本不会受到影响。'))return;
 changed=true;stop();
 try{await words.clear()}catch{message('错词存储不可用，请通过浏览器设置检查。')}
 try{await cache('clear')}catch{message('无法访问本机材料缓存。')}
 try{Object.keys(localStorage).filter(k=>k.startsWith(prefix)).forEach(k=>localStorage.removeItem(k))}catch{}
 $('track').value=$('captions').value='';$('files').close();start(builtIn?validate(JSON.parse(builtIn.textContent)):sample);
};
window.addEventListener('hashchange',()=>{
 if(location.hash==='#chunks'&&data){
  if(words.visible())words.close();
  stop();chooseEar(true);render();topCard()
 }
});
if(builtIn)start(validate(JSON.parse(builtIn.textContent)));
else{
 start(sample);
 cache('get').then(v=>{if(v&&!changed)start(validate(v))}).catch(()=>{});
}
})();
