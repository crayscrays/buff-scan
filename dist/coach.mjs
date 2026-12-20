export const moves={
 Gym:['Leg press','Bench press','Seated row','Leg curl','Shoulder press','Lat pulldown','Squat','Dumbbell press','Bent-over row','Hip thrust','Biceps curl','Triceps pushdown'],
 Dumbbells:['Goblet squat','Dumbbell floor press','Dumbbell row','Dumbbell deadlift','Dumbbell shoulder press','Hammer curl','Dumbbell reverse lunge','Dumbbell floor press','Dumbbell row','Dumbbell hip thrust','Lateral raise','Biceps curl'],
 Bodyweight:['Bodyweight squat','Wall push-up','Prone W raise','Glute bridge','Dead bug','Calf raise','Reverse lunge','Push-up','Bird dog','Glute bridge','Crunch','Calf raise']
};
export const areas=['Legs','Chest','Back','Legs','Shoulders','Back','Legs','Chest','Back','Legs','Arms','Arms'];
const bodyAreas=['Legs','Chest','Back','Glutes','Core','Calves','Legs','Chest','Core','Glutes','Core','Calves'];
const neighbours={
 Arms:['Back','Chest','Shoulders'],Chest:['Shoulders','Arms','Core','Back'],Back:['Arms','Shoulders','Core','Chest'],
 Legs:['Glutes','Calves','Core'],Shoulders:['Back','Chest','Arms'],Core:['Glutes','Back','Legs'],
 Glutes:['Legs','Core','Calves'],Calves:['Legs','Glutes','Core']
};
const extras={
 Gym:{Legs:['Leg extension','Romanian deadlift','Goblet squat'],Chest:['Incline bench press','Chest fly','Dumbbell floor press'],Back:['Dumbbell row','Face pull'],Arms:['Hammer curl'],Shoulders:['Lateral raise','Dumbbell shoulder press']},
 Dumbbells:{Legs:['Lunge'],Glutes:['Glute bridge']},
 Bodyweight:{}
};
function pool(gear){
 const entries=new Map();
 const include=(name,area)=>{if(!entries.has(name))entries.set(name,{name,area})};
 moves[gear].forEach((name,i)=>include(name,gear==='Bodyweight'?bodyAreas[i]:gear==='Dumbbells'&&i===5?'Arms':areas[i]));
 for(const [area,names] of Object.entries(extras[gear]))for(const name of names)include(name,area);
 moves.Bodyweight.forEach((name,i)=>include(name,bodyAreas[i]));
 return [...entries.values()];
}
export function alternatives(profile,groups,index){
 const current=groups[index];
 if(!current||current.rows.some(r=>r.done))return [];
 const used=new Set(groups.map(g=>g.name.toLowerCase()));
 const available=pool(profile.gear).filter(x=>!used.has(x.name.toLowerCase()));
 return available.filter(x=>x.area===current.area).slice(0,3);
}
export function plan(profile,history,variant=0){
 const {gear,minutes,level,focus}=profile;
 const next=history.filter(s=>s.plan).length%2;
 const bodyOnly=gear==='Bodyweight',all=pool(gear);
 const slots=[
  [0,1,2,3,4,5].map(i=>i+6*next),
  bodyOnly?[7,2,4,8,1,10]:[1,2,4,10,11,7],
  bodyOnly?[0,3,6,5,10,4]:[0,3,6,9,2,4]
 ][variant];
 const focused=!variant&&focus&&neighbours[focus];
 const size=minutes===20?3:minutes===35?4:6;
 const selected=[];
 function take(item){
  if(item&&selected.length<size&&!selected.includes(item))selected.push(item);
 }
 if(focused){
  const primary=all.filter(x=>x.area===focus);
  if(gear==='Gym'&&focus==='Chest')primary.splice(1,0,primary.splice(primary.findIndex(x=>x.name==='Chest fly'),1)[0]);
  primary.slice(0,3).forEach(take);
  const support=neighbours[focus].map(a=>all.filter(x=>x.area===a));
  for(let i=0;i<size;i++)for(const list of support)take(list[i]);
  primary.forEach(take);
 }else{
  for(const i of slots)take(all.find(x=>x.name===moves[gear][i]));
  if(selected.length<size)all.filter(x=>slots.some(i=>x.area===all.find(y=>y.name===moves[gear][i])?.area)).forEach(take);
 }
 const count=level==='New'||minutes===20?2:3;
 const groups=selected.map(item=>prescribe(profile,history,item,count));
 const support=[...new Set(groups.filter(g=>g.area!==focus).map(g=>g.area))];
 const reason=focused?(support.length?focus+' first · also '+support.join(', '):'Every exercise targets '+focus.toLowerCase()):'';
 return {title:[focused?focus+' focus':'Full body '+(next?'B':'A'),bodyOnly?'Upper & core':'Upper body',bodyOnly?'Legs & core':'Lower body'][variant],groups,reason};
}
export function prescribe(profile,history,{name,area},count){
 const {goal}=profile,body=moves.Bodyweight.includes(name);
 const low=goal==='Strength'?6:goal==='Muscle'?10:12,high=low+2;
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
    const weakest=rows.reduce((a,b)=>+a.reps<=+b.reps?a:b);
    if(+weakest.reps<high){weakest.reps=String(+weakest.reps+1);hint='Aim for one extra rep'}
    else if(!body&&comfortable(last)&&comfortable(past[1]))hint='Ready to try the next weight? Edit kg and aim for '+low+' reps.';
    else hint='Repeat if comfortable';
   }
  }
  if(last){
   const summary=last.rows.map(r=>(+r.kg?r.kg+' kg × ':'')+r.reps);
   const detail=new Set(summary).size===1?summary.length+' × '+summary[0]:summary.join(' · ');
   hint='Last time · '+detail+' reps. '+hint;
  }
  return {name,area,rows,hint};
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
