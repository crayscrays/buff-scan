import {figure} from './muscles.mjs?v=flex1';
const key=n=>n.trim().toLowerCase();
const best=rows=>rows.reduce((a,b)=>+b.kg>+a.kg||(+b.kg===+a.kg&&+b.reps>+a.reps)?b:a);
const load=r=>+r.kg?+r.kg+' kg':r.kg===''?'':'BW';
export function performance(rows){
 const r=best(rows),same=rows.every(x=>load(x)===load(r)&&+x.reps===+r.reps);
 return (same?rows.length+' × ':'Best · ')+ +r.reps+(load(r)?' × '+load(r):' reps');
}
function day(date){
 const d=new Date(date);
 return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;
}
const monday=d=>d-((d+3)%7);
const plural=(n,label)=>n+' '+label+(n===1?'':'s');
const titles={
 weight:['New high','Heavier','Raising the bar','Personal best','More weight','New max load'],
 reps:['Rep best','Rep record','More reps','New rep best','Going further'],
 week:['On a roll','Locked in','Week by week','Keeping pace','In rhythm'],
 back:['Back at it','The return','Back in action'],
 first:['New move','First take','Something new'],
 daily:['Showed up','Put in work','In the books','Clocked in','Kept at it','Another round','Work done','Session banked']
};
export function story(s,history){
 const sessions=history.filter(x=>x.groups?.length&&x.date<s.date&&(!s.id||s.id!==x.id)).sort((a,b)=>a.date.localeCompare(b.date));
 sessions.push(s);
 const days=new Set(),recent=[],weights=new Map(),reps=new Map(),plans=new Map();
 let streak=0,last,hero;
 for(const [i,x] of sessions.entries()){
  const d=day(x.date),week=monday(d),newWeek=last===undefined||week!==monday(last);
  if(newWeek)streak=last!==undefined&&week-monday(last)===7?streak+1:1;
  days.add(d);
  const tag=x.plan?.replace(/^Legs focus$/,'Leg day')||'Workout';
  const count=(plans.get(tag)||0)+1;
  plans.set(tag,count);
  const n=i+1;
  let record,gain,discovery;
  for(const g of x.groups){
   const name=key(g.name),prev=weights.get(name);
   if(prev===undefined){discovery??=g.name;continue}
   for(const r of g.rows){
    if(+r.kg>prev&&(!record||+r.kg>record.kg))record={kg:+r.kg,detail:g.name+' · '+load(r)+' (+'+Number((r.kg-prev).toFixed(3))+' kg)'};
    const old=reps.get(name+'|'+load(r)),delta=r.reps-old;
    if(delta>0&&(!gain||delta>gain.delta))gain={delta,detail:g.name+' · +'+plural(delta,'rep')+(load(r)?' at '+load(r):'')};
   }
  }
  for(const g of x.groups)for(const r of g.rows){
   const name=key(g.name),k=name+'|'+load(r);
   weights.set(name,Math.max(weights.get(name)||0,+r.kg));
   reps.set(k,Math.max(reps.get(k)||0,+r.reps));
  }
  const pick=(type,fallback)=>titles[type].find(t=>!recent.includes(t))||fallback;
  let big,detail;
  if(!i){big='Day one';detail='First workout logged'}
  else if(record){big=pick('weight','Session #'+n);detail=record.detail}
  else if(gain){big=pick('reps','Session #'+n);detail=gain.detail}
  else if(n%10===0||n===5){big=n+' workouts';detail='Since '+new Date(sessions[0].date).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})}
  else if(d-last>=14){big=pick('back','Session #'+n);detail='First session in '+(d-last)+' days'}
  else if(newWeek&&streak>1){big=pick('week','Week '+streak);detail=streak+' consecutive weeks of training'}
  else if(discovery){big=pick('first','Session #'+n);detail='First logged · '+discovery}
  else {big=pick('daily','Workout #'+n);detail=x.plan?tag+' #'+count+' · '+plural(x.groups.reduce((a,g)=>a+g.rows.length,0),'set'):plural(x.groups.length,'exercise')+' · '+plural(x.groups.reduce((a,g)=>a+g.rows.length,0),'set')}
  if(recent.includes(big))big='Session #'+n;
  recent.push(big);
  if(recent.length>15)recent.shift();
  hero={tag,big,detail,days,streak,n,start:week-49};
  last=d;
 }
 return hero;
}

const lime='#d5fa48',white='#f7f9f4',muted='#b6bfb7';
export function paint(canvas,s,data,square,photo,map){
 const H=canvas.height=square?1080:1920,W=canvas.width=1080,c=canvas.getContext('2d');
 function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function line(t,x,y,size,color=white,max=944,right=false,heavy=false){
  c.font=(heavy?'italic 950 ':'650 ')+size+'px "Helvetica Neue", Arial, sans-serif';
  c.textAlign=right?'right':'left';c.fillStyle=color;c.fillText(t,x,y,max);
 }
 rect(0,0,W,H,'#101411');
 if(photo){
  const scale=Math.max(W/photo.width,H/photo.height);
  c.drawImage(photo,(W-photo.width*scale)/2,(H-photo.height*scale)/2,photo.width*scale,photo.height*scale);
 }else{
  const glow=c.createRadialGradient(900,190,0,900,190,850);
  glow.addColorStop(0,'#354332');glow.addColorStop(1,'#101411');rect(0,0,W,H,glow);
 }
 const shade=c.createLinearGradient(0,0,0,H);
 shade.addColorStop(0,photo?'#06090799':'#06090700');shade.addColorStop(.49,photo?'#060907ac':'#06090740');shade.addColorStop(1,'#060907fa');rect(0,0,W,H,shade);
 const top=square?76:154,hero=data,side=map;
 const date=new Date(s.date).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
 line(hero.tag.toUpperCase(),64,top,34,lime,580);
 line(date.toUpperCase(),1016,top,32,white,360,true);
 const y=square?258:522,limit=side?610:936;
 const big=hero.big.toUpperCase();
 const words=big.split(' '),split=!square&&big.length>8&&words.length>1;
 if(split)line(words.slice(0,-1).join(' '),58,y-157,166,white,limit,false,true);
 line(split?words.at(-1):big,54,y,square?148:178,lime,limit,false,true);
 line(hero.detail,66,y+(square?61:86),square?38:44,white,940);
 if(map)c.drawImage(map,square?741:684,square?94:224,square?201:324,square?201:324);
 const start=square?411:804,end=H-(square?210:430);
 line('EXERCISE',64,start,28,muted);line('SETS × REPS × WEIGHT',1016,start,28,muted,460,true);
 const cap=square?6:9,n=Math.min(s.groups.length,cap),more=s.groups.length>n;
 const step=Math.min(square?111:146,(end-start)/(n+Number(more)));
 s.groups.slice(0,n).forEach((g,i)=>{
  const pos=start+22+i*step;
  rect(64,pos,952,2,'#ffffff38');
  line(g.name,64,pos+step*.64,41,white,516);
  line(performance(g.rows),1016,pos+step*.64,41,lime,406,true);
 });
 if(more)line('+ '+(s.groups.length-n)+' more',64,start+step*n+step*.7,32,muted);
 const foot=H-(square?58:202),base=foot-(square?82:138);
 const pitch=square?12:17;
 for(let i=0;i<56;i++)rect(64+Math.floor(i/7)*pitch,base-4*pitch+i%7*pitch,pitch-3,pitch-3,data.days.has(data.start+i)?lime:'#424b43');
 const label=data.streak>1?data.streak+'-week streak':plural(data.days.size,'training day');
 line(label+'  /  '+plural(data.n,'workout'),square?185:230,base+6,34,white,770);

 for(let i=0;i<3;i++){c.save();c.translate(72+i*18,foot-32);c.transform(1,0,-.28,1,0,0);rect(0,0,12,31,lime);c.restore()}
 line('buff scan',135,foot,40,white,300,false,true);
 if(s.groups.some(g=>/dumbbell/i.test(g.name)))line('Dumbbells · total load',1016,foot,28,muted,500,true);
}
export function mountCard(panel,s,history,ready){
 const canvas=panel.querySelector('canvas'),data=story(s,history);
 let square=false,photo,map,revision=0;
 canvas.setAttribute('aria-label',[data.tag,data.big,data.detail,...s.groups.map(g=>g.name+' '+performance(g.rows))].join('. '));
 const ui=panel.querySelector('.formats'),share=panel.querySelector('[data-act=share]');
 const file=ui.querySelector('input'),photoBtn=ui.querySelector('[data-photo]');
 function draw(){
  const id=++revision;
  ready(null);share.disabled=true;
  ui.querySelectorAll('[data-size]').forEach(b=>b.setAttribute('aria-pressed',(b.dataset.size==='Square')===square));
  paint(canvas,s,data,square,photo,map);
  canvas.toBlob(blob=>{
   if(id!==revision||!canvas.isConnected)return;
   ready(blob);share.disabled=!blob;
   if(!blob)panel.querySelector('output').textContent='Image unavailable.';
  });
 }
 ui.onclick=e=>{
  const b=e.target.dataset;
  if(b.size)square=b.size==='Square';
  else if('photo' in b){
   if(!photo)return file.click();
   photo=null;file.value='';photoBtn.textContent='Add photo';
  }else return;
  draw();
 };
 file.onchange=async()=>{
  if(!file.files.length)return;
  const url=URL.createObjectURL(file.files[0]),img=new Image();
  try{img.src=url;await img.decode();photo=img;photoBtn.textContent='Remove photo';draw()}
  catch{panel.querySelector('output').textContent='Try a JPEG or PNG photo.'}
  finally{URL.revokeObjectURL(url)}
 };
 draw();
 const parts=new Set(s.groups.map(g=>g.area).filter(Boolean));
 if(parts.size){
  const img=new Image();
  img.onload=()=>{if(canvas.isConnected){map=img;draw()}};
  img.src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="388" height="388" viewBox="0 0 194 194">'+figure(false,parts)+figure(true,parts)+'</svg>');
 }
}

