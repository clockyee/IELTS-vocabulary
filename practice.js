'use strict';

// Each interval starts at the last eligible recall. Replaying the immutable
// grading log also schedules words missed before the review feature existed.
const Practice = (() => {
  const minute=60000, day=1440*minute;
  const normal=[10*minute, day, 2*day, 4*day, 7*day, 14*day, 30*day];
  const difficult=[5*minute, 240*minute, day, 2*day, 4*day, 7*day, 14*day, 30*day];
  function blank() {
    return {right:0,wrong:0,streak:0,lastWrong:'',missedAt:0,stage:0,due:0};
  }
  function apply(s,r,attempt) {
    if (!r.ok) {
      s.wrong++;
      s.streak=0;
      s.lastWrong=r.answer;
      s.missedAt=attempt.time;
      s.stage=0;
      s.due=attempt.time+(s.wrong>=3?difficult:normal)[0];
    } else {
      s.right++;
      s.streak++;
      if (s.due && attempt.time>=s.due && ['test','review'].includes(attempt.mode)) {
        const steps=s.wrong>=3?difficult:normal;
        s.stage=Math.min(s.stage+1,steps.length-1);
        s.due=attempt.time+steps[s.stage];
      }
    }
  }
  function ordered(log) {return [...log].sort((a,b)=>a.time-b.time);}
  function sessions(log,groupOf) {
    const runs=[],last=new Map();
    for (const a of ordered(log)) {
      if (!a.rows.length) continue;
      const g=a.mode==='review'?-1:groupOf.get(a.rows[0].id);
      if (g===undefined) continue;
      const loop=a.mode==='learn' || a.mode==='focus';
      const key=a.mode+':'+g;
      let run=last.get(key);
      // Old records have only the grade timestamp, mode and answer IDs.
      const joins=loop && run && (a.run && run.token ?
        a.run===run.token :
        a.time-run.end<45*minute && (a.rows.length>1 || run.rows.at(-1).rows.length===1));
      if (!joins) {
        run={index:g,mode:a.mode,start:a.time,end:a.time,token:a.run,rows:[],size:0,wrong:0,ids:new Set()};
        if(loop) last.set(key,run);
        runs.push(run);
      }
      run.token ||= a.run;
      run.rows.push(a);
      run.size+=a.rows.length;
      run.wrong+=a.rows.filter(r=>!r.ok).length;
      run.end=a.time;
      a.rows.forEach(r=>run.ids.add(r.id));
    }
    return runs.sort((a,b)=>b.end-a.end);
  }
  // Model playback from actual compressed bytes at each lesson’s bit rate. Include a small
  // allowance for revealing the new word and moving past the result sheet.
  function model(words,speed,gap) {
    function cost(id,rate=speed,wait=gap) {
      const w=words.get(id);
      const seconds=w.clips[0].size/((w.kbps||40)*125)/rate;
      return 1000*(seconds+wait+0.10*Math.max(0,w.word.length-10));
    }
    function weight(a) {
      return (['learn','focus'].includes(a.mode)?4000:0)+a.rows.reduce((s,r)=>s+cost(r.id,a.speed,a.gap),0);
    }
    function measure(run) {
      let measured=0,base=0,missing=0,pauses=0,measuredSize=0;
      run.rows.forEach((a,i)=>{
        const work=weight(a);
        if(Number.isFinite(a.activeMs) && a.activeMs>0) {
          measured+=a.activeMs;
        } else {
          const delta=i ? a.time-run.rows[i-1].time : 0;
          if(delta<=0 || delta>Math.max(5*minute,2.5*work)) {
            if(delta>0) pauses++;
            missing+=work;
            return;
          }
          measured+=delta;
        }
        base+=work;
        measuredSize+=a.rows.length;
      });
      const ratio=base?measured/base:1;
      return {measured,base,measuredSize,pauses,estimated:!!missing,
        duration:measured+(ratio*missing),span:run.end-run.start};
    }
    function estimate(ids,ratio=1,cumulative=true) {
      return ratio*ids.reduce((s,id,i)=>s+(cumulative?4000+(ids.length-i)*cost(id):cost(id)),0);
    }
    return {measure,estimate};
  }
  function clock() {
    let target=null, tick=0, deadline=0;
    function flush(now) {
      if (target) {
        target.activeMs=(target.activeMs||0)+Math.max(0,Math.min(deadline,now)-tick);
        tick=now;
      }
    }
    return {
      start(round,now,limit=60000) {
        flush(now);
        target=round;
        tick=now;
        deadline=now+limit;
      },
      pause(now){flush(now);target=null;},
      flush,
      value(round,now) {
        return (round.activeMs||0)+(round===target?Math.max(0,Math.min(deadline,now)-tick):0);
      }
    };
  }
  return {blank,apply,sessions,model,clock};
})();
if(typeof module!=='undefined' && module.exports) module.exports=Practice;
