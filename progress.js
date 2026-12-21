'use strict';

// Keep the original Section 1 keys. New grading logs can outgrow the
// localStorage quota after 289 groups of cumulative recall.
const Progress = (() => {
  const prefix=code=>'ielts.'+code+'.dictation.v1.';
  const last='ielts.listening.last';
  const records=new Map(), lessons=new Map();
  const pattern=/^ielts\.(\d+\.t?\d+)\.dictation\.v1\.(.+)$/;
  const token=s=>typeof s==='string' && /^[a-z0-9_-]{1,100}$/i.test(s);
  const modes=['learn','focus','test','review'];
  let db, warn;
  function open(){
    return new Promise((resolve,reject)=>{
      const request=indexedDB.open('ielts.listening.grades',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('grades',{keyPath:'key'});
      request.onerror=()=>reject(request.error);
      request.onblocked=()=>reject(Error('Database busy'));
      request.onsuccess=()=>resolve(request.result);
    });
  }
  async function init(catalog,onFailure){
    warn=onFailure;
    for(const l of catalog) {
      l.ids ||= Array.from({length:l.count},(_,i)=>i+1);
      l.groups=Math.ceil(l.count/20);
      l.groupOf=new Map(l.ids.map((id,i)=>[id,Math.floor(i/20)]));
      lessons.set(l.code,l);
    }
    try {
      db=await open();
      const data=await new Promise((resolve,reject)=>{
        const req=db.transaction('grades').objectStore('grades').getAll();
        req.onsuccess=()=>resolve(req.result);
        req.onerror=()=>reject(req.error);
      });
      for (const {key,value} of data) records.set(key,value);
    } catch { db=null; }
    // Old grades and grades from browsers without IndexedDB coexist safely.
    try {
      for(let i=0;i<localStorage.length;i++){
        const k=localStorage.key(i);
        if(k!==last && !k?.startsWith('ielts.rw.v1.') && !lessons.has(k?.match(pattern)?.[1]))continue;
        try { records.set(k,JSON.parse(localStorage.getItem(k))); } catch { warn(); }
      }
    } catch { warn(); }
  }
  function grades(code) {
    const start=prefix(code)+'result.';
    const rows=[];
    for(const [k,v] of records)if(k.startsWith(start) && v?.rows?.length)rows.push(v);
    return rows;
  }
  function get(k){return records.get(k);}
  function persistLocal(k,value){
    try {localStorage.setItem(k,JSON.stringify(value));return true;}
    catch {warn();return false;}
  }
  function persistGrades(items){
    if(!items.length)return Promise.resolve(true);
    const fallback=()=>items.map(([k,v])=>persistLocal(k,v)).every(Boolean);
    if(!db)return Promise.resolve(fallback());
    return new Promise(resolve=>{
      try{
        const tx=db.transaction('grades','readwrite');
        tx.oncomplete=()=>resolve(true);
        tx.onabort=()=>resolve(fallback());
        for(const [key,value] of items)tx.objectStore('grades').put({key,value});
      }catch{resolve(fallback());}
    });
  }
  function put(k,value){
    records.set(k,value);
    if(k.includes('.result.'))return persistGrades([[k,value]]);
    return persistLocal(k,value);
  }
  function snapshot(){
    return JSON.stringify({app:'ielts-listening',version:1,savedAt:Date.now(),entries:[...records]});
  }
  // Only app keys and valid lesson IDs can enter the store from a backup.
  function valid(key,value) {
    if(key===last)return lessons.has(value);
    if(typeof key==='string' && key.startsWith('ielts.rw.v1.')) return Writing.valid(key,value,lessons);
    const [,code,name]=typeof key==='string' && key.match(pattern)||[];
    const l=lessons.get(code);
    if(!l || value==null)return false;
    const id=x=>l.groupOf.has(x);
    const ids=(a,max=20)=>Array.isArray(a) && a.length<=max && a.every(id) && new Set(a).size===a.length;
    const text=v=>typeof v==='string' && v.length<=256;
    const number=x=>Number.isFinite(x) && x>=0;
    const time=x=>number(x) && x<=8640000000000000;
    const group=g=>Number.isInteger(g) && g>=0 && g<l.groups;
    const rows=a=>Array.isArray(a) && a.length>0 && a.length<=20 && a.every(r=>id(r?.id) && typeof r.ok==='boolean' && text(r.answer)) && ids(a.map(r=>r.id));
    if(name==='mastered')return ids(value,l.count);
    if(name==='masteredAt')return time(value);
    if(name==='settings')return group(value.groupIndex) && [...modes,'history','errors','writing'].includes(value.mode) &&
      [1,1.5,1.75,2].includes(Number(value.speed)) && number(Number(value.gap)) && Number(value.gap)<=30;
    if(!token(value.id) || (value.run!=null && !token(value.run)))return false;
    if(name==='result.'+value.id)return time(value.time) && modes.includes(value.mode) && rows(value.rows) &&
      (value.mode==='review'||value.rows.every(r=>l.groupOf.get(r.id)===l.groupOf.get(value.rows[0].id))) &&
      (value.activeMs==null||number(value.activeMs)) && (value.speed==null||[1,1.5,1.75,2].includes(value.speed)) &&
      (value.gap==null||number(value.gap));
    const parts=name.match(/^draft\.(?:(learn|focus|test)\.(\d+)|review)$/);
    if(!parts || !ids(value.ids) || !ids(value.heard) || !value.heard.every(n=>value.ids.includes(n)))return false;
    if(parts[1] && (!group(+parts[2]) || value.ids.some(n=>l.groupOf.get(n)!==+parts[2])))return false;
    if(parts[1]==='focus' && (!token(value.testId) || value.phase==='finished'))return false;
    const loop=parts[1]==='learn' || parts[1]==='focus';
    const count=value.ids.length;
    return ['ready','paused','ended','intro','done','finished'].includes(value.phase) &&
      Number.isInteger(value.learned) && value.learned>=0 && value.learned<=count &&
      (value.phase==='finished'||(count && value.learned<count && Number.isInteger(value.index) && value.index>=0 &&
        value.index<(loop?value.learned+1:count))) &&
      (value.phase!=='intro'||loop) &&
      (value.phase==='done'?rows(value.results) && value.results.every(r=>value.ids.includes(r.id)):value.results==null) &&
      typeof value.answers==='object' && value.answers!==null &&
      Object.entries(value.answers).every(([n,s])=>id(Number(n)) && text(s)) &&
      (value.activeMs==null||number(value.activeMs));
  }
  function started(round) {
    return !!round.testId||round.phase==='done'||round.learned>0||round.heard.length>0||
      Object.values(round.answers).some(s=>s.length>0);
  }
  async function merge(file){
    if(file.app!=='ielts-listening'||file.version!==1||!Array.isArray(file.entries))throw Error('format');
    const incoming=new Map(file.entries);
    if(!incoming.size || incoming.size!==file.entries.length)throw Error('format');
    for(const [k,v] of incoming)if(!valid(k,v))throw Error('invalid');
    const fresh=[],state=[];
    let resume;
    for(const [k,v] of incoming){
      const prev=records.get(k);
      if(k.includes('.result.')){
        if(!prev)fresh.push([k,v]);
        continue;
      }
      if(k.includes('.draft.')){
        // Visiting the site on a new device creates an empty first group.
        // Never let that automatic draft displace actual work on import.
        if(prev && started(prev) && !started(v))continue;
        if(prev && started(prev)===started(v) && (v.updatedAt||0)<=(prev.updatedAt||0))continue;
        const [,code,name]=k.match(pattern);
        const [,mode,index]=name.split('.');
        if(started(v) && (!resume || (v.updatedAt||0)>resume.time)){
          resume={code,mode,index:Number(index||0),time:v.updatedAt||0};
        }
      }else if(prev!=null){
        if(k.endsWith('.mastered')){
          if((incoming.get(k+'At')||0)<=(get(k+'At')||0))continue;
        }else if(k.endsWith('.masteredAt')){
          if(v<=prev)continue;
        }else if(k===last || (v.updatedAt||0)<=(prev.updatedAt||0))continue;
      }
      state.push([k,v]);
    }
    const ok=await persistGrades(fresh);
    for(const [k,v] of fresh)records.set(k,v);
    const saved=state.map(([k,v])=>put(k,v)).every(Boolean);
    return {count:fresh.length,ok:ok&&saved,resume};
  }
  function summary(lesson,now=Date.now()){
    const latest=new Map(),stats=new Map();
    for(const a of grades(lesson.code).sort((x,y)=>x.time-y.time)){
      for(const row of a.rows){
        if(!stats.has(row.id))stats.set(row.id,Practice.blank());
        Practice.apply(stats.get(row.id),row,a);
      }
      if(!['learn','test'].includes(a.mode))continue;
      const group=lesson.groupOf.get(a.rows[0].id);
      if(group===undefined || !a.rows.every(r=>lesson.groupOf.get(r.id)===group))continue;
      const count=a.rows.length, wrong=a.rows.filter(r=>!r.ok).length;
      const size=Math.min(20,lesson.count-group*20);
      latest.set(group,{count,wrong,size,rate:100*wrong/count,time:a.time,mode:a.mode});
    }
    const due=[...stats].filter(([id,s])=>s.due && s.due<=now).length;
    return {latest,due};
  }
  return {prefix,last,get,put,init,grades,summary,snapshot,merge};
})();
