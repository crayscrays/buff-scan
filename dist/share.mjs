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
export function paint(canvas,s){
 const groups=s.groups.map(g=>({...g,lines:runs(g.rows)}));
 const rows=groups.flatMap(g=>g.lines),total=rows.reduce((n,r)=>n+r.sets,0);
 const c=canvas.getContext('2d'),layout=liftLayout(c,groups);
 const offset=0,W=canvas.width=layout.W,H=canvas.height=360+groups.length*112+offset;
 function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function text(t,x,y,size,color=white,width=970,align='left',heavy=false){
  c.font=(heavy?'italic 900 ':'650 ')+size+'px "Helvetica Neue",Arial,sans-serif';
  c.textAlign=align;c.fillStyle=color;c.fillText(String(t),x,y);
 }
 c.fillStyle='#111612';c.fillRect(0,0,W,H);
 const date=new Date(s.date).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
 text('buff scan',54,88,49,white,300,'left',true);
 text(date.toUpperCase(),W-54,85,37,muted,490,'right');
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
export function topSet(g){
 return g.rows.reduce((a,b)=>+b.kg>+a.kg||(+b.kg===+a.kg&&+b.reps>+a.reps)?b:a);
}
const ink='#101310';
export function art(canvas,s,featured){
 const W=canvas.width=1080,H=canvas.height=featured?1350:1920,c=canvas.getContext('2d');
 const rows=s.groups.flatMap(g=>g.rows),date=new Date(s.date).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}).toUpperCase();
 const accent=featured?ink:lime;
 function write(str,x,y,size,color=accent,align='left',max=928,bold=false){
  c.font=(bold?'italic 900 ':'600 ')+size+'px "Helvetica Neue",Arial,sans-serif';
  c.fillStyle=color;c.textAlign=align;c.fillText(String(str),x,y,max);
 }
 function box(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 box(0,0,W,H,featured?'#e0fb5a':'#0c0f0d');
 const head=featured?108:215;
 write('buff scan',72,head,58,accent,'left',420,true);
 write(date,1008,head,35,accent,'right');
 box(72,head+45,936,3,accent);
 if(featured){
  const r=topSet(featured),weighted=+r.kg>0;
  write(featured.name.toUpperCase(),69,298,83,ink,'left',935,true);
  write(weighted?'HEAVIEST SET':'MOST REPS IN ONE SET',76,438,36);
  write(weighted?r.kg:r.reps,48,776,390,ink,'left',730,true);
  write(weighted?'KG':'REPS',1000,776,96,ink,'right',215,true);
  write(weighted?'× '+plural(+r.reps,'rep'):(r.kg===''?'Load unrecorded':'Bodyweight'),72,904,90,ink,'left',900,true);
  box(72,1010,936,3,ink);
  write(plural(featured.rows.length,'set'),72,1115,56);
  write(plural(featured.rows.reduce((n,x)=>n+ +x.reps,0),'rep')+' total',1008,1115,56,ink,'right',610);
  if(/dumbbell/i.test(featured.name))write('Combined dumbbell weight',72,1240,36);
  return;
 }
 const title=s.plan?.replace(/ focus$/i,' day')|| (s.groups.length===1?s.groups[0].name:'Strength session');
 write(title.toUpperCase(),65,417,126,white,'left',940,true);
 const gradient=c.createRadialGradient(540,940,50,540,940,570);
 gradient.addColorStop(0,'#36442a');gradient.addColorStop(1,'#0c0f0d');
 box(0,447,1080,965,gradient);
 const max=Math.max(...rows.map(r=>+r.reps),1),n=rows.length;
 const gap=Math.min(95,618/Math.max(n-1,1)),thick=Math.max(1,gap*.64);
 c.save();c.translate(540,925);c.rotate(-.24);
 function oval(y,rx,ry,color){
  c.fillStyle=color;c.beginPath();c.ellipse(0,y,rx,ry,0,0,Math.PI*2);c.fill();
 }
 for(let i=n-1;i>=0;i--){
  const row=rows[i],y=(i-(n-1)/2)*gap;
  const radius=151+Math.sqrt(+row.reps/max)*204,ry=radius*.265;
  const edge=c.createLinearGradient(-radius,0,radius,0);
  for(const [pos,color] of [[0,'#526222'],[.08,'#c6f632'],[.17,'#efffa2'],[.36,'#9ec91c'],[.76,'#455912'],[.97,'#aacc35'],[1,'#354112']])edge.addColorStop(pos,color);
  oval(y+thick,radius,ry,edge);
  box(-radius,y,2*radius,thick,edge);
  const face=c.createLinearGradient(0,y-ry,0,y+ry);
  face.addColorStop(0,'#5a7616');face.addColorStop(.9,lime);face.addColorStop(1,'#f3ffc5');
  oval(y,radius,ry,face);
  oval(y,radius*.91,ry*.91,'#839e27');
  oval(y+2,radius*.89,ry*.89,face);
  oval(y,69,19,'#1b220c');oval(y+5,63,14,'#435515');
 }
 c.restore();
 write('1 plate per set   /   Wider plates = more reps',540,1430,34,muted,'center');
 box(72,1496,936,2,'#475041');
 const values=[s.groups.length,n,rows.reduce((a,r)=>a+ +r.reps,0)];
 values.forEach((v,i)=>{
  write(v,215+325*i,1630,108,white,'center',280,true);
  write(['Exercises','Sets','Reps'][i],215+325*i,1692,40,accent,'center');
 });
}
export function mountCard(panel,s,ready){
 const canvas=panel.querySelector('canvas'),share=panel.querySelector('[data-act=share]'),download=panel.querySelector('[data-download]');
 const select=panel.querySelector('[data-lift]'),tabs=panel.querySelectorAll('[data-style]');
 let style='Session',revision=0,current;
 s.groups.forEach((g,i)=>select.add(new Option(g.name,i)));
 select.selectedIndex=s.groups.reduce((winner,g,i)=>+topSet(g).kg>+topSet(s.groups[winner]).kg?i:winner,0);
 function draw(){
  const id=++revision;
  ready(null);current=null;download.disabled=share.disabled=true;
  for(const b of tabs)b.setAttribute('aria-pressed',b.dataset.style===style);
  select.hidden=style!=='Lift'||s.groups.length===1;
  const g=style==='Lift'?s.groups[select.selectedIndex]:null;
  if(style==='Log')paint(canvas,s);else art(canvas,s,g);
  canvas.setAttribute('aria-label',style+'. '+(g?[g]:s.groups).map(m=>m.name+' '+m.rows.map(r=>r.reps+' reps '+load(r)).join(', ')).join('. '));
  canvas.toBlob(blob=>{
   if(id!==revision||!canvas.isConnected)return;
   ready(blob);current=blob;download.disabled=share.disabled=!blob;
   if(!blob)panel.querySelector('output').textContent='Image unavailable.';
  });
 }
 for(const b of tabs)b.onclick=()=>{style=b.dataset.style;draw()};
 select.onchange=draw;
 download.onclick=()=>{
  if(!current)return;
  const a=document.createElement('a');
  a.href=URL.createObjectURL(current);
  a.download='buff-scan-'+style.toLowerCase()+'-'+s.date.slice(0,10)+'.png';
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 };
 draw();
}
