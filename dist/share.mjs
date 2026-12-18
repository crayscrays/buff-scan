import {figure} from './muscles.mjs?v=flex1';
const key=n=>n.trim().toLowerCase();
const best=rows=>rows.reduce((a,b)=>+b.kg>+a.kg||(+b.kg===+a.kg&&+b.reps>+a.reps)?b:a);
const load=r=>+r.kg?+r.kg+' kg':r.kg===''?'':'BW';
const plural=(n,label)=>n+' '+label+(Number(n)===1?'':'s');
export function performance(rows){
 const r=best(rows),same=rows.every(x=>load(x)===load(r)&&+x.reps===+r.reps);
 return plural(rows.length,'set')+(same?' × ':' · best ')+plural(+r.reps,'rep')+(load(r)?' × '+(load(r)==='BW'?'bodyweight':load(r)):'');
}
function day(date){
 const d=new Date(date);
 return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;
}
export function story(s,history){
 const today=day(s.date),days=new Set([today]),weights=new Map(),reps=new Map();
 for(const x of history){
  if(!x.groups?.length||x.date>=s.date||(s.id&&s.id===x.id))continue;
  days.add(day(x.date));
  for(const g of x.groups)for(const r of g.rows){
   const name=key(g.name),k=name+'|'+load(r);
   weights.set(name,Math.max(weights.get(name)||0,+r.kg));
   reps.set(k,Math.max(reps.get(k)||0,+r.reps));
  }
 }
 const records=s.groups.map(g=>{
  const r=best(g.rows),name=key(g.name),k=name+'|'+load(r);
  if(weights.has(name)&&+r.kg>weights.get(name))return 'Weight PR';
  return reps.has(k)&&+r.reps>reps.get(k)?'Rep PR':'';
 });
 let streak=1;
 while(days.has(today-streak))streak++;
 const week=Array.from({length:7},(_,i)=>days.has(today-6+i));
 const targets=[...new Set(s.groups.map(g=>g.area).filter(Boolean))];
 return {targets,records,week,streak,attendance:plural(week.filter(Boolean).length,'day')+' in the last 7'};
}
const lime='#d5fa48',white='#f7f9f4',muted='#ccd2cb';
export function paint(canvas,s,data,format,photo,map){
 const sticker=format==='Sticker',square=format==='Square';
 const count=s.groups.length,limit=sticker?count:square?6:10,n=Math.min(count,limit);
 const W=canvas.width=1080,H=canvas.height=sticker?430+n*146:square?1080:1920,c=canvas.getContext('2d');
 function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function line(t,x,y,size,color=white,max=944,right=false,heavy=false){
  c.font=(heavy?'italic 950 ':'650 ')+size+'px "Helvetica Neue", Arial, sans-serif';
  c.textAlign=right?'right':'left';c.fillStyle=color;c.fillText(t,x,y,max);
 }
 if(sticker){
  c.shadowColor='#000c';c.shadowBlur=10;c.shadowOffsetY=2;
 }else{
  rect(0,0,W,H,'#101411');
  if(photo){
   const scale=Math.max(W/photo.width,H/photo.height);
   c.drawImage(photo,(W-photo.width*scale)/2,(H-photo.height*scale)/2,photo.width*scale,photo.height*scale);
  }
  const shade=c.createLinearGradient(0,0,0,H);
  shade.addColorStop(0,photo?'#06090744':'#263127');
  shade.addColorStop(.5,photo?'#060907b8':'#101411');
  shade.addColorStop(1,'#060907f5');rect(0,0,W,H,shade);
 }
 const compact=square&&n>=5;
 const foot=H-(sticker?50:square?Math.max(62,Math.floor((H-290-n*148)/2)):photo?215:Math.max(215,Math.floor((H-337-n*170)/2)));
 const step=Math.min(square?148:170,Math.floor((foot-(square?310:sticker?354:540)-(count>n?55:0))/n));
 const start=foot-75-n*step-(count>n?55:0);
 const top=start-(square?215:262);
 const date=new Date(s.date).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
 line(date.toUpperCase(),64,top+44,31,muted);
 line(data.targets.join(' · ')||s.plan||'Workout',62,top+119,58,white,map?640:940);
 const size=square?206:248;
 if(map)c.drawImage(map,1016-size,top-10,size,size);
 for(let i=0;i<7;i++)rect(64+i*34,top+158,24,24,data.week[i]?lime:'#70786f');
 line(data.attendance,322,top+181,33,white,420);
 s.groups.slice(0,n).forEach((g,i)=>{
  const y=start+i*step;
  rect(64,y,952,2,'#ffffff42');
  line(g.name,64,y+step*.42,compact?38:46,white,data.records[i]?710:948);
  if(data.records[i])line(data.records[i],1016,y+step*.42,35,lime,220,true);
  line(performance(g.rows),64,y+step*.8,compact?34:40,lime,940);
 });
 if(count>n)line('+ '+(count-n)+' more exercises',64,start+n*step+40,34,muted);
 line('buff scan',64,foot,40,white,245,false,true);
 const notes=[];
 if(s.groups.some(g=>/dumbbell/i.test(g.name)))notes.push('Dumbbells · total load');
 if(data.streak>1)notes.push(data.streak+'-day streak');
 line(notes.join('   /   '),1016,foot,32,white,695,true);
}
export function mountCard(panel,s,history,ready){
 const canvas=panel.querySelector('canvas'),data=story(s,history);
 let format='Story',photo,map,revision=0;
 canvas.setAttribute('aria-label',[...data.targets,data.attendance,...s.groups.map(g=>g.name+' '+performance(g.rows))].join('. '));
 const ui=panel.querySelector('.formats'),share=panel.querySelector('[data-act=share]');
 const file=ui.querySelector('input'),photoBtn=ui.querySelector('[data-photo]');
 function draw(){
  const id=++revision;
  ready(null);share.disabled=true;
  ui.querySelectorAll('[data-size]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.size===format));
  photoBtn.hidden=format==='Sticker';
  paint(canvas,s,data,format,photo,map);
  canvas.toBlob(blob=>{
   if(id!==revision||!canvas.isConnected)return;
   ready(blob);share.disabled=!blob;
   if(!blob)panel.querySelector('output').textContent='Image unavailable.';
  });
 }
 ui.onclick=e=>{
  const b=e.target.dataset;
  if(b.size)format=b.size;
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
 const parts=new Set(data.targets);
 if(parts.size){
  const img=new Image();
  img.onload=()=>{if(canvas.isConnected){map=img;draw()}};
  img.src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="388" height="388" viewBox="0 0 194 194">'+figure(false,parts)+figure(true,parts)+'</svg>');
 }
}

