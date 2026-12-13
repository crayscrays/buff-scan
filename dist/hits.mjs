// Arcade feedback for detected movement. These are not clinical form scores.
export function hitForAttempt(attempt, exercise, assessment){
 if(attempt.quality!=='full')return {label:'MISS',tone:'miss',reason:'Incomplete or interrupted movement'};
 const range=(attempt.maxAngle??0)-(attempt.minAngle??0);
 const duration=attempt.duration??0;
 let points=range>=105?4:range>=85?3:range>=65?2:1;
 if(duration>=1.2&&duration<=5)points++;
 if(duration<.7||duration>8)points--;
 if(assessment?.status==='review')points-=Math.min(2,assessment.flags?.length??1);
 const labels=['POOR','GOOD','GREAT','EXCELLENT','FANTASTIC'];
 const index=Math.max(0,Math.min(4,points-1));
 return {label:labels[index],tone:labels[index].toLowerCase(),reason:assessment?.status==='not-assessable'?'Movement score · form not assessed':'Movement score · limited form checks',exercise};
}
export function newHits(sets,previous=new Set()){
 const found=[];
 for(const set of sets)for(const attempt of set.attempts??[]){
  const key=`${set.start??0}:${attempt.start}:${attempt.end}:${attempt.quality}`;
  if(previous.has(key))continue;
  previous.add(key);found.push({key,time:attempt.end,attempt,exercise:set.exercise});
 }
 return found;
}
export function hitCounts(sets){
 const counts=Object.fromEntries(['MISS','POOR','GOOD','GREAT','EXCELLENT','FANTASTIC'].map(label=>[label,0]));
 for(const set of sets)for(const attempt of set.attempts??[])counts[attempt.hit?.label??'MISS']++;
 return counts;
}


const rewards={miss:0,poor:25,good:50,great:75,excellent:100,fantastic:150};
export function score(sets){
 let total=0,best=0,combo=0,gain=0;
 for(const set of sets){
  combo=0;
  for(const a of set.attempts??[]){
   const base=rewards[a.hit?.tone]??0;
   combo=base>=50?combo+1:0;
   best=Math.max(best,combo);
   gain=base+Math.min(10,Math.max(0,combo-1))*5;
   total+=gain;
  }
 }
 return {total,best,combo,gain};
}
