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
 const today=day(s.date),days=new Set([today]);
 for(const x of history)if(x.groups?.length&&x.date<s.date&&(!s.id||x.id!==s.id))days.add(day(x.date));
 let streak=1;
 while(days.has(today-streak))streak++;
 const week=Array.from({length:7},(_,i)=>days.has(today-6+i));
 const targets=[...new Set(s.groups.map(g=>g.area).filter(Boolean))];
 return {targets,week,streak,today,attendance:plural(week.filter(Boolean).length,'day')+' in the last 7'};
}
export function runs(rows){
 const out=[];
 for(const row of rows){
  const last=out.at(-1),weight=load(row)||'–';
  if(last&&last.weight===weight&&last.reps===+row.reps)last.sets++;
  else out.push({sets:1,reps:+row.reps,weight});
 }
 return out;
}
const lime='#d5fa48',white='#fafbf8',muted='#c2cac4';
export function paint(canvas,s,data,format,photo,map){
 const table=format==='Lifts',body=format==='Muscles';
 const groups=s.groups.map(g=>({...g,lines:runs(g.rows)}));
 const rows=groups.flatMap(g=>g.lines),total=rows.reduce((n,r)=>n+r.sets,0);
 const W=canvas.width=1080,H=canvas.height=table?Math.max(650,390+rows.length*112):body?1280:820,c=canvas.getContext('2d');
 function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function text(t,x,y,size,color=white,width=970,align='left',heavy=false){
  c.font=(heavy?'italic 900 ':'650 ')+size+'px "Helvetica Neue",Arial,sans-serif';
  c.textAlign=align;c.fillStyle=color;c.fillText(String(t),x,y,width);
 }
 if(photo){
  const scale=Math.max(W/photo.width,H/photo.height);
  c.drawImage(photo,(W-photo.width*scale)/2,(H-photo.height*scale)/2,photo.width*scale,photo.height*scale);
  rect(0,0,W,H,'#061008a8');
 }else{c.shadowColor='#000a';c.shadowBlur=7;c.shadowOffsetY=2}
 const date=new Date(s.date).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
 text('buff scan',54,88,49,white,300,'left',true);
 text(date.toUpperCase(),1026,85,37,muted,490,'right');
 if(body){
  if(map)c.drawImage(map,100,128,880,880);
  rect(54,1036,972,2,'#ffffff50');
  [groups.length,total,rows.reduce((n,r)=>n+r.sets*r.reps,0)].forEach((v,i)=>{
   text(v,216+i*324,1150,89,lime,296,'center');
   text(['Exercises','Sets','Reps'][i],216+i*324,1210,39,white,296,'center');
  });
 }else if(table){
  const top=190;
  text('EXERCISE',54,top,32,muted);
  ['SETS','REPS','WEIGHT'].forEach((v,i)=>text(v,[612,766,1026][i],top,32,muted,180,'right'));
  let y=top+30;
  for(const g of groups){
   rect(54,y,972,2,'#ffffff50');
   g.lines.forEach(({sets,reps,weight},i)=>{
    if(!i){
     const words=g.name.split(' ');
     if(g.name.length>19&&words.length>1){
      const split=words.slice(1).reduce((best,_,j)=>Math.abs(words.slice(0,j+1).join(' ').length-g.name.length/2)<Math.abs(words.slice(0,best).join(' ').length-g.name.length/2)?j+1:best,1);
      text(words.slice(0,split).join(' '),54,y+45,38,white,435);
      text(words.slice(split).join(' '),54,y+89,38,white,435);
     }else text(g.name,54,y+72,44,white,435);
    }
    text(sets,612,y+72,50,white,105,'right');
    text(reps,766,y+72,50,white,125,'right');
    text(weight,1026,y+72,50,lime,224,'right');
    y+=112;
   });
  }
  rect(54,y,972,2,'#ffffff50');
  text(plural(total,'set')+' total',54,y+82,40,white,360);
  const note=[groups.some(g=>/dumbbell/i.test(g.name))?'Dumbbells · total load':'',rows.some(r=>r.weight==='BW')?'BW = bodyweight':''].filter(Boolean).join('   /   ');
  text(note,1026,y+82,31,muted,590,'right');
 }else{
  text(data.attendance,54,241,76,white);
  data.week.forEach((hit,i)=>{
   const d=new Date((data.today-6+i)*86400000),x=120+140*i;
   text(['SUN','MON','TUE','WED','THU','FRI','SAT'][d.getUTCDay()],x,365,31,muted,120,'center');
   c.beginPath();c.arc(x,465,56,0,Math.PI*2);c.fillStyle=hit?lime:'#46504b';c.fill();
   text(d.getUTCDate(),x,482,48,hit?'#101510':white,104,'center');
  });
  rect(54,609,972,2,'#ffffff50');
  text('Current streak',54,727,47,white,490);
  text(plural(data.streak,'day'),1026,729,64,lime,460,'right');
 }
}

export function mountCard(panel,s,history,ready){
 const canvas=panel.querySelector('canvas'),data=story(s,history);
 let format='Lifts',photo,map,revision=0;

 const ui=panel.querySelector('.formats'),share=panel.querySelector('[data-act=share]');
 const download=panel.querySelector('[data-download]'),muscles=ui.querySelector('[data-size="Muscles"]');
 let current;
 muscles.hidden=!data.targets.length;
 muscles.disabled=true;
 download.onclick=()=>{
  if(!current)return;
  const a=document.createElement('a');
  a.href=URL.createObjectURL(current);
  a.download='buff-scan-'+format.toLowerCase()+'-'+s.date.slice(0,10)+'.png';
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 };
 const file=ui.querySelector('input'),photoBtn=ui.querySelector('[data-photo]');
 function draw(){
  const id=++revision;
  ready(null);share.disabled=download.disabled=true;
  ui.querySelectorAll('[data-size]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.size===format));
  canvas.setAttribute('aria-label',format==='Muscles'?data.targets.join(', '):format==='Days'?data.attendance+', '+plural(data.streak,'day')+' in a row':s.groups.map(g=>g.name+' '+g.rows.map(r=>r.reps+' reps '+load(r)).join(', ')).join('. '));
  paint(canvas,s,data,format,photo,map);
  canvas.toBlob(blob=>{
   if(id!==revision||!canvas.isConnected)return;
   ready(blob);share.disabled=download.disabled=!blob;current=blob;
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
  img.onload=()=>{if(canvas.isConnected){map=img;muscles.disabled=false;if(format==='Muscles')draw()}};
  img.onerror=()=>{muscles.hidden=true};
  img.src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="970" height="970" viewBox="0 0 194 194">'+figure(false,parts)+figure(true,parts)+'</svg>');
 }
}
