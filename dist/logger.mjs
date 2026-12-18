const library=['Bench press','Incline bench press','Dumbbell press','Chest fly','Push-up','Squat','Leg press','Leg extension','Leg curl','Calf raise','Lunge','Deadlift','Romanian deadlift','Hip thrust','Pull-up','Lat pulldown','Seated row','Bent-over row','Shoulder press','Lateral raise','Face pull','Biceps curl','Hammer curl','Triceps pushdown','Dips','Crunch','Hanging leg raise'];
const key=s=>s.trim().toLowerCase();
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
export function stats(groups,history=[]){
 let reps=0,volume=0,count=0;
 const best=new Map(),records=new Set();
 for(const session of history)for(const g of session.groups||[])for(const r of g.rows)
  best.set(key(g.name),Math.max(best.get(key(g.name))||0,+r.kg));
 for(const g of groups)for(const r of g.rows){
  count++;reps+=+r.reps;volume+=r.kg*r.reps;
  if(best.has(key(g.name))&&+r.kg>best.get(key(g.name)))records.add(key(g.name));
 }
 return {count,reps,volume:Math.round(volume*100)/100,records:[...records],xp:Math.min(count,30)*10+records.size*50};
}
export async function shareImage(blob){
 if(!blob)return;
 const file=new File([blob],'buff-scan.png',{type:'image/png'});
 try{if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file]});return;}}
 catch(e){if(e.name==='AbortError')return;}
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
export function logger({dbAction,updateCount,renderHistory}){
 const panel=document.createElement('dialog');panel.id='log';document.body.append(panel);
 let draft,history=[],timer,card,working=false;
 const find=s=>panel.querySelector(s),draftKey='buff-scan-log-v1';
 const persist=()=>{try{localStorage.setItem(draftKey,JSON.stringify(draft))}catch{find('output').textContent='Keep this screen open. Draft storage unavailable.'}};
 async function open(saved){
  if(!panel.open)panel.showModal();panel.scrollTop=0;
  if(saved)return report(saved);
  panel.innerHTML='<p>Opening log…</p>';
  try{
   history=(await dbAction('readonly',s=>s.getAll())).filter(s=>s.groups).sort((a,b)=>b.date.localeCompare(a.date));
   draft=JSON.parse(localStorage.getItem(draftKey)||'null');
   if(history.some(s=>s.id===draft?.id))draft=null;
   if(draft)return edit();
   const xp=history.reduce((sum,s)=>sum+s.stats.xp,0);
   panel.innerHTML='<button data-act="close">Back</button><h1>Workout</h1><p>Level '+(1+Math.floor(xp/500))+' · '+xp+' XP</p><button class="go" data-act="live">Start now</button><p>Tap ✓ after each set to start a 90s rest.</p><button data-act="later">Log a finished workout</button><p>Enter all your sets in one go.</p>';
  }catch{panel.innerHTML='<button data-act="close">Back</button><p>Allow browser storage to save workouts.</p>'}
 }
 function add(name,previous){
  const old=history.find(s=>s.groups.some(g=>key(g.name)===key(name)))?.groups.find(g=>key(g.name)===key(name));
  draft.groups.push({name,rows:(previous||old?.rows||[{kg:'',reps:''}]).map(r=>({kg:r.kg,reps:r.reps,done:false}))});
 }
 function tick(){
  const el=find('#rest');if(!el)return;
  const remaining=Math.ceil((draft.until-Date.now())/1000);
  el.hidden=!(remaining>0);el.textContent='Rest '+remaining+'s · Skip';
 }
 function edit(){
  const names=[...new Set([...history.flatMap(s=>s.groups.map(g=>g.name)),...library])];
  panel.innerHTML=`<div class="line"><button data-act="close">Close</button><button id="rest" data-act="skip" hidden></button><button data-act="discard">Discard</button></div>
  <h1>${draft.live?'Workout':'Log workout'}</h1>
  ${draft.live?'':`<label>Duration in minutes (optional)<input type="number" min="1" max="1440" id="mins" value="${draft.minutes||''}"></label>`}
  <p>Enter total kg per rep. Use 0 for bodyweight.</p>
  ${!draft.groups.length&&history.length?'<button data-act="repeat">Repeat last workout</button>':''}
  ${draft.groups.map((g,i)=>`<article data-index="${i}"><h2>${escape(g.name)}</h2>
  <div class="row"><span>Set</span><span>kg</span><span>Reps</span></div>
  ${g.rows.map((r,j)=>`<div class="row ${r.done?'done':''}" data-row="${j}"><span>${j+1}</span>
  ${['kg','reps'].map(k=>`<input type="number" aria-label="${escape(g.name)} set ${j+1} ${k}" data-field="${k}" min="${k==='kg'?0:1}" max="9999" step="${k==='kg'?'0.01':1}" inputmode="${k==='kg'?'decimal':'numeric'}" value="${r[k]}" required>`).join('')}
  ${draft.live?`<button aria-label="Confirm set ${j+1}" aria-pressed="${r.done}" data-act="check">✓</button>`:''}<button aria-label="Remove set ${j+1}" data-act="remove">×</button></div>`).join('')}
  <button data-act="more">+ Set</button></article>`).join('')}
  <div class="line"><input id="pick" list="moves" maxlength="60" placeholder="Find or type an exercise" aria-label="Exercise"><datalist id="moves">${names.map(n=>`<option value="${escape(n)}">`).join('')}</datalist><button data-act="add">Add</button></div>
  <output role="status"></output><button class="go" data-act="save">${draft.live?'Finish workout':'Save workout'}</button>`;
  tick();clearInterval(timer);timer=setInterval(tick,1000);persist();
 }
 panel.onclose=()=>clearInterval(timer);
 panel.oninput=({target:t})=>{
  if(t.id==='mins')draft.minutes=t.value;
  else if(t.dataset.field)draft.groups[t.closest('article').dataset.index].rows[t.closest('.row').dataset.row][t.dataset.field]=t.value;
  else return;
  persist();
 };
 panel.onclick=async({target:t})=>{
  const act=t.dataset.act;if(!act||working)return;
  if(act==='close'){panel.close();return}
  if(act==='live'||act==='later'){draft={id:crypto.randomUUID(),start:Date.now(),live:act==='live',groups:[]};edit();return}
  if(act==='share')return shareImage(card);
  if(act==='discard'){if(confirm('Discard this workout?')){localStorage.removeItem(draftKey);panel.close()}return}
  const i=t.closest('article')?.dataset.index,j=t.closest('.row')?.dataset.row,g=draft?.groups[i],r=g?.rows[j];
  if(act==='skip'){draft.until=0;persist();tick();return}
  if(act==='repeat')history[0].groups.forEach(g=>add(g.name,g.rows));
  if(act==='add'){const name=find('#pick').value.trim();if(!name)return find('#pick').focus();add(name)}
  if(act==='remove'){g.rows.splice(j,1);if(!g.rows.length)draft.groups.splice(i,1)}
  if(act==='more')g.rows.push({...g.rows.at(-1),done:false});
  if(act==='check'){
   if(!r.done)for(const input of t.closest('.row').querySelectorAll('input'))if(!input.reportValidity())return;
   r.done=!r.done;draft.until=r.done?Date.now()+90000:0;
   t.setAttribute('aria-pressed',r.done);t.closest('.row').classList.toggle('done',r.done);persist();tick();return;
  }
  if(act==='save'){
   if(find('#pick').value.trim()){find('output').textContent='Tap Add or clear the exercise field.';return}
   for(const input of panel.querySelectorAll('input'))if((!draft.live||input.closest('.done'))&&!input.reportValidity())return;
   const groups=draft.groups.map(g=>({...g,rows:g.rows.filter(r=>!draft.live||r.done)})).filter(g=>g.rows.length);
   if(!groups.length){find('output').textContent=draft.live?'Confirm a set with ✓ first.':'Add an exercise first.';return}
   if(draft.live&&find('.row:not(.done) input')&&!confirm('Save only checked sets?'))return;
   const session={id:draft.id,source:'manual',groups,date:new Date().toISOString(),duration:draft.live?Math.round((Date.now()-draft.start)/1000):Number(draft.minutes||0)*60,stats:stats(groups,history)};
   working=true;
   try{await dbAction('readwrite',s=>s.put(session));localStorage.removeItem(draftKey);updateCount();renderHistory();report(session)}
   catch{find('output').textContent='Could not save. Check available storage and retry.'}
   finally{working=false}
   return;
  }
  edit();if(['add','more'].includes(act))find('#pick').scrollIntoView({block:'center'});
 };

 function report(s){
  clearInterval(timer);card=null;
  const {count,reps,volume,records,xp}=s.stats;
  panel.innerHTML='<button data-act="close">Done</button><canvas width="1080" height="1350" aria-label="Workout summary"></canvas><button class="go" data-act="share" disabled>Share workout</button><output></output>'+s.groups.map(g=>'<h2>'+escape(g.name)+'</h2><p>'+g.rows.map(r=>r.kg+' kg × '+r.reps).join(' · ')+'</p>').join('');
  panel.scrollTop=0;
  const canvas=find('canvas'),c=canvas.getContext('2d');
  c.fillStyle='#101210';c.fillRect(0,0,1080,1350);
  function line(str,y,size,color='#fff',x=70,max=940){c.fillStyle=color;c.font='800 '+size+'px system-ui';c.fillText(str,x,y,max)}
  const lime='#d5fa48';
  line('buff scan',110,52,lime);line(new Date(s.date).toLocaleDateString(),105,34,'#bbb',720,290);
  line(reps+' REPS',345,168,lime);line(count+' sets'+(s.duration?'   /   '+Math.max(1,Math.round(s.duration/60))+' min':'')+'   /   '+volume.toLocaleString()+' kg lifted',435,45);
  s.groups.slice(0,6).forEach((g,i)=>{
   const y=580+i*85;
   line(g.name,y,44,records.includes(key(g.name))?lime:'#fff',70,640);
   line(g.rows.reduce((n,r)=>n+Number(r.reps),0)+' reps',y,38,'#bbb',800,210);
  });
  if(s.groups.length>6)line('+'+(s.groups.length-6)+' more exercises',1090,35);
  line('+'+xp+' XP',1240,83,lime);line(records.length+' weight records',1235,40,'#fff',550,455);
  canvas.toBlob(blob=>{if(canvas!==find('canvas'))return;card=blob;find('[data-act=share]').disabled=!blob;if(!blob)find('output').textContent='Image unavailable.'});
 }
 return open;
}
