import {angle, RepCounter, weightCandidates} from './engine.mjs';
export const EXERCISES = {squat:'Squat',curl:'Biceps curl',press:'Shoulder press',pushup:'Push-up',unknown:'Unclassified movement'};
export const PROMPTS = {
 squat:'a person performing a squat exercise', curl:'a person performing a biceps curl exercise',
 press:'a person performing an overhead shoulder press exercise', pushup:'a person performing a push-up on the floor',
 rest:'a person standing still or resting between exercises', setup:'a person walking or picking up equipment',
 other:'a person doing a different exercise such as a deadlift, bench press, row or lunge'
};
export class ClassVotes {
 constructor(){this.votes=[];}
 add(predictions,t){const sorted=[...predictions].sort((a,b)=>b.score-a.score);const top=sorted[0];const key=Object.keys(PROMPTS).find(k=>PROMPTS[k]===top?.label);const accepted=top?.score>=.4&&top.score-(sorted[1]?.score||0)>=.12;
 this.votes.push({key:accepted?key:null,t});this.votes=this.votes.filter(v=>t-v.t<12).slice(-4);return this.current(t);}
 current(t){const recent=this.votes.filter(v=>t-v.t<12);if(recent.length<2)return null;const last=recent.slice(-2);return last[0].key&&last[0].key===last[1].key&&EXERCISES[last[1].key]?last[1].key:null;}
}
export function bodyFeatures(points,w=1,h=1,preferred=null){
 if(!points?.length)return null;
 const sides=[[11,13,15,23,25,27],[12,14,16,24,26,28]];
 const candidates=sides.map(ids=>({ids,score:Math.min(...ids.map(i=>points[i]?.visibility??0))}));
 const chosen=candidates.find(x=>x.ids[0]===preferred&&x.score>=.65)||candidates.sort((a,b)=>b.score-a.score)[0];
 if(chosen.score<.65)return null;
 const p=chosen.ids.map(i=>({x:points[i].x*w,y:points[i].y*h}));const [s,e,wr,hip,knee,ankle]=p;
 const torso=Math.hypot(s.x-hip.x,s.y-hip.y);if(torso<1)return null;
 return {side:chosen.ids[0],elbow:angle(s,e,wr),knee:angle(hip,knee,ankle),
 upright:Math.abs(s.x-hip.x)<Math.abs(s.y-hip.y)*.8,
 horizontal:Math.abs(s.y-hip.y)<Math.abs(s.x-hip.x)*.65,
 elbowLow:e.y>s.y+torso*.12, wristHigh:wr.y<s.y+torso*.25,
 elbowHigh:e.y<s.y+torso*.5, wristBelow:wr.y>s.y,
 points:p,torso};
}
export function eligible(f,key){if(!f)return false;return key==='squat'?f.upright:key==='curl'?f.upright&&f.elbowLow:key==='press'?f.upright&&f.elbowHigh&&f.wristHigh:key==='pushup'?f.horizontal&&f.wristBelow:false;}
export class AutoSet {
 constructor(){this.counters=Object.fromEntries(Object.keys(EXERCISES).filter(k=>k!=='unknown').map(k=>[k,new RepCounter(k==='squat'?'squat':k==='curl'?'curl':'press')]));this.exercise=null;this.lastRep=null;this.lastMovement=null;this.lastValue=null;this.side=null;this.startedAt=null;}
 update(f,t,visualKey){
 if(f)this.side=f.side;
 for(const [key,c] of Object.entries(this.counters)){
 const valid=eligible(f,key);const value=key==='squat'?f?.knee:f?.elbow;
 const rep=c.update(valid?value:NaN,t,f?.side??0);
 if(this.exercise===key){if(valid&&(this.lastValue===null||Math.abs(value-this.lastValue)>5)){this.lastMovement=t;this.lastValue=value;}if(rep)this.lastRep=t;}
 }
 if(!this.exercise&&visualKey&&this.counters[visualKey]){
 const reps=this.counters[visualKey].reps.filter(r=>t-r.end<20);
 if(reps.length>=2){this.exercise=visualKey;this.counters[visualKey].reps=reps;this.startedAt=reps[0].start;this.lastRep=reps.at(-1).end;this.lastMovement=t;}
 }
 return this.exercise;
 }
 get reps(){return this.exercise?this.counters[this.exercise].reps:[];}
 shouldFinish(t){return !!this.exercise&&t-Math.max(this.lastRep??t,this.lastMovement??t)>=10;}
}
export class WeightEvidence {
 constructor(){this.observations=[];}
 add(text,t,image=null,color=null){const candidates=weightCandidates(text);if(candidates.length!==1)return;this.observations.push({...candidates[0],t,image,color});this.observations=this.observations.slice(-20);}
 suggestion(){const groups=new Map();for(const o of this.observations){const key=o.value+o.unit;const list=groups.get(key)||[];if(!list.some(x=>Math.abs(x.t-o.t)<1))list.push(o);groups.set(key,list);}
 const ranked=[...groups.values()].sort((a,b)=>b.length-a.length);const winner=ranked[0];if(!winner||winner.length<2||ranked[1]?.length>=winner.length)return null;
 return {...winner.at(-1),observations:winner.length,source:'visible-label',basis:'Visible label; load basis unconfirmed'};}
}
export function dominantColor(data){const counts={red:0,orange:0,yellow:0,green:0,blue:0,purple:0};for(let i=0;i<data.length;i+=16){const r=data[i]/255,g=data[i+1]/255,b=data[i+2]/255,max=Math.max(r,g,b),min=Math.min(r,g,b),delta=max-min;if(max<.2||delta<.25)continue;let hue=max===r?((g-b)/delta)%6:max===g?(b-r)/delta+2:(r-g)/delta+4;hue=(hue*60+360)%360;const key=hue<15||hue>=345?'red':hue<45?'orange':hue<75?'yellow':hue<170?'green':hue<265?'blue':'purple';counts[key]++;}const top=Object.entries(counts).sort((a,b)=>b[1]-a[1]);return top[0][1]>=15&&top[0][1]>(top[1][1]||0)*1.5?top[0][0]:null;}
