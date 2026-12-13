import {angle, RepCounter, weightCandidates} from './engine.mjs';
export const PATTERNS = {
 squat:{name:'Squat',view:'Side view · shoulders to ankles',cycle:'Stand → bend knees → stand',note:'Knee angle above 160° → below 105° → above 160°. Lunges are not separately identified.'},
 curl:{name:'Biceps curl',view:'Side or slight diagonal · shoulders, hips and working arm',cycle:'Arm down → curl up → arm down',note:'Elbow angle above 145° → below 95° → above 145°. Keep the upper arm beside your torso.'},
 press:{name:'Shoulder press',view:'Side or slight diagonal · hips and arms fully visible',cycle:'Arms overhead → lower → press overhead',note:'Elbow angle above 160° → below 95° → above 160°. Start overhead; keep elbows near shoulder height.'},
 pushup:{name:'Push-up',view:'Side view · torso and working arm',cycle:'Top → lower → push up',note:'Horizontal torso; elbow angle above 160° → below 95° → above 160°.'},
 lateral:{name:'Lateral raise',view:'Front view · both arms and hips visible',cycle:'Arms beside hips → raise sideways → lower',note:'NEW · Experimental. Both arms move together, elbows nearly straight. Shoulder angle below 25° → above 75° → below 25°.',low:105,high:155},
 row:{name:'Bent-over row',view:'Side view · shoulders, working arm, hips, knees and ankles',cycle:'Arms hanging → pull → lower',note:'NEW · Experimental. Hold a hip hinge with nearly straight knees. Elbow angle above 150° → below 100° → above 150°.',low:100,high:150},
 hinge:{name:'Hip hinge',view:'Side view · shoulders, hips, knees and ankles',cycle:'Stand → hinge forward → stand',note:'NEW · Experimental. Hip angle above 165° → below 125° → above 165°, knees nearly straight. Does not distinguish deadlifts from good mornings.',low:125,high:165}
};
export const EXERCISES = {...Object.fromEntries(Object.entries(PATTERNS).map(([key,p])=>[key,p.name])),unknown:'Unclassified movement'};
export function bodyFeatures(points,w=1,h=1,preferred=null){
 if(!points?.length)return null;
 const sides=[[11,13,15,23,25,27],[12,14,16,24,26,28]];
 const visibility=ids=>Math.min(...ids.map(i=>points[i]?.visibility??0));
 const candidates=sides.map(ids=>({ids,score:visibility([ids[0],ids[3]]),upper:visibility(ids.slice(0,4)),lower:visibility([ids[0],...ids.slice(3)])}));
 const usable=x=>x.score>=.5&&(x.upper>=.5||x.lower>=.5);
 const chosen=candidates.find(x=>x.ids[0]===preferred&&usable(x))||candidates.filter(usable).sort((a,b)=>Math.max(b.upper,b.lower)-Math.max(a.upper,a.lower))[0];
 if(!chosen)return null;
 const p=chosen.ids.map(i=>({x:(points[i]?.x??0)*w,y:(points[i]?.y??0)*h}));const [s,e,wr,hip,knee,ankle]=p;
 const torso=Math.hypot(s.x-hip.x,s.y-hip.y);if(torso<1)return null;
 const scaled=i=>({x:points[i].x*w,y:points[i].y*h});
 const bothArms=visibility([11,12,13,14,15,16,23,24])>=.5;
 const leftRaise=bothArms?angle(scaled(23),scaled(11),scaled(13)):NaN;
 const rightRaise=bothArms?angle(scaled(24),scaled(12),scaled(14)):NaN;
 const armsStraight=bothArms&&angle(scaled(11),scaled(13),scaled(15))>145&&angle(scaled(12),scaled(14),scaled(16))>145;
 return {side:chosen.ids[0],upperVisible:chosen.upper>=.5,lowerVisible:chosen.lower>=.5,
 hip:chosen.lower>=.5?angle(s,hip,knee):NaN,
 shoulder:chosen.upper>=.5?angle(hip,s,e):NaN,
 lateralAngle:(leftRaise+rightRaise)/2,
 armDifference:bothArms?Math.abs(leftRaise-rightRaise):NaN,
 torsoLean:Math.atan2(s.x-hip.x,hip.y-s.y)*180/Math.PI,
 lateralReady:bothArms&&armsStraight&&Math.abs(leftRaise-rightRaise)<25&&Math.abs(points[11].x-points[12].x)*w/torso>.45,
 elbow:chosen.upper>=.5?angle(s,e,wr):NaN,knee:chosen.lower>=.5?angle(hip,knee,ankle):NaN,
 upright:Math.abs(s.x-hip.x)<Math.abs(s.y-hip.y)*1.8,
 horizontal:Math.abs(s.y-hip.y)<Math.abs(s.x-hip.x)*.65,
 elbowLow:e.y>s.y+torso*.2, wristHigh:wr.y<s.y+torso*.2,
 elbowHigh:e.y<=s.y+torso*.2,wristBelow:wr.y>s.y,
 points:p,torso};
}
export function eligible(f,key){
 if(!f)return false;
 const upper=f.upperVisible!==false, lower=f.lowerVisible!==false;
 const hinged=Number.isFinite(f.hip)&&f.hip<140;
 switch(key){
 case 'squat':return lower&&f.upright;
 case 'curl':return upper&&f.upright&&f.elbowLow&&!hinged;
 case 'press':return upper&&f.upright&&f.elbowHigh&&f.wristHigh&&!hinged;
 case 'pushup':return upper&&f.horizontal&&f.wristBelow&&!hinged;
 case 'lateral':return upper&&f.upright&&f.lateralReady&&!hinged;
 case 'row':return upper&&lower&&hinged&&f.knee>145;
 case 'hinge':return lower&&f.knee>150&&Number.isFinite(f.hip);
 default:return false;
 }
}
export function movementValue(f,key){
 return key==='squat'?f?.knee:key==='hinge'?f?.hip:key==='lateral'?180-f?.lateralAngle:f?.elbow;
}

export class AutoSet {
 constructor(){this.counters=Object.fromEntries(Object.entries(PATTERNS).map(([k,p])=>[k,new RepCounter(k==='squat'?'squat':k==='curl'?'curl':'press',p)]));this.exercise=null;this.lastRep=null;this.lastMovement=null;this.lastValue=null;this.side=null;this.startedAt=null;}
 update(f,t){
 if(f)this.side=f.side;
 for(const [key,c] of Object.entries(this.counters)){
 const valid=eligible(f,key);const value=movementValue(f,key);
 const rep=c.update(valid?value:NaN,t,f?.side??0);
 if(this.exercise===key){if(valid&&(this.lastValue===null||Math.abs(value-this.lastValue)>=15)){this.lastMovement=t;this.lastValue=value;}if(rep)this.lastRep=t;}
 }
 if(!this.exercise){
 const matches=Object.entries(this.counters).map(([key,c])=>({key,reps:c.reps.filter(r=>t-r.end<20)})).filter(x=>eligible(f,x.key)&&x.reps.length>=2);
 // Stay unclassified if two different movement patterns both qualify.
 if(matches.length===1){const {key,reps}=matches[0];this.exercise=key;this.counters[key].reps=reps;this.startedAt=reps[0].start;this.lastRep=reps.at(-1).end;this.lastMovement=t;}
 }

 return this.exercise;
 }
 get attempts(){return this.exercise?this.counters[this.exercise].attempts.filter(a=>a.start>=(this.startedAt??0)):[];}
 get reps(){return this.exercise?this.counters[this.exercise].reps:[];}
 restLeft(t){return Math.max(0,Math.ceil(7-(t-Math.max(this.lastRep??t,this.lastMovement??t))));}
 shouldFinish(t){return !!this.exercise&&this.restLeft(t)===0;}
}
export class WeightEvidence {
 constructor(){this.observations=[];}
 add(text,t,image=null,color=null){const candidates=weightCandidates(text);if(candidates.length!==1)return;this.observations.push({...candidates[0],t,image,color});this.observations=this.observations.slice(-20);}
 suggestion(){const groups=new Map();for(const o of this.observations){const key=o.value+o.unit;const list=groups.get(key)||[];if(!list.some(x=>Math.abs(x.t-o.t)<1))list.push(o);groups.set(key,list);}
 const ranked=[...groups.values()].sort((a,b)=>b.length-a.length);const winner=ranked[0];if(!winner||winner.length<2||ranked[1]?.length>=winner.length)return null;
 return {...winner.at(-1),observations:winner.length,source:'visible-label',basis:'Visible label; load basis unconfirmed'};}
}
export function dominantColor(data){const counts={red:0,orange:0,yellow:0,green:0,blue:0,purple:0};for(let i=0;i<data.length;i+=16){const r=data[i]/255,g=data[i+1]/255,b=data[i+2]/255,max=Math.max(r,g,b),min=Math.min(r,g,b),delta=max-min;if(max<.2||delta<.25)continue;let hue=max===r?((g-b)/delta)%6:max===g?(b-r)/delta+2:(r-g)/delta+4;hue=(hue*60+360)%360;const key=hue<15||hue>=345?'red':hue<45?'orange':hue<75?'yellow':hue<170?'green':hue<265?'blue':'purple';counts[key]++;}const top=Object.entries(counts).sort((a,b)=>b[1]-a[1]);return top[0][1]>=15&&top[0][1]>(top[1][1]||0)*1.5?top[0][0]:null;}

