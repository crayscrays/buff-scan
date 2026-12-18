export const moves={
 Gym:['Leg press','Bench press','Seated row','Leg curl','Shoulder press','Lat pulldown','Squat','Dumbbell press','Bent-over row','Hip thrust','Biceps curl','Triceps pushdown'],
 Dumbbells:['Goblet squat','Dumbbell floor press','Dumbbell row','Dumbbell deadlift','Dumbbell shoulder press','Hammer curl','Dumbbell reverse lunge','Dumbbell floor press','Dumbbell row','Dumbbell hip thrust','Lateral raise','Biceps curl'],
 Bodyweight:['Bodyweight squat','Wall push-up','Prone W raise','Glute bridge','Dead bug','Calf raise','Reverse lunge','Push-up','Bird dog','Glute bridge','Crunch','Calf raise']
};
export const areas=['Legs','Chest','Back','Legs','Shoulders','Back','Legs','Chest','Back','Legs','Arms','Arms'];
export function plan(profile,history){
 const {gear,goal,minutes,level,focus}=profile;
 const next=history.filter(s=>s.plan).length%2;
 const slots=[0,1,2,3,4,5].map(i=>i+6*next);
 if(focus!=='Balanced')slots.sort((a,b)=>Number(areas[b]===focus)-Number(areas[a]===focus));
 const count=level==='New'||minutes===20?2:3;
 const low=goal==='Strength'?6:goal==='Muscle'?10:12,high=low+2;
 const groups=slots.slice(0,minutes===20?3:minutes===35?4:6).map(i=>{
  const name=moves[gear][i],body=gear==='Bodyweight';
  const past=history.map(s=>s.groups.find(g=>g.name.toLowerCase()===name.toLowerCase())).filter(Boolean);
  const last=past[0];
  const rows=Array.from({length:count},(_,j)=>({kg:body?'0':last?.rows[j]?.kg??last?.rows.at(-1)?.kg??'',reps:String(last?.rows[j]?.reps??low),done:false}));
  let hint=body?'Bodyweight':'Choose a comfortable load';
  if(last){
   hint='Repeat your last sets';
   const full=last.rows.length>=count;
   const comfortable=g=>g&&['Easy','Right'].includes(g.feel)&&g.rows.length>=count&&rows.every((r,k)=>+g.rows[k].reps>=high&&+g.rows[k].kg===+r.kg);
   if(last.feel==='Hard'){
    rows.forEach(r=>r.reps=String(Math.max(1,+r.reps-1)));
    hint='Easier today · one fewer rep per set';
   }else if(full&&['Easy','Right'].includes(last.feel)){
    const weakest=rows.reduce((a,b)=>+a.reps<+b.reps?a:b);
    if(+weakest.reps<high){weakest.reps=String(+weakest.reps+1);hint='Aim for one extra rep'}
    else if(!body&&comfortable(last)&&comfortable(past[1]))hint='Ready to try the next weight? Edit kg and aim for '+low+' reps.';
    else hint='Repeat if comfortable';
   }
  }
  return {name,area:areas[i],rows,hint};
 });
 return {title:'Full body '+(next?'B':'A'),groups};
}
