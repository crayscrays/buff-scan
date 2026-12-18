export const moves={
 Gym:['Leg press','Bench press','Seated row','Leg curl','Shoulder press','Lat pulldown','Squat','Dumbbell press','Bent-over row','Hip thrust','Biceps curl','Triceps pushdown'],
 Dumbbells:['Goblet squat','Dumbbell floor press','Dumbbell row','Dumbbell deadlift','Dumbbell shoulder press','Hammer curl','Dumbbell reverse lunge','Dumbbell floor press','Dumbbell row','Dumbbell hip thrust','Lateral raise','Biceps curl'],
 Bodyweight:['Bodyweight squat','Wall push-up','Prone W raise','Glute bridge','Dead bug','Calf raise','Reverse lunge','Push-up','Bird dog','Glute bridge','Crunch','Calf raise']
};
export const areas=['Legs','Chest','Back','Legs','Shoulders','Back','Legs','Chest','Back','Legs','Arms','Arms'];
export function plan(profile,history,variant=0){
 const {gear,goal,minutes,level,focus}=profile;
 const next=history.filter(s=>s.plan).length%2;
 const bodyOnly=gear==='Bodyweight';
 const area=bodyOnly?['Legs','Chest','Back','Glutes','Core','Calves','Legs','Chest','Core','Glutes','Core','Calves']:areas;
 const slots=[
  [0,1,2,3,4,5].map(i=>i+6*next),
  bodyOnly?[7,2,4,8,1,10]:[1,2,4,10,11,7],
  bodyOnly?[0,3,6,5,10,4]:[0,3,6,9,2,4]
 ][variant];
 if(!variant&&focus&&focus!=='Balanced'){
  const targets=area.map((a,i)=>i).filter(i=>area[i]===focus);
  const names=new Set();
  const order=[...targets.slice(0,2),...slots,...targets].filter(i=>{
   const name=moves[gear][i];
   if(names.has(name))return false;
   names.add(name);return true;
  });
  slots.splice(0,slots.length,...order);
 }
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
  return {name,area:area[i],rows,hint};
 });
 return {title:[focus&&focus!=='Balanced'?focus+' focus':'Full body '+(next?'B':'A'),bodyOnly?'Upper & core':'Upper body',bodyOnly?'Legs & core':'Lower body'][variant],groups};
}

export function distribution(groups){
 const counts={};let total=0;
 for(const g of groups){counts[g.area]=(counts[g.area]||0)+g.rows.length;total+=g.rows.length}
 let prior=0;
 return Object.entries(counts).sort((a,b)=>b[1]-a[1]).map(([area,count])=>{
  const before=Math.round(prior*100/total);prior+=count;
  return [area,Math.round(prior*100/total)-before];
 });
}
