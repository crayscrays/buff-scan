import {mountCard} from './share.mjs?v=guide13';
import {guides,pictures} from './guides.mjs';
export function nextStep(groups){
 const i=groups.findIndex(g=>g.rows.some(r=>!r.done));
 if(i<0)return null;
 const g=groups[i],j=g.rows.findIndex(r=>!r.done);
 return {i,j,g,r:g.rows[j],next:g.rows[j+1]?g.name:groups.slice(i+1).find(x=>x.rows.some(r=>!r.done))?.name};
}
const library=['Dumbbell crunch','Bench press','Incline bench press','Dumbbell press','Chest fly','Push-up','Squat','Leg press','Leg extension','Leg curl','Calf raise','Lunge','Deadlift','Romanian deadlift','Hip thrust','Pull-up','Lat pulldown','Seated row','Bent-over row','Shoulder press','Lateral raise','Face pull','Biceps curl','Hammer curl','Triceps pushdown','Dips','Crunch','Hanging leg raise'];
const key=s=>s.trim().toLowerCase();
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
export function exerciseMatches(names,query){
 const clean=s=>key(s).replace(/\bdb\b/g,'dumbbell').replace(/[-_]+/g,' ').replace(/\s+/g,' ');
 const q=clean(query),tokens=q.split(' ');
 const score=s=>s===q?0:s.startsWith(q)?1:s.includes(' '+q)?2:3;
 return names.filter(n=>tokens.every(t=>clean(n).includes(t)||clean(n).replaceAll(' ','').includes(t))).sort((a,b)=>score(clean(a))-score(clean(b))).slice(0,q?10:5);
}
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
import {plan,moves} from './coach.mjs?v=pick2';
import {card as planCard} from './muscles.mjs?v=pick2';
export function logger({dbAction,updateCount,renderHistory,showHistory}){
 const panel=document.createElement('dialog');panel.id='log';document.body.append(panel);
 let draft,history=[],timer,card,working=false;
 const find=s=>panel.querySelector(s),draftKey='buff-scan-log-v1';
 const persist=()=>{try{localStorage.setItem(draftKey,JSON.stringify(draft))}catch{find('output').textContent='Keep this screen open. Draft storage unavailable.'}};
 const profileKey='buff-plan-1';
 let profile,mission,choices;
 const settings=[
  ['gear','What equipment do you have?',['Gym','Dumbbells','Bodyweight']],
  ['goal','What’s your goal?',['Muscle','Strength','Fitness']],
  ['level','How experienced are you?',['New','Experienced']],
  ['days','Workouts per week?',[2,3,4]]
 ];
 let pending;
 function question(title,values,action,current,back,top,foot=''){
  panel.innerHTML=`<section class="daily"><div class="line"><button data-act="${back}" class="navBack" aria-label="Go back"></button>${top}</div>
   <h1 tabindex="-1">${title}</h1><div class="answers">${values.map(v=>`<button data-act="${action}" data-value="${v}" aria-pressed="${v===current}">${v==='Balanced'?'Overall':v}${action==='minutes'?' min':''}</button>`).join('')}</div>${foot}</section>`;
  panel.scrollTop=0;find('h1')?.focus();
 }
 function setup(i=0){
  const [field,title,options]=settings[i];
  question(title,options,'setting'+i,pending[field],i?'back'+(i-1):'daily',pills('Settings',i,settings.length));
 }
 function listMoves(){return mission.groups.map(g=>`<div class="move"><span>${g.name}</span><b>${needsBaseline(g,history)?'New':g.rows.length+' × '+(g.rows.every(r=>r.reps===g.rows[0].reps)?g.rows[0].reps:g.rows.map(r=>r.reps).join('/'))}</b></div>`).join('')}
 function daily(keepFocus=false){
  clearInterval(timer);
  if(draft)return today();
  profile??={goal:'Fitness',gear:'Bodyweight',level:'New',minutes:20,days:3};
  if(!keepFocus)profile.focus='Balanced';
  question('How long today?',[20,35,50],'minutes',profile.minutes,'close','<button data-act="setup">'+profile.gear+' · Edit</button>',
   '<button class="full" data-act="later">Log completed workout</button><details><summary>More options</summary><button data-act="live">Freestyle</button></details>');
 }
 function focusStep(){
  const focus=profile.gear==='Bodyweight'?['Chest','Back','Legs','Core','Glutes','Calves']:['Chest','Back','Legs','Arms','Shoulders'];
  if(!focus.includes(profile.focus))profile.focus='Balanced';
  question('What to focus on?', ['Balanced',...focus],'focus',profile.focus,'daily',profile.minutes+' min');
 }
 function choose(i){
  mission=choices[i];
  const deck=find('.deck');
  if(deck){
   deck.innerHTML=cards();
   deck.children[i].scrollIntoView({block:'nearest'});
   deck.children[i].querySelector('button').focus({preventScroll:true});
  }
 }
 function cards(){
  return choices.map((p,i)=>{
   const selected=mission===p;
   return `<article class="option">${planCard(p,i).replace('aria-pressed="'+(i===0)+'"','aria-expanded="'+selected+'" aria-pressed="'+selected+'"')}
    ${selected?'<div class="planRows">'+listMoves()+'</div><button class="go" data-act="planned">Start workout</button>':''}</article>`;
  }).join('');
 }
 function today(selection=0){
  clearInterval(timer);
  profile??={goal:'Fitness',gear:'Bodyweight',level:'New',minutes:20,days:3,focus:'Balanced'};
  choices=[0,1,2].map(i=>plan(profile,history,i));mission=choices[selection]||choices[0];panel.scrollTop=0;

  const monday=new Date();monday.setHours(0,0,0,0);monday.setDate(monday.getDate()-(monday.getDay()+6)%7);
  const week=history.filter(s=>new Date(s.date)>=monday).length;
  const done=history.some(s=>new Date(s.date).toDateString()===new Date().toDateString());
  const rest=done||week>=profile.days;
  panel.innerHTML=`<section class="plans">
   <div class="line"><button data-act="${draft?'close':'refocus'}" class="navBack" aria-label="Go back"></button><button data-act="progress">Progress</button></div>
   <h1>${draft?'Pick up where you left off':rest?'Next workout':'Choose a workout'}</h1>
   ${draft?`<p>${escape(draft.plan||'Workout')} · ${draft.groups.flatMap(g=>g.rows).filter(r=>r.done).length} sets done</p><button class="go" data-act="resume">Resume</button><button class="full" data-act="discard">Discard draft</button>`:`<p>${rest?'Recovery day · ':''}${profile.minutes} min · ${profile.gear} · ${profile.focus==='Balanced'?'Overall':profile.focus}</p><div class="deck">${cards()}</div>`}
  </section>`;
  panel.scrollTop=0;
 }
 function progress(){
  const all=new Map(),muscles={};
  for(const s of history)for(const g of s.groups){
   if(g.area)muscles[g.area]=(muscles[g.area]||0)+g.rows.length;
   const k=key(g.name);
   if(!all.has(k))all.set(k,[]);
   all.get(k).push({date:s.date,...g});
  }
  panel.innerHTML='<button data-act="plans" class="navBack" aria-label="Go back"></button><h1>Progress</h1><p>'+history.reduce((n,s)=>n+s.stats.xp,0)+' XP</p>'+(!all.size?'<p>Complete your first workout to see your progress.</p>':'')+
  Object.entries(muscles).map(([area,n])=>'<div class="move">'+area+'<b>'+n+' sets · Lv '+(1+Math.floor(n/10))+'</b></div>').join('')+
  [...all.values()].map(list=>`<details><summary>${escape(list[0].name)} · ${list.length} sessions</summary>${list.map(g=>'<p>'+new Date(g.date).toLocaleDateString()+' · '+g.rows.map(r=>r.kg+' kg × '+r.reps).join(' / ')+'</p>').join('')}</details>`).join('');
  panel.scrollTop=0;
 }
 async function open(saved){
  if(!panel.open)panel.showModal();clearInterval(timer);panel.scrollTop=0;
  if(saved){
   try{history=(await dbAction('readonly',s=>s.getAll())).filter(x=>x.groups)}catch{history=[]}
   return report(saved);
  }
  panel.innerHTML='<p>Opening log…</p>';
  try{
   history=(await dbAction('readonly',s=>s.getAll())).filter(s=>s.groups).sort((a,b)=>b.date.localeCompare(a.date));
   draft=JSON.parse(localStorage.getItem(draftKey)||'null');
   if(history.some(s=>s.id===draft?.id))draft=null;
   profile=JSON.parse(localStorage.getItem(profileKey)||'null');
  }catch(error){
   console.error('Workout history or settings unavailable',error);
   panel.innerHTML='<button data-act="close" class="navBack" aria-label="Go back"></button><p>Could not read saved workouts or settings.</p><button data-act="home">Retry</button>';
   return;
  }
  try{daily()}catch(error){
   console.error('Plan display failed',error);
   panel.innerHTML='<button data-act="close" class="navBack" aria-label="Go back"></button><p>Could not display your plan.</p><button data-act="setup">Edit plan</button>';
  }
 }
 function add(name,previous){
  const old=history.find(s=>s.groups.some(g=>key(g.name)===key(name)))?.groups.find(g=>key(g.name)===key(name));
  draft.groups.push({name,rows:(previous||old?.rows||[{kg:'',reps:''}]).map(r=>({kg:r.kg,reps:r.reps,done:false}))});
 }
 async function saveGroups(groups){
   const session={id:draft.id,source:'manual',guidedComplete:!!draft.plan&&!nextStep(draft.groups),plan:draft.plan,groups,date:new Date().toISOString(),duration:draft.live?Math.round((Date.now()-draft.start)/1000):Number(draft.minutes||0)*60,stats:stats(groups,history)};
   working=true;
   try{await dbAction('readwrite',s=>s.put(session));localStorage.removeItem(draftKey);updateCount();renderHistory();report(session)}
   catch{if(find('.lift'))edit();find('output').textContent='Could not save. Check available storage and retry.'}
   finally{working=false}

 }
 function previewMove(g,body,ask,finished){
  const info=guides[key(g.name)];
  const same=g.rows.every(r=>r.kg===g.rows[0].kg&&r.reps===g.rows[0].reps);
  panel.innerHTML=`<section class="lesson">
   <div class="bar"><button data-act="home">Pause</button><button id="rest" data-act="skip" hidden></button><button data-act="list">Edit</button></div>
   ${meters(draft.groups,g,finished)}
   <h1>${escape(g.name)}</h1>
   ${info?`<div class="poses">${pictures(info[0])}</div><p>${info[1]}</p>`:''}
   ${ask?`<h2>${body?'How many reps last time?':'Your last comfortable set'}</h2>
   <div class="target">${body?'':'<label><input id="priorKg" required type="number" min="0" max="9999" step=".01" inputmode="decimal" placeholder="—">kg total</label><span>×</span>'}
   <label><input id="priorReps" required type="number" min="1" max="9999" inputmode="numeric" placeholder="—">reps</label></div>`:''}
   ${ask?'':`${(same?g.rows.slice(0,1):g.rows).map((row,i)=>`<div class="move"><span>${same&&g.rows.length>1?g.rows.length+" sets":"Set "+(i+1)}</span><b>${body?'':row.kg===''?'Choose kg × ':escape(row.kg)+' kg × '}${escape(row.reps)} reps</b></div>`).join('')}`}
   ${!ask&&g.hint?`<p>${escape(g.hint)}</p>`:''}
   <output role="status"></output>
   ${ask?'<button class="go" data-act="baseline">Use my numbers</button><button class="full" data-act="ignore">Recommend for me</button>':'<button class="go" data-act="beginMove">Start exercise</button>'}
   ${!ask&&g.baseline?'<button class="full" data-act="revise">Edit previous set</button>':''}
  </section>`;
  tick();timer=setInterval(tick,1000);panel.scrollTop=0;persist();
 }

 function promptFor(g,j){
  return '<div class="calibration"><h2>How did it feel?</h2><div class="effort">'+['Easy','Right','Hard'].map((v,i)=>'<button data-act="rate" aria-pressed="'+(g.rows[j].feel===v)+'" data-value="'+v+'" >'+['Too easy','Just right','Too hard'][i]+'</button>').join('')+'</div></div>';
 }
 function restScreen(){
  clearInterval(timer);
  const {i,j,ask}=draft.breakInfo,g=draft.groups[i],step=nextStep(draft.groups);
  const complete=step.g!==g;
  const advance=()=>{clearInterval(timer);draft.until=0;delete draft.breakInfo;guide(complete?g:null)};
  if(Date.now()>=draft.until)return advance();
  panel.innerHTML=`<section class="lift recovery">
   <div class="bar"><button data-act="home">Pause</button><span>${escape(g.name)}</span></div>
   ${meters(draft.groups,g,complete?g:null)}
   <div class="focus"><small>REST</small><h1 id="countdown"></h1>
   ${ask&&!g.rows[j].feel?promptFor(g,j):''}</div>
   <div class="dock"><p>Next · ${escape(step.g.name)}${complete?'':' · '+(step.r.kg>0?step.r.kg+' kg × ':'')+step.r.reps+' reps'}</p>
   <button class="go" data-act="continue">Skip rest</button><output></output></div></section>`;
  panel.scrollTop=0;
  function update(){
   const left=Math.ceil((draft.until-Date.now())/1000);
   if(left<=0)return advance();
   const el=find('#countdown');
   if(el)el.textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
  }
  timer=setInterval(update,250);update();
 }
 function guide(finished){
  if(draft.breakInfo)return restScreen();
  clearInterval(timer);
  const step=nextStep(draft.groups);
  if(!step){edit();return}
  const {i,j,g,r,next}=step;
  const body=moves.Bodyweight.some(n=>key(n)===key(g.name));
  if(!g.started&&!g.rows.some(row=>row.done)){
   const ask=needsBaseline(g,history)&&!g.rows.some(row=>row.kg!==''&&!(body&&row.kg==='0'));
   return previewMove(g,body,ask,finished);
  }
  r.target??=r.reps;
  panel.innerHTML=`<section class="lift" data-index="${i}">
   <div class="bar"><button data-act="home">Pause</button><button data-act="list">Edit</button></div>
   ${meters(draft.groups,g,finished)}
   <div class="focus" data-row="${j}">

   <h1>${escape(g.name)}</h1>
   <div class="target">
   ${body?'':`<label><input aria-label="Total kilograms" data-field="kg" required type="number" min="0" max="9999" step=".01" inputmode="decimal" value="${r.kg}" placeholder="—">kg total</label><span>×</span>`}
   <label><input aria-label="Reps" data-field="reps" required type="number" min="1" max="9999" inputmode="numeric" value="${r.reps}">reps</label></div>
   <p>${!body&&r.kg===''?'Enter total weight in kg':j===0?'Tap a number to adjust':''}</p>
   </div>
   ${!next?promptFor(g,j):''}
   <div class="dock"><button id="rest"  data-act="skip" hidden></button><output role="status"></output>
   <button class="go" data-act="done">${next?'Done':'Finish workout'}</button>
   <p>${next?'Next · '+(g.rows[j+1]?'Set '+(j+2):escape(next)):'Last set'}</p></div>
   </section>`;
  tick();timer=setInterval(tick,1000);panel.scrollTop=0;persist();
 }
 function tick(){
  const el=find('#rest');if(!el)return;
  const remaining=Math.ceil((draft.until-Date.now())/1000);
  el.hidden=!(remaining>0);el.textContent='Rest '+remaining+'s · Skip';
 }
 let options=[];
 function searchResults(){
  const input=find('#pick'),results=find('#results');
  const q=input.value.trim();
  const matches=exerciseMatches(options,q);
  const custom=q&&!options.some(n=>key(n)===key(q));
  results.innerHTML=(!q?'<small>'+ (history.length?'Recent & suggested':'Suggested')+'</small>':'')+
    matches.map(n=>'<button data-act="pickMove" data-name="'+escape(n)+'">'+escape(n)+'</button>').join('')+
    (custom?'<button class="custom" data-act="pickMove" data-name="'+escape(q)+'">Add “'+escape(q)+'”</button>':'');
 }
 let pendingMove,editingIndex,individual,entryStep,repeatable;
 function openLogEntry(search=false){
  clearInterval(timer);panel.scrollTop=0;
  const empty=!draft.groups.length;
  if(!empty&&!search){
   panel.innerHTML=`<div class="line"><button data-act="home" class="navBack" aria-label="Go back"></button><button data-act="discard">Discard</button></div>
    <section class="quickLog"><h1>Workout so far</h1>
    ${draft.groups.map((g,i)=>`<button class="logged" data-act="editMove" data-index="${i}"><strong>${escape(g.name)}</strong><span>${g.rows.length} set${g.rows.length===1?'':'s'} · ${g.rows.every(r=>r.kg===g.rows[0].kg&&r.reps===g.rows[0].reps)?g.rows[0].reps+' reps · '+(+g.rows[0].kg?g.rows[0].kg+' kg':'Bodyweight'):'View sets'}</span></button>`).join('')}
    <button class="full" data-act="anotherMove">+ Add exercise</button>
    <details><summary>Duration (optional)</summary><label>Minutes<input type="number" min="1" max="1440" id="mins" value="${draft.minutes||''}"></label></details>
    <button class="go" data-act="save">Save workout</button><output role="status"></output></section>`;
   persist();return;
  }
  if(empty)try{localStorage.removeItem(draftKey)}catch{}
  options=[...new Set([...history.flatMap(s=>s.groups.map(g=>g.name)),...library,...Object.values(moves).flat()])];
  panel.innerHTML=`<div class="line"><button data-act="${empty?'exitLog':'overview'}" class="navBack" aria-label="Go back"></button></div>
   <section class="quickLog"><h1>Which exercise?</h1>
   <input id="pick" type="search" autocomplete="off" maxlength="60" placeholder="Search exercises" aria-label="Search exercises" aria-controls="results" enterkeyhint="search">
   <div id="results" aria-live="polite"></div>
   ${empty&&history.length?'<button data-act="repeat">Repeat last workout</button>':''}
   <output role="status"></output></section>`;
  const input=find('#pick');
  input.onkeydown=e=>{
   if(e.key==='Enter'&&!e.isComposing&&input.value.trim()){e.preventDefault();find('#results button')?.click()}
   if(e.key==='Escape'&&input.value){e.preventDefault();input.value='';searchResults()}
  };
  searchResults();input.focus();
 }
 function startMove(name,index){
  editingIndex=index;entryStep=0;
  const prior=draft.groups[index]||history.flatMap(s=>s.groups).find(g=>key(g.name)===key(name));
  const rows=prior?.rows.map(r=>({kg:String(r.kg||0),reps:String(r.reps||10),done:false}))||
   Array.from({length:3},()=>({kg:'0',reps:'10',done:false}));
  repeatable=index<0&&!!prior;
  pendingMove={name,rows,feel:draft.groups[index]?.feel};
  individual=rows.every(r=>r.kg===rows[0].kg&&r.reps===rows[0].reps)?-1:0;
  moveScreen();
 }
 function moveScreen(){
  const {name,rows,feel}=pendingMove;
  const single=individual>=0,row=rows[Math.max(0,individual)];
  const field=['sets','reps','kg'][entryStep];
  const finish=single||entryStep===2;
  const title=single?name:['How many sets?','How many reps per set?','How much weight?'][entryStep];
  const recap=[name,entryStep>0?rows.length+(rows.length===1?' set':' sets'):'',entryStep>1?row.reps+' reps':''].filter(Boolean).join(' · ');
  const back=!single&&entryStep?'previousField':editingIndex>=0?'overview':'anotherMove';
  panel.innerHTML=`<section class="quickLog adjust ${single?'':'oneField'}">
   <div class="line"><button class="navBack" data-act="${back}" aria-label="Go back"></button>
   ${single?'':pills('Log exercise',entryStep,3)}
   ${editingIndex>=0&&(single||!entryStep)?'<button data-act="deleteMove">Remove</button>':'<span></span>'}</div>
   ${single?'':'<p class="recap">'+escape(recap)+'</p>'}
   <h1 tabindex="-1">${escape(title)}</h1>
   ${!single&&finish?'<p class="unitHint">Total kg per rep · Use 0 for bodyweight</p>':''}
   ${single?'<div class="setStrip">'+rows.map((_,i)=>'<button data-act="selectSet" data-index="'+i+'" aria-pressed="'+(i===individual)+'">Set '+(i+1)+'</button>').join('')+'</div>':''}
   <div class="counters">${(single?['reps','kg']:[field]).map(k=>{
    const title={sets:'Sets',reps:single?'Reps':'Reps per set',kg:'Weight'}[k];
    return `<div class="counter"><label for="log-${k}">${title}${k==='kg'?'<small>Total kg</small>':''}</label>
     <div class="roller" data-dial="${k}"><button aria-label="Decrease ${title}">−</button>
     <input id="log-${k}" type="number" step="${k==='kg'?'.01':'1'}" min="${k==='kg'?0:1}" max="${k==='sets'?100:9999}" inputmode="${k==='kg'?'decimal':'numeric'}" required value="${k==='sets'?rows.length:row[k]}">
     <button aria-label="Increase ${title}">+</button></div></div>`;
   }).join('')}</div>
   ${!finish?'<div class="presets">'+(entryStep?[6,8,10,12,15]:[1,2,3,4,5]).map(n=>'<button data-act="preset" data-value="'+n+'">'+n+'</button>').join('')+'</div>':''}
   ${!entryStep&&repeatable&&!single?'<button class="repeatEntry" data-act="saveMove">Repeat last · '+rows.length+' × '+row.reps+' · '+(+row.kg?row.kg+' kg':'Bodyweight')+'</button>':''}
   ${finish?`<div class="increments">${[0,2.5,5,10].map(n=>'<button data-weight="'+n+'">'+(n?'+'+n:'Bodyweight')+'</button>').join('')}</div>
   <div class="setTools">${single?'<button data-act="dropSet" '+(rows.length<2?'disabled':'')+'>Remove set</button><button data-act="appendSet">+ Set</button>':'<button data-act="selectSet" data-index="0">Edit sets individually ›</button>'}</div>
   <details><summary>Effort (optional)</summary><div class="effort">${['Easy','Right','Hard'].map(v=>`<button data-act="moveFeel" data-value="${v}" aria-pressed="${v===feel}">${v==='Right'?'Just right':v}</button>`).join('')}</div></details>
   ` : ''}
   <button class="go" data-act="${finish?'saveMove':'nextField'}">${finish?'Save exercise':entryStep?'Next · Weight':'Next · Reps'}</button><output></output></section>`;
  panel.scrollTop=0;find('h1')?.focus({preventScroll:true});
  find('[aria-pressed=true][data-act=selectSet]')?.scrollIntoView({block:'nearest',inline:'center'});
  for(const roller of panel.querySelectorAll('.roller')){
   const k=roller.dataset.dial,input=roller.querySelector('input'),step=k==='kg'?.5:1;
   const value=n=>Math.round(n*100)/100;
   function update(){
    if(!input.validity.valid)return;
    const v=+input.value;
    if(!single&&input.style)input.style.fontSize=input.value.length>3?Math.max(22,148/input.value.length)+"px":"";
    for(const b of panel.querySelectorAll('[data-act=preset]'))b.setAttribute('aria-pressed',String(+b.dataset.value===v));
    roller.firstElementChild.disabled=v<=+input.min;
    roller.lastElementChild.disabled=v>=+input.max;
    if(k==='kg')find('[data-weight="0"]')?.setAttribute('aria-pressed',String(v===0));
    if(k==='sets'){
     while(rows.length<v)rows.push({...rows.at(-1)});
     rows.length=v;
    }else for(const r of single?[row]:rows)r[k]=String(v);
   }
   function shift(delta){
    input.value=value(Math.max(+input.min,Math.min(+input.max,+input.value+delta*step)));
    input.oninput();
   }
   input.oninput=()=>{repeatable=false;find('.repeatEntry')?.remove();update()};
   input.onfocus=()=>input.select();
   input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();find('.adjust .go')?.click()}};
   update();
   let drag;
   roller.firstElementChild.onclick=()=>shift(-1);
   roller.lastElementChild.onclick=()=>shift(1);
   if(k==='kg')for(const btn of panel.querySelectorAll('[data-weight]'))btn.onclick=()=>{
    const n=+btn.dataset.weight;
    if(n)shift(n/step);else{input.value=0;update()}
   };
   roller.onpointerdown=e=>{
    if(e.button!==0||e.target?.tagName==='BUTTON')return;
    drag={start:e.clientY,last:e.clientY,moved:false};
   };
   roller.onpointermove=e=>{
    if(!drag)return;
    const n=Math.trunc((drag.last-e.clientY)/24);
    if(n){input.blur?.();roller.setPointerCapture(e.pointerId);drag.moved=true;drag.last-=n*24;shift(n)}
   };
   roller.onpointercancel=()=>drag=null;
   roller.onpointerup=e=>{
    if(!drag)return;
    drag=null;
   };
   roller.onwheel=e=>{e.preventDefault();if(e.deltaY)shift(Math.sign(e.deltaY))};
  }
 }
 function edit(){
  if(!draft.live)return openLogEntry();
  const names=[...new Set([...Object.values(moves).flat(),...history.flatMap(s=>s.groups.map(g=>g.name)),...library])];
  panel.innerHTML=`<div class="line"><button data-act="home">Today</button><button id="rest" data-act="skip" hidden></button><button data-act="discard">Discard</button></div>
  ${draft.plan&&nextStep(draft.groups)?`<button class="go" data-act="guide">Continue workout</button>`:""}<h1>${draft.plan||(draft.live?'Workout':'Log workout')}</h1>

  <p>Total kg per rep · 0 for bodyweight. Edit any target before checking it.</p>
  ${!draft.groups.length&&history.length?'<button data-act="repeat">Repeat last workout</button>':''}
  ${draft.groups.map((g,i)=>`<article data-index="${i}"><h2>${escape(g.name)}</h2>${g.hint?`<p>${g.hint}</p>`:""}
  <div class="row"><span>Set</span><span>kg</span><span>Reps</span></div>
  ${g.rows.map((r,j)=>`<div class="row ${r.done?'done':''}" data-row="${j}"><span>${j+1}</span>
  ${['kg','reps'].map(k=>`<input type="number" aria-label="${escape(g.name)} set ${j+1} ${k}" data-field="${k}" min="${k==='kg'?0:1}" max="9999" step="${k==='kg'?'0.01':1}" inputmode="${k==='kg'?'decimal':'numeric'}" value="${r[k]}" required>`).join('')}
  ${draft.live?`<button aria-label="Confirm set ${j+1}" aria-pressed="${r.done}" data-act="check">✓</button>`:''}<button aria-label="Remove set ${j+1}" data-act="remove">×</button></div>`).join('')}
  <button data-act="more">+ Set</button> ${g.rows.some(r=>r.done)?'':'<button data-act="swap">Swap</button>'}
  <div class="feel" ${g.rows.some(r=>r.done)||!draft.live?'':'hidden'}><p>How did it feel?</p>${['Easy','Right','Hard'].map(v=>`<button data-act="feel" data-value="${v}" aria-pressed="${v===g.feel}">${v==='Right'?'Just right':v}</button>`).join('')}</div></article>`).join('')}
  <div class="line"><input id="pick" list="moves" maxlength="60" placeholder="Find or type an exercise" aria-label="Exercise"><datalist id="moves">${names.map(n=>`<option value="${escape(n)}">`).join('')}</datalist><button data-act="add">Add</button></div>
  <output role="status"></output><button class="go" data-act="save">${draft.live?'Finish workout':'Save workout'}</button>`;
  tick();clearInterval(timer);timer=setInterval(tick,1000);persist();
 }
 panel.onclose=()=>clearInterval(timer);
 panel.oninput=({target:t})=>{
  if(t.id==='pick'&&!draft.live)return searchResults();
  if(t.id==='mins')draft.minutes=t.value;
  else if(t.dataset.field)draft.groups[t.closest('[data-index]').dataset.index].rows[t.closest('[data-row]').dataset.row][t.dataset.field]=t.value;
  else return;
  persist();
 };
 panel.onclick=async({target:t})=>{
  const pick=t.closest('[data-choice]');
  if(pick)return choose(Number(pick.dataset.choice));
  const act=t.dataset.act;if(!act||working)return;
  if(act==='previousField'){entryStep--;return moveScreen()}
  if(act==='nextField'||act==='preset'){
   const input=find('.roller input');
   if(act==='preset'){input.value=t.dataset.value;input.oninput()}
   if(!input.reportValidity())return;
   entryStep=Math.min(2,entryStep+1);return moveScreen();
  }
  if(act==='pickMove')return startMove(t.dataset.name,draft.groups.findIndex(g=>key(g.name)===key(t.dataset.name)));
  if(act==='editMove'){const idx=+t.dataset.index;return startMove(draft.groups[idx].name,idx)}
  if(act==='anotherMove'||act==='overview')return openLogEntry(act==='anotherMove');
  if(act==='deleteMove'){
   draft.groups.splice(editingIndex,1);return openLogEntry();
  }
  if(act==='moveFeel'){
   pendingMove.feel=t.dataset.value;
   for(const b of t.parentElement.querySelectorAll('button'))b.setAttribute('aria-pressed',b===t);
   return;
  }
  if(['selectSet','appendSet','dropSet','saveMove'].includes(act)){
   for(const input of panel.querySelectorAll('.roller input'))if(!input.reportValidity())return;
   const rows=pendingMove.rows;
   if(act==='saveMove'){
    if(editingIndex<0)draft.groups.push(pendingMove);else draft.groups[editingIndex]=pendingMove;
    pendingMove=null;return openLogEntry();
   }
   if(act==='selectSet')individual=+t.dataset.index;
   if(act==='appendSet'){
    rows.push({...rows.at(-1)});individual=rows.length-1;
   }
   if(act==='dropSet'&&rows.length>1){
    rows.splice(individual,1);individual=Math.min(individual,rows.length-1);
   }
   return moveScreen();
  }
  if(act==='plans')return today(choices.indexOf(mission));if(act==='refocus')return focusStep();if(act==='daily')return daily(true);
  if(act==='minutes'){profile.minutes=Number(t.dataset.value);return focusStep()}
  if(act==='focus'){profile.focus=t.dataset.value;return today()}
  if(act==='setup'){pending={...profile};return setup()}
  if(act.startsWith('back'))return setup(Number(act.slice(4)));
  if(act.startsWith('setting')){
   const i=Number(act.slice(7)),field=settings[i][0];
   pending[field]=field==='days'?Number(t.dataset.value):t.dataset.value;
   if(i+1<settings.length)return setup(i+1);
   profile=pending;localStorage.setItem(profileKey,JSON.stringify(profile));return daily();
  }
  if(act==='progress')return progress();
  if(act==='history'){panel.close();showHistory();return}
  if(act==='home')return open();
  if(act==='exitLog'){draft=null;return daily(true)}
    if(act==='beginMove'){nextStep(draft.groups).g.started=true;return guide()}
  if(act==='revise'){
   const {g}=nextStep(draft.groups);
   clearInterval(timer);return previewMove(g,moves.Bodyweight.some(n=>key(n)===key(g.name)),true);
  }
  if(act==='baseline'||act==='ignore'){
   const {g}=nextStep(draft.groups);
   if(act==='baseline'){
    for(const input of panel.querySelectorAll('.target input'))if(!input.reportValidity())return;
    g.original??={rows:g.rows.map(r=>({...r})),hint:g.hint};applyBaseline(g,find('#priorKg')?.value??'0',find('#priorReps').value,profile.goal);
   }else{
    if(g.original){g.rows=g.original.rows;g.hint=g.original.hint;delete g.original}trial(g,profile);
    if(moves.Bodyweight.some(n=>key(n)===key(g.name)))for(const row of g.rows)row.kg='0';
   }
   return guide();
  }
  if(act==='list')return edit();
  if(act==='guide')return guide();
  if(act==='continue'){draft.until=0;return restScreen()}
  if(act==='rate'){
   if(draft?.breakInfo&&find('.recovery')){
    const {i,j}=draft.breakInfo;
    rate(draft.groups[i],j,t.dataset.value);persist();return restScreen();
   }
   const step=nextStep(draft.groups);
   if(step&&!step.next){
    rate(step.g,step.j,t.dataset.value);
    for(const b of t.parentElement.querySelectorAll('button'))b.setAttribute('aria-pressed',b===t);
    persist();
   }
   return;
  }
  if(act==='done'){if(t.detail>1)return;
   const {i,j,g,r}=nextStep(draft.groups);
   for(const input of panel.querySelectorAll('.target input'))if(!input.reportValidity())return;
   r.done=true;draft.until=Date.now()+90000;
   for(const row of g.rows)if(!row.done&&row.kg==='')row.kg=r.kg;
   const last=history.flatMap(s=>s.groups).find(x=>key(x.name)===key(g.name));
   const ask=shouldAsk(g,j,last);
   r.calibration=ask;
   if(nextStep(draft.groups)){
    draft.breakInfo={i,j,ask};persist();return restScreen();
   }
   persist();return saveGroups(draft.groups);
  }
if(act==='resume')return draft.plan?guide():edit();
  if(act==='planned'){localStorage.setItem(profileKey,JSON.stringify(profile));draft={id:crypto.randomUUID(),start:Date.now(),live:true,plan:mission.title,groups:mission.groups};panel.scrollTop=0;guide();return}
  if(act==='close'){panel.close();return}
  if(act==='live'||act==='later'){panel.scrollTop=0;draft={id:crypto.randomUUID(),start:Date.now(),live:act==='live',groups:[]};edit();if(act==='later')find('#pick')?.focus();return}
  if(act==='share')return shareImage(card);
  if(act==='discard'){if(confirm('Discard this workout?')){localStorage.removeItem(draftKey);draft=null;daily()}return}
  const i=t.closest('article')?.dataset.index,j=t.closest('.row')?.dataset.row,g=draft?.groups[i],r=g?.rows[j];
  if(act==='swap'){
   if(g.rows.some(row=>row.done))return;
   const select=document.createElement('select');select.setAttribute('aria-label','Replace exercise');
   select.add(new Option('Choose exercise',''));
   for(const n of [...new Set([...Object.values(moves).flat(),...library])])if(!draft.groups.some(x=>x.name===n))select.add(new Option(n,n));
   select.onchange=()=>{if(!select.value||g.rows.some(row=>row.done))return;add(select.value);const replacement=draft.groups.pop();while(replacement.rows.length<g.rows.length)replacement.rows.push({...replacement.rows.at(-1)});draft.groups[i]=replacement;edit()};
   t.replaceWith(select);select.focus();return;
  }
  if(act==='feel'){g.feel=t.dataset.value;for(const b of t.parentElement.querySelectorAll('button'))b.setAttribute('aria-pressed',b===t);persist();return}
  if(act==='skip'){draft.until=0;persist();tick();return}
  if(act==='repeat')history[0].groups.forEach(g=>add(g.name,g.rows));
  if(act==='add'){const name=find('#pick').value.trim();if(!name)return find('#pick').focus();add(name)}
  if(act==='remove'){g.rows.splice(j,1);if(!g.rows.length)draft.groups.splice(i,1)}
  if(act==='more')g.rows.push({...g.rows.at(-1),done:false});
  if(act==='check'){
   if(!r.done)for(const input of t.closest('.row').querySelectorAll('input'))if(!input.reportValidity())return;
   r.done=!r.done;
   if(r.done)for(const [k,row] of g.rows.entries())if(!row.done&&row.kg===''){row.kg=r.kg;t.closest('article').querySelector('[data-row="'+k+'"] [data-field="kg"]').value=r.kg;}
   const swap=t.closest('article').querySelector('[data-act="swap"],select');if(swap)swap.hidden=g.rows.some(row=>row.done);
   t.closest('article').querySelector('.feel').hidden=!g.rows.some(row=>row.done);draft.until=r.done?Date.now()+90000:0;
   t.setAttribute('aria-pressed',r.done);t.closest('.row').classList.toggle('done',r.done);persist();tick();return;
  }
  if(act==='save'){
   if(!draft.live&&find('#mins')?.value&&!find('#mins').validity.valid){find('#mins').closest('details').open=true;find('#mins').reportValidity();return}
   if(find('#pick')?.value.trim()){find('output').textContent='Tap Add or clear the exercise field.';return}
   for(const input of panel.querySelectorAll('input'))if((!draft.live||input.closest('.done'))&&!input.reportValidity())return;
   const groups=draft.groups.map(g=>({...g,rows:g.rows.filter(r=>!draft.live||r.done)})).filter(g=>g.rows.length);
   if(!groups.length){find('output').textContent=draft.live?'Confirm a set with ✓ first.':'Add an exercise first.';return}
   if(draft.live&&find('.row:not(.done) input')&&!confirm('Save only checked sets?'))return;
   await saveGroups(groups);
   return;
  }
  edit();
  if(!draft.live)return;
  if(['add','more'].includes(act))find('#pick').scrollIntoView({block:'center'});
 };

 function report(s){

  clearInterval(timer);card=null;
  panel.innerHTML='<button data-act="close">Done</button>'+(s.guidedComplete?'<h1>Workout complete</h1>':'')+'<section class="formats"><section class="resultGraphic"><canvas aria-label="Workout summary"></canvas></section><button class="go" data-act="share" disabled>Share workout</button><div class="exportActions"><button data-download disabled>Download PNG</button></div><div class="shareSwitches"><label><input type="checkbox" data-map checked>Diagram</label><label><input type="checkbox" data-clear>Transparent</label></div></section><output></output><details><summary>Set breakdown</summary>'+s.groups.map(g=>'<h2>'+escape(g.name)+'</h2><p>'+g.rows.map(r=>r.kg+' kg × '+r.reps).join(' · ')+'</p>').join('')+'</details>';
  panel.scrollTop=0;
  mountCard(panel,s,blob=>{card=blob});

 }
 return open;
}

export function needsBaseline(group,history){
 return !group.baseline&&!group.rows.some(r=>r.done)&&!history.some(s=>s.groups?.some(g=>key(g.name)===key(group.name)&&g.rows.length));
}
export function applyBaseline(group,kg,reps,goal){
 const cap=goal==='Strength'?8:goal==='Muscle'?12:14;
 for(const row of group.rows){
  row.kg=kg;row.reps=String(Math.min(Number(reps),cap));
 }
 group.baseline='entered';
 group.hint='Last time · '+(Number(kg)?kg+' kg × ':'')+reps+' reps';
}

export function progressCounts(groups,g){
 return {sets:g.rows.filter(r=>r.done).length,total:g.rows.length,
  exercises:groups.filter(x=>x.rows.length&&x.rows.every(r=>r.done)).length,all:groups.length};
}
function meters(groups,g,finished){
 const {sets,total,exercises,all}=progressCounts(groups,g);
 return `<div class="meters">
 <label>Exercises <b>${exercises} / ${all}</b>${pills('Workout',exercises,all)}</label>
 ${finished?'<div class="win" role="status">✓ '+escape(finished.name)+' complete · '+finished.rows.length+' sets</div>':''}
 <label>Sets <b>${sets} / ${total}</b>${pills('Current exercise',sets,total)}</label></div>`;
}

function pills(name,done,count){
 return `<span class="pills" role="progressbar" aria-label="${name}" aria-valuemin="0" aria-valuemax="${count}" aria-valuenow="${done}">${Array.from({length:count},(_,i)=>'<i class="'+(i<done?'filled':i===done?'current':'')+'"></i>').join('')}</span>`;
}

export function trial(g,profile){
 const name=key(g.name);
 const unloaded=moves.Bodyweight.some(n=>key(n)===name)||['pull-up','dips','hanging leg raise'].includes(name);
 const pair=/dumbbell|hammer curl|biceps curl|lateral raise|chest fly/.test(name)&&!/(hip thrust|goblet)/.test(name);
 const kg=unloaded?0:/lateral raise|chest fly/.test(name)?2:/leg press|deadlift|bench press|squat|hip thrust/.test(name)?10:pair?4:5;
 g.baseline='trial';
 g.hint=unloaded?'Start with bodyweight':(pair?'Combined weight for both hands. ':'')+'Light trial only. Adjust to your equipment and comfort.';
 for(const row of g.rows){
  row.kg=String(kg);
  row.reps=String(Math.min(Number(row.reps),profile.level==='New'?8:10));
 }
}
export function shouldAsk(g,j,last){
 const r=g.rows[j];
 const prior=last?.rows[j]??last?.rows.at(-1);
 const increased=prior&&+r.kg>+prior.kg;
 return (j===0&&(!last||increased))||(+r.reps<=+r.target-2)||
  (j===g.rows.length-1&&!!last&&!g.rows[0].calibration);
}
export function rate(g,j,feel){
 const r=g.rows[j],next=g.rows[j+1];
 r.feel=g.feel=feel;
 if(!next||next.done||feel==='Right')return;
 const previous={...next};
 next.kg=r.kg;
 if(feel==='Easy')next.reps=String(Math.min(9999,+r.reps+2));
 if(feel==='Hard'){
  if(+r.kg>=2){
   next.kg=String(Math.max(1,Math.floor(+r.kg*.9)));
   next.reps=r.reps;
  }else next.reps=String(Math.max(1,+r.reps-2));
 }
 for(const row of g.rows.slice(j+2))if(!row.done&&row.kg===previous.kg&&row.reps===previous.reps){row.kg=next.kg;row.reps=next.reps}
}
