import {AutoSet} from './auto-engine.mjs?v=combo3';
export class Workout{
 constructor(){this.current=new AutoSet();this.sets=[];}
 update(f,t){this.tick(t);return this.current.update(f,t);}
 tick(t){if(this.current.shouldFinish(t))this.close(t,'Rest or tracking gap detected');}
 close(t,reason='Finished'){
  const e=this.current;if(!e.exercise)return null;
  e.counters[e.exercise].finish(t);
  const set={exercise:e.exercise,start:e.startedAt,end:Math.max(e.lastRep??0,...e.attempts.map(a=>a.end)),reps:[...e.reps],attempts:[...e.attempts],reason};
  this.sets.push(set);this.current=new AutoSet();return set;
 }
 finish(t){this.close(t);return this.sets;}
 get reps(){return [...this.sets.flatMap(s=>s.reps),...this.current.reps];}
}
export function formAssessment(samples,exercise,rep){
 const window=samples.filter(s=>s.t>=rep.start&&s.t<=rep.end);
 const valid=window.filter(s=>s.features);
 if(window.length<5||valid.length/window.length<.8)return {status:'not-assessable',flags:['Insufficient visible joints'],checks:[]};
 const fs=valid.map(s=>s.features),flags=[],checks=[];
 if(['curl','press','lateral'].includes(exercise)){
  const leans=fs.map(f=>f.torsoLean).filter(Number.isFinite);
  if(leans.length<valid.length*.8)return {status:'not-assessable',flags:['Torso not visible enough'],checks:[]};
  checks.push('Torso steadiness');if(Math.max(...leans)-Math.min(...leans)>15)flags.push('Torso sway exceeded 15° in this camera view');
 }
 if(exercise==='curl'){
  const angles=fs.map(f=>f.shoulder).filter(Number.isFinite);checks.push('Upper-arm position');
  if(angles.length<valid.length*.8)return {status:'not-assessable',flags:['Upper arm not visible enough'],checks:[]};
  if(angles.filter(x=>x>35).length>angles.length*.2)flags.push('Upper arm moved away from torso');
 }
 if(exercise==='lateral'){
  const differences=fs.map(f=>f.armDifference).filter(Number.isFinite);checks.push('Left/right arm symmetry');
  if(differences.length<valid.length*.8)return {status:'not-assessable',flags:['Both arms not visible enough'],checks:[]};
  if(differences.filter(x=>x>25).length>differences.length*.2)flags.push('Uneven arm positions');
 }
 if(!checks.length)return {status:'not-assessable',flags:['Form checks not implemented for this exercise'],checks:[]};
 if(rep.quality!=='full')flags.push(rep.quality==='partial'?'Did not reach the configured range':'Movement interrupted or tracking lost');
 return {status:flags.length?'review':'no-flags',flags,checks};
}
export function calorieEstimate(sets,bodyKg){
 if(!Number.isFinite(bodyKg)||bodyKg<25||bodyKg>350)return null;
 // Gross energy only over observed completed-rep time, excluding rest/untracked time.
 const seconds=sets.flatMap(s=>s.reps).reduce((n,r)=>n+r.duration,0);
 if(!seconds)return null;
 const minutes=seconds/60;
 return {low:3*3.5*bodyKg/200*minutes,high:6.5*3.5*bodyKg/200*minutes,seconds,bodyKg,metRange:[3,6.5],kind:'gross-active-time-estimate',source:'https://pacompendium.com/conditioning-exercise/'};
}
export function summary(sets){
 const attempts=sets.flatMap(s=>s.attempts??s.reps.map(r=>({...r,quality:'full'})));
 return {sets:sets.length,full:attempts.filter(a=>a.quality==='full').length,partial:attempts.filter(a=>a.quality==='partial').length,uncertain:attempts.filter(a=>a.quality==='uncertain').length,
 noFlags:attempts.filter(a=>a.form?.status==='no-flags').length,review:attempts.filter(a=>a.form?.status==='review').length,notAssessed:attempts.filter(a=>!a.form||a.form.status==='not-assessable').length};
}

