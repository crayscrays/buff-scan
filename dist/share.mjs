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
export function story(s,history){
 const past=history.filter(x=>x.groups&&x.date<s.date&&(!s.id||x.id!==s.id)).sort((a,b)=>b.date.localeCompare(a.date));
 const days=new Set([day(s.date),...past.map(x=>day(x.date))]);
 const monday=d=>d-((d+3)%7);
 const weeks=new Set([...days].map(monday));
 let streak=1;
 while(weeks.has(monday(day(s.date))-7*streak))streak++;
 const title=s.plan?.replace(/^Legs focus$/,'Leg day')||'Workout';
 let record,gain;
 for(const g of s.groups){
  const prior=past.flatMap(x=>x.groups.filter(a=>key(a.name)===key(g.name))).flatMap(x=>x.rows);
  if(!prior.length)continue;
  const r=best(g.rows),prev=best(prior);
  if(+r.kg>+prev.kg&&(!record||+r.kg>record.weight))
   record={tag:'Personal record',big:load(r),detail:g.name+' · '+r.reps+' reps',weight:+r.kg};
  const same=prior.filter(x=>load(x)===load(r));
  if(same.length&&+r.reps>+best(same).reps){
   const delta=r.reps-best(same).reps;
   if(!gain||gain.delta<delta)gain={tag:'Rep record',big:'+'+delta+' rep'+(delta===1?'':'s'),detail:g.name+(load(r)?' · '+load(r):''),delta};
  }
 }
 const consistency={tag:streak>1?'Training streak':'This week',big:streak>1?streak+' weeks':[...days].filter(d=>d>=monday(day(s.date))).length+' / 7',detail:streak>1?'Consecutive weeks trained':'Training days'};
 const achievement=record||gain||{tag:'Session logged',big:best(s.groups[0].rows).reps+' reps',detail:s.groups[0].name};
 if(!record&&!gain){
  const r=best(s.groups[0].rows);
  achievement.tag='Featured set';achievement.big=+r.kg?load(r):r.reps+' reps';
  achievement.detail=s.groups[0].name+(+r.kg?' · '+r.reps+' reps':'');
 }
 return {days,start:monday(day(s.date))-49,mode:record||gain?'Achievement':streak>1?'Consistency':'Performance',
 Performance:{tag:s.guidedComplete?'Workout complete':'Session logged',big:title,detail:s.groups.length+' exercise'+(s.groups.length===1?'':'s')+'  ·  '+s.groups.reduce((n,g)=>n+g.rows.length,0)+' sets'},
 Achievement:achievement,Consistency:consistency};
}
const lime='#d5fa48',white='#f7f9f4',muted='#b6bfb7';
export function paint(canvas,s,data,mode,square,photo,map){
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
 const top=square?76:154,hero=data[mode],calendar=mode==='Consistency',side=calendar||map;
 const date=new Date(s.date).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
 line(hero.tag.toUpperCase(),64,top,34,lime,580);
 line(date.toUpperCase(),1016,top,32,white,360,true);
 const y=square?258:522,limit=side?610:936;
 const big=hero.big.toUpperCase();
 const words=big.split(' '),split=!square&&big.length>8&&words.length>1;
 if(split)line(words.slice(0,-1).join(' '),58,y-157,166,white,limit,false,true);
 line(split?words.at(-1):big,54,y,square?148:178,lime,limit,false,true);
 line(hero.detail,66,y+(square?61:86),square?38:44,white,side?620:940);
 if(calendar){
  for(let i=0;i<56;i++)rect(707+Math.floor(i/7)*40,y-151+i%7*34,30,25,data.days.has(data.start+i)?lime:'#535d54');
 }else if(map)c.drawImage(map,square?741:684,square?99:266,square?261:344,square?261:344);
 const start=square?411:804,end=H-(square?137:245);
 line('EXERCISE',64,start,28,muted);line('SETS × REPS × WEIGHT',1016,start,28,muted,460,true);
 const cap=square?7:10,n=Math.min(s.groups.length,cap),more=s.groups.length>n;
 const step=Math.min(square?111:146,(end-start)/(n+Number(more)));
 s.groups.slice(0,n).forEach((g,i)=>{
  const pos=start+22+i*step;
  rect(64,pos,952,2,'#ffffff38');
  line(g.name,64,pos+step*.64,41,white,516);
  line(performance(g.rows),1016,pos+step*.64,41,lime,406,true);
 });
 if(more)line('+ '+(s.groups.length-n)+' more',64,start+step*n+step*.7,32,muted);
 const foot=H-(square?58:142);
 for(let i=0;i<3;i++){c.save();c.translate(72+i*18,foot-32);c.transform(1,0,-.28,1,0,0);rect(0,0,12,31,lime);c.restore()}
 line('buff scan',135,foot,40,white,300,false,true);
 if(s.groups.some(g=>/dumbbell/i.test(g.name)))line('Dumbbells · total load',1016,foot,28,muted,500,true);
}
export function mountCard(panel,s,history,ready){
 const canvas=panel.querySelector('canvas'),data=story(s,history);
 let mode=data.mode,square=false,photo,map,revision=0;
 const ui=panel.querySelector('.formats'),share=panel.querySelector('[data-act=share]');
 const file=ui.querySelector('input'),photoBtn=ui.querySelector('[data-photo]');
 function draw(){
  const id=++revision;
  ready(null);share.disabled=true;
  ui.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
  ui.querySelectorAll('[data-size]').forEach(b=>b.setAttribute('aria-pressed',(b.dataset.size==='Square')===square));
  paint(canvas,s,data,mode,square,photo,map);
  canvas.toBlob(blob=>{
   if(id!==revision||!canvas.isConnected)return;
   ready(blob);share.disabled=!blob;
   if(!blob)panel.querySelector('output').textContent='Image unavailable.';
  });
 }
 ui.onclick=e=>{
  const b=e.target.dataset;
  if(b.mode)mode=b.mode;
  else if(b.size)square=b.size==='Square';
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

