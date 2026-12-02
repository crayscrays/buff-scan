export function angle(a,b,c){const u=[a.x-b.x,a.y-b.y],v=[c.x-b.x,c.y-b.y];const den=Math.hypot(...u)*Math.hypot(...v);return den?Math.acos(Math.max(-1,Math.min(1,(u[0]*v[0]+u[1]*v[1])/den)))*180/Math.PI:NaN;}
export function jointSample(points,exercise,width=1,height=1){const sides=exercise==='curl'?[[11,13,15],[12,14,16]]:[[23,25,27],[24,26,28]];const candidates=sides.map(ids=>({ids,confidence:Math.min(...ids.map(i=>points[i]?.visibility??0))})).sort((a,b)=>b.confidence-a.confidence);const best=candidates[0];if(!best||best.confidence<.65)return null;return {angle:angle(...best.ids.map(i=>({x:points[i].x*width,y:points[i].y*height}))),side:best.ids[0],confidence:best.confidence};}
export class RepCounter{
 constructor(exercise,thresholds={}){this.exercise=exercise;this.low=thresholds.low??(exercise==='squat'?105:95);this.high=thresholds.high??(exercise==='curl'?145:160);this.reps=[];this.attempts=[];this.resetCycle();}
 resetCycle(){this.phase='waiting';this.smooth=null;this.since=null;this.candidate=null;this.lastValid=null;this.side=null;this.minimum=null;this.maximum=null;this.start=null;}
 closeAttempt(t,quality){
  if(this.start===null||this.minimum===null||this.maximum-this.minimum<25)return null;
  const duration=t-this.start;if(duration<(quality==='uncertain'?.12:.6)||duration>30)return null;
  const attempt={start:this.start,end:t,duration,quality,minAngle:this.minimum,maxAngle:this.maximum};
  this.attempts.push(attempt);if(quality==='full')this.reps.push(attempt);return attempt;
 }
 finish(t){this.closeAttempt(t,'uncertain');this.resetCycle();}
 update(value,t,side=0){
  if(!Number.isFinite(value)){if(this.lastValid!==null&&t-this.lastValid>.7){this.closeAttempt(this.lastValid,'uncertain');this.resetCycle();}return null;}
  if(this.lastValid!==null&&(t-this.lastValid>.7||this.side!==side)){this.closeAttempt(this.lastValid,'uncertain');this.resetCycle();}
  this.side=side;this.lastValid=t;this.smooth=this.smooth===null?value:this.smooth*.55+value*.45;
  if(this.phase!=='waiting'){this.minimum=Math.min(this.minimum,this.smooth);this.maximum=Math.max(this.maximum,this.smooth);}
  const target=this.smooth>this.high?'extended':this.smooth<this.low?'bent':null;
  if(target!==this.candidate){this.candidate=target;this.since=t;}
  if(!target||t-this.since<.12)return null;
  if(target==='extended'){
   const result=this.phase==='bent'?this.closeAttempt(t,'full'):this.phase==='ready'?this.closeAttempt(t,'partial'):null;
   this.phase='ready';this.start=t;this.minimum=this.smooth;this.maximum=this.smooth;
   return result?.quality==='full'?result:null;
  }
  if(this.phase==='ready'&&target==='bent')this.phase='bent';
  return null;
 }
}
export function weightCandidates(text){const found=[...text.matchAll(/(?:^|\s)(\d{1,3}(?:[.,]\d{1,2})?)\s*(kg|kgs|lb|lbs)\b/gi)].map(m=>({value:Number(m[1].replace(',','.')),unit:m[2].toLowerCase().startsWith('k')?'kg':'lb'})).filter(x=>x.value>0&&x.value<=500);return found.filter((x,i)=>found.findIndex(y=>x.value===y.value&&x.unit===y.unit)===i);}
