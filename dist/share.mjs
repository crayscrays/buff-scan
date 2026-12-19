import {figure} from './muscles.mjs?v=flex1';
const key=n=>n.trim().toLowerCase();
const load=r=>+r.kg?+r.kg+' kg':r.kg===''?'':'BW';
const plural=(n,label)=>n+' '+label+(Number(n)===1?'':'s');
export function liftRow(g){
 const dumbbell=/\bdumbbells?\b/i.test(g.name);
 const name=g.name.replace(/\bdumbbells?\b/i,'').trim().replace(/^./,v=>v.toUpperCase())||g.name;
 const reps=g.rows.map(r=>+r.reps),kg=g.rows.map(r=>r.kg===''?'–':+r.kg||'BW');
 const same=a=>a.every(v=>v===a[0]);
 return {name,dumbbell,sets:g.rows.length,
  reps:same(reps)?String(reps[0]):reps.join(' · '),
  kg:same(kg)?String(kg[0]):kg.join(' · ')};
}
function liftLayout(c,groups){
 c.font='650 42px "Helvetica Neue",Arial,sans-serif';
 const width=t=>Math.ceil(c.measureText(t).width);
 const items=groups.map(liftRow);
 const names=Math.max(230,...items.map(r=>width(r.name)+(r.dumbbell?72:0)));
 const reps=Math.max(130,...items.map(r=>width(r.reps)));
 const kg=Math.max(100,...items.map(r=>width(r.kg)));
 const sets=Math.max(100,...items.map(r=>width(String(r.sets))));
 const minimum=108+names+sets+reps+kg+3*36;
 const W=Math.max(1080,minimum),gap=36+Math.floor((W-minimum)/3);
 const repsEnd=W-54-kg-gap;
 return {items,W,repsEnd,setsEnd:repsEnd-reps-gap};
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
export function paint(canvas,s,map,transparent=false){
 const groups=s.groups.map(g=>({...g,lines:runs(g.rows)}));
 const rows=groups.flatMap(g=>g.lines),total=rows.reduce((n,r)=>n+r.sets,0);
 const c=canvas.getContext('2d'),layout=liftLayout(c,groups);
 const offset=map?470:0,W=canvas.width=layout.W,H=canvas.height=360+groups.length*112+offset;
 function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function text(t,x,y,size,color=white,width=970,align='left',heavy=false){
  c.font=(heavy?'italic 900 ':'650 ')+size+'px "Helvetica Neue",Arial,sans-serif';
  c.textAlign=align;c.fillStyle=color;c.fillText(String(t),x,y);
 }
 if(transparent){c.shadowColor='#000a';c.shadowBlur=7;c.shadowOffsetY=2}
 else{
  const bg=c.createLinearGradient(0,0,W*.4,H);
  bg.addColorStop(0,'#27352b');bg.addColorStop(.55,'#141a16');bg.addColorStop(1,'#0d110e');
  c.beginPath();c.roundRect(0,0,W,H,56);c.fillStyle=bg;c.fill();
  c.strokeStyle='#ffffff24';c.lineWidth=3;c.stroke();
 }
 const date=new Date(s.date).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
 text('buff scan',54,88,49,white,300,'left',true);
 text(date.toUpperCase(),W-54,85,37,muted,490,'right');
 if(map)c.drawImage(map,(W-450)/2,130,450,450);
  const end=W-54;
  text('EXERCISE',54,185+offset,32,muted);
  text('SETS',layout.setsEnd,185+offset,32,muted,130,'right');
  text('REPS',layout.repsEnd,185+offset,32,muted,160,'right');
  text('KG',end,185+offset,32,muted,130,'right');
  let y=214+offset;
  for(const r of layout.items){
   rect(54,y,W-108,2,'#ffffff50');
   if(r.dumbbell){
    rect(54,y+53,56,7,lime);
    for(const x of [54,102])rect(x,y+44,8,25,lime);
    for(const x of [65,91])rect(x,y+36,8,41,lime);
   }
   text(r.name,r.dumbbell?126:54,y+71,42,white);
   text(r.sets,layout.setsEnd,y+71,42,white,undefined,'right');
   text(r.reps,layout.repsEnd,y+71,42,white,undefined,'right');
   text(r.kg,end,y+71,42,lime,undefined,'right');
   y+=112;
  }
  rect(54,y,W-108,2,'#ffffff50');
  text(plural(total,'set')+' total',54,y+82,36,white);
  const note=[layout.items.some(r=>r.dumbbell)?'Dumbbells · total load':'',rows.some(r=>r.weight==='BW')?'BW = bodyweight':''].filter(Boolean).join('   /   ');
  text(note,end,y+82,31,muted,650,'right');
}
export function muscleTargets(groups){
 const patterns=[
  [/calf/i,'Calves'],[/hip thrust|glute bridge/i,'Glutes'],[/leg curl|squat|lunge|deadlift|leg press|leg extension/i,'Legs'],
  [/shoulder|lateral raise|face pull/i,'Shoulders'],[/curl|triceps|dips/i,'Arms'],
  [/push-up|bench press|floor press|chest fly|dumbbell press/i,'Chest'],
  [/pull-up|pulldown|row|prone w/i,'Back'],[/crunch|leg raise|bird dog|dead bug/i,'Core']
 ];
 return new Set(groups.map(g=>g.area||patterns.find(([test])=>test.test(g.name))?.[1]).filter(Boolean));
}
export function mountCard(panel,s,ready){
 const canvas=panel.querySelector('canvas'),parts=muscleTargets(s.groups);
 const share=panel.querySelector('[data-act=share]'),download=panel.querySelector('[data-download]'),toggle=panel.querySelector('[data-clear]');
 const diagram=panel.querySelector('[data-map]');
 diagram.disabled=true;diagram.checked=!!parts.size;
 let map,current,revision=0;
 canvas.setAttribute('aria-label',[...parts,...s.groups.map(g=>g.name+' '+plural(g.rows.length,'set')+' '+g.rows.map(r=>r.reps+' reps '+load(r)).join(', '))].join('. '));
 download.onclick=()=>{
  if(!current)return;
  const a=document.createElement('a');
  a.href=URL.createObjectURL(current);
  a.download='buff-scan-'+s.date.slice(0,10)+(toggle.checked?'-transparent':'')+'.png';
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 };
 function draw(){
  const id=++revision;
  current=null;ready(null);share.disabled=download.disabled=true;
  paint(canvas,s,diagram.checked?map:null,toggle.checked);
  canvas.style.width=canvas.width/3.25+'px';
  canvas.toBlob(blob=>{
   if(id!==revision||!canvas.isConnected)return;
   ready(blob);share.disabled=download.disabled=!blob;current=blob;
   if(!blob)panel.querySelector('output').textContent='Image unavailable.';
  });
 }
 diagram.onchange=toggle.onchange=draw;
 if(!parts.size)return draw();
 const img=new Image();
 toggle.disabled=true;
 img.onload=()=>{if(canvas.isConnected){map=img;diagram.disabled=false;toggle.disabled=false;draw()}};
 img.onerror=()=>{if(canvas.isConnected){diagram.checked=false;toggle.disabled=false;draw();panel.querySelector('output').textContent='Muscle diagram unavailable.'}};
 img.src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="970" height="970" viewBox="0 0 194 194">'+figure(false,parts)+figure(true,parts)+'</svg>');
}
