import assert from 'node:assert/strict';
import {RepCounter,angle,weightCandidates,jointSample} from './dist/engine.mjs';
import {hitForAttempt,newHits,hitCounts} from './dist/hits.mjs';
import {reviewValues,drawFinalCard} from './dist/video-export.mjs';
assert.deepEqual(reviewValues([{},{}],[{value:'12.5',unit:'kg'},{value:'',unit:'lb'}],'66'),{weights:[{weight:12.5,unit:'kg'},{weight:null,unit:'lb'}],bodyKg:66});
assert.throws(()=>reviewValues([{}],[{value:'1001',unit:'kg'}],'66'),/set 1/);
assert.throws(()=>reviewValues([{}],[{value:'10',unit:'kg'}],'0'),/body weight/);
const painted=[];const cardCtx={fillText:(t)=>painted.push(String(t)),fillRect(){},save(){},restore(){},scale(){},set fillStyle(v){},set font(v){},set textAlign(v){}};
drawFinalCard(cardCtx,480,854,{sets:[{exercise:'curl',weight:12,unit:'kg',weightBasis:'per-dumbbell',reps:[{}],attempts:[{hit:{label:'GREAT'}}]}],bodyKg:66},{low:3.2,high:7.3},{curl:'Biceps curl'});
assert.ok(painted.some(t=>t.includes('12 kg each'))&&painted.some(t=>t.includes('3.2–7.3 kcal')),'Reviewed load and estimated calories are painted into the export card');
const scored={quality:'full',minAngle:48,maxAngle:160,duration:2,start:0,end:2};
assert.equal(hitForAttempt(scored,'curl',{status:'no-flags',flags:[]}).label,'FANTASTIC');
assert.equal(hitForAttempt({...scored,quality:'partial'},'curl',null).label,'MISS');
assert.equal(hitForAttempt(scored,'curl',{status:'review',flags:['sway','arm']}).label,'GREAT');
const seenHits=new Set();assert.equal(newHits([{exercise:'curl',start:0,attempts:[scored]}],seenHits).length,1);
assert.equal(newHits([{exercise:'curl',start:0,attempts:[scored]}],seenHits).length,0,'Set closure does not flash a rep twice');
assert.deepEqual(hitCounts([{attempts:[{hit:{label:'GREAT'}},{hit:{label:'FANTASTIC'}},{hit:{label:'MISS'}}]}]),{MISS:1,POOR:0,GOOD:0,GREAT:1,EXCELLENT:0,FANTASTIC:1});
assert.equal(angle({x:0,y:0},{x:1,y:0},{x:2,y:0}),180);
const run=(counter,values,start=0,side=23)=>{let t=start;for(const value of values){for(let i=0;i<10;i++){counter.update(value,t,side);t+=.05;}}return t;};
const squat=new RepCounter('squat');run(squat,[175,90,175,90,175]);assert.equal(squat.reps.length,2,'Two complete squats');
const partial=new RepCounter('squat');run(partial,[175,125,175,125,175]);assert.equal(partial.reps.length,0,'Partial bends do not count');
const curl=new RepCounter('curl');run(curl,[170,45,170]);assert.equal(curl.reps.length,1,'Curl uses its own thresholds');
const lost=new RepCounter('squat');let t=run(lost,[175,90]);lost.update(NaN,t+1);run(lost,[175],t+2);assert.equal(lost.reps.length,0,'Tracking loss invalidates unfinished rep');
const side=new RepCounter('squat');t=run(side,[175,90]);run(side,[175],t,24);assert.equal(side.reps.length,0,'Side switch invalidates unfinished rep');
assert.deepEqual(weightCandidates('20 kg 20 kg 12.5 lbs 2026'),[{value:20,unit:'kg'},{value:12.5,unit:'lb'}]);assert.deepEqual(weightCandidates('20 30 40'),[],'Unlabelled numbers are not weights');
assert.equal(jointSample([], 'squat'),null);console.log('Passed: angles, full cycles, partials, tracking loss, side switches, weight label parsing, absent landmarks.');

import {AutoSet,WeightEvidence,bodyFeatures} from './dist/auto-engine.mjs';
import {readFile} from 'node:fs/promises';
const weights=new WeightEvidence();
weights.add('20 kg',0);weights.add('20 kg',.2);assert.equal(weights.suggestion(),null,'Same moment cannot establish a label');
weights.add('20 kg',4);assert.equal(weights.suggestion().value,20);
weights.add('10 kg',8);weights.add('10 kg',12);assert.equal(weights.suggestion(),null,'Tied labels stay unknown');
const ambiguous=new WeightEvidence();ambiguous.add('10 kg 20 kg',0);ambiguous.add('10 kg 20 kg',4);assert.equal(ambiguous.suggestion(),null);
assert.equal(bodyFeatures([]),null);
const auto=new AutoSet();let at=0;
const features=knee=>({side:11,knee,elbow:175,upright:true,horizontal:false,elbowLow:false,elbowHigh:false,wristHigh:false});
for(const value of [175,90,175,90,175])for(let j=0;j<10;j++){auto.update(features(value),at,'squat');at+=.05;}
assert.equal(auto.exercise,'squat');assert.equal(auto.reps.length,2,'Initial establishing reps are retained');
const unknown=new AutoSet();let ut=0;for(const value of [175,90,175,90,175])for(let j=0;j<10;j++){unknown.update(features(value),ut,null);ut+=.05;}
assert.equal(unknown.exercise,'squat','Repeated knee cycles recognize squats without image classification');
// Each frame moves less than five degrees, but cumulative motion must keep the set alive.
for(let j=0;j<130;j++){auto.update(features(175-j*.5),at,'squat');at+=.1;}
assert.equal(auto.shouldFinish(at),false,'Slow continuous motion does not end a set');
auto.update(features(110),at,'squat');assert.equal(auto.shouldFinish(at+11),true,'Rest ends the set');
const markup=await readFile(new URL('./dist/index.html',import.meta.url),'utf8');
const app=await readFile(new URL('./dist/app.js',import.meta.url),'utf8');
const ids=[...markup.matchAll(/id="([^"]+)"/g)].map(m=>m[1]);
assert.equal(ids.length,new Set(ids).size,'UI IDs are unique');
for(const match of app.matchAll(/\$\('([^']+)'\)/g))assert.ok(ids.includes(match[1]),'Missing UI element: '+match[1]);
console.log('Passed: automatic exercise lock, uncertainty, slow movement, set completion, repeated weight evidence, DOM references.');

// Exercise camera startup with mocked browser hardware and a delayed model loader.
import vm from 'node:vm';
const cameraSource=app.slice(app.indexOf('async function cameraOn()'),app.indexOf('async function begin()'));
async function startupCase({cancel=false,deny=false,modelFailure=false}={}){
 const events=[];const elements=new Map();const el=id=>{if(!elements.has(id))elements.set(id,{value:'',hidden:false,textContent:'',removeAttribute(){},replaceChildren(){},async play(){events.push('preview');}});return elements.get(id);};
 let ready;const models=new Promise(resolve=>ready=resolve);
 const ctx={active:false,loading:false,finishing:false,run:0,stream:null,uploadedBlob:null,uploadUrl:null,source:'camera',$:el,
 controls:busy=>events.push(busy?'disabled':'enabled'),view:()=>{},status:message=>events.push(message),
 releaseCamera(){ctx.stream=null;events.push('released');},stopPaint(){},
 navigator:{mediaDevices:{async getUserMedia(){events.push('permission');if(deny)throw Object.assign(new Error('denied'),{name:'NotAllowedError'});return {getVideoTracks:()=>[{getSettings:()=>({deviceId:'test'})}]};},async enumerateDevices(){return [];}}},
 async loadModels(){events.push('models');await models;if(modelFailure)throw Error('model offline');},async begin(){ctx.active=true;events.push('recording');},URL,Option:class{}};
 vm.createContext(ctx);vm.runInContext(cameraSource,ctx);const pending=ctx.cameraOn();await new Promise(resolve=>setImmediate(resolve));
 if(!deny){assert.deepEqual(events.filter(x=>['permission','preview','models','recording'].includes(x)),['permission','preview','models'],'Camera opens before model loading finishes');if(cancel){ctx.run++;ctx.stream=null;}}
 ready();await pending;
 assert.equal(ctx.loading,false);
 if(cancel||deny||modelFailure)assert.equal(events.includes('recording'),false);
 else assert.equal(events.includes('recording'),true);
 if(deny)assert.ok(events.some(x=>x.includes('Camera access was blocked')));
 if(modelFailure)assert.ok(events.some(x=>x.includes('Startup failed')));
}
await startupCase();await startupCase({cancel:true});await startupCase({deny:true});await startupCase({modelFailure:true});
console.log('Passed: immediate preview, delayed AI startup, cancellation, denied camera access and AI failure recovery.');

for(const key of ['curl','press','pushup']){
 const set=new AutoSet();let tm=0;
 for(const elbow of [175,45,175,45,175])for(let n=0;n<10;n++){
 set.update({side:11,elbow,knee:175,upperVisible:true,lowerVisible:false,upright:key!=='pushup',horizontal:key==='pushup',elbowLow:key==='curl',elbowHigh:key==='press',wristHigh:key==='press',wristBelow:key==='pushup'},tm);tm+=.05;
 }
 assert.equal(set.exercise,key);assert.equal(set.reps.length,2);
}
const still=new AutoSet();for(let n=0;n<200;n++)still.update(features(175),n*.05);assert.equal(still.exercise,null,'Standing still does not match an exercise');
const cropped=Array.from({length:33},()=>({x:0,y:0,visibility:0}));
for(const [i,x,y] of [[11,.4,.2],[13,.4,.4],[15,.4,.6],[23,.4,.7]])cropped[i]={x,y,visibility:.9};
const upper=bodyFeatures(cropped,640,480);assert.ok(upper.upperVisible);assert.equal(upper.lowerVisible,false);assert.ok(Number.isFinite(upper.elbow));assert.ok(Number.isNaN(upper.knee));
console.log('Passed: four pose templates, stationary rejection and upper-body-only tracking.');

const moderateCurl=new RepCounter('curl');run(moderateCurl,[170,80,170,80,170]);assert.equal(moderateCurl.reps.length,2,'Curls need a meaningful bend, not an extreme closed angle');const smallCurl=new RepCounter('curl');run(smallCurl,[170,120,170]);assert.equal(smallCurl.reps.length,0,'Small elbow bends do not count');


// Feed synthetic camera landmarks through extraction and all competing counters.
import {PATTERNS,EXERCISES,eligible} from './dist/auto-engine.mjs';
function landmarks(coords){const p=Array.from({length:33},()=>({x:0,y:0,visibility:0}));for(const [i,x,y] of coords)p[i]={x,y,visibility:.95};return p;}
function lateralPose(a){
 const r=a*Math.PI/180,dx=.20*Math.sin(r),dy=.20*Math.cos(r);
 return landmarks([[11,.4,.2],[12,.6,.2],[23,.4,.6],[24,.6,.6],
 [13,.4-dx,.2+dy],[15,.4-1.8*dx,.2+1.8*dy],[14,.6+dx,.2+dy],[16,.6+1.8*dx,.2+1.8*dy]]);
}
function rowPose(bent){return landmarks([[11,.3,.3],[13,.3,.48],[15,bent?.47:.3,bent?.48:.66],[23,.55,.5],[25,.55,.75],[27,.55,.98]]);}
function hingePose(bent){return landmarks([[11,bent?.22:.55,bent?.5:.15],[23,.55,.5],[25,.55,.75],[27,.55,.98]]);}
function fromPoses(poses){const set=new AutoSet();let t=0;for(const p of poses)for(let n=0;n<20;n++){set.update(bodyFeatures(p,640,480,set.side),t);t+=.05;}return set;}
for(const [key,poses] of [
 ['lateral',[0,90,0,90,0].map(lateralPose)],
 ['row',[false,true,false,true,false].map(rowPose)],
 ['hinge',[false,true,false,true,false].map(hingePose)]
]){
 const set=fromPoses(poses);assert.equal(set.exercise,key,key+' recognized from landmarks');assert.equal(set.reps.length,2,key+' retains both reps');
}
assert.equal(fromPoses([0,45,0,45,0].map(lateralPose)).exercise,null,'Partial raises rejected');
assert.equal(fromPoses([0,0,0,0,0].map(lateralPose)).exercise,null,'Stationary arms rejected');
const obscured=lateralPose(90);obscured[16].visibility=.1;
assert.equal(eligible(bodyFeatures(obscured,640,480),'lateral'),false,'Both arms required for lateral raise');
const bentRow=bodyFeatures(rowPose(true),640,480);
assert.equal(eligible(bentRow,'curl'),false,'Rows cannot qualify as standing curls');
assert.equal(eligible(bentRow,'pushup'),false,'Hip hinge excludes pushups');
assert.equal(eligible({...bentRow,knee:100},'row'),false,'Deep knee bend excluded from row');
assert.equal(eligible({...bentRow,knee:100},'hinge'),false,'Deep knee bend excluded from hinge');
for(const key of ['row','hinge','lateral']){
 const c=new RepCounter('press',PATTERNS[key]);let tm=run(c,[175,40]);c.update(NaN,tm+1);run(c,[175],tm+2);assert.equal(c.reps.length,0,key+' interrupted rep rejected');
}
assert.equal(Object.keys(PATTERNS).length,7);assert.equal(Object.keys(EXERCISES).length,8);
assert.ok(app.includes('Object.entries(PATTERNS)'),'Guide driven by detector catalog');
assert.ok(app.includes('Object.entries(EXERCISES)'),'Review options include all patterns');
console.log('Passed: new patterns from landmarks, partial/stationary rejection, missing arms, row/curl separation, knee gating, interrupted cycles and catalog UI.');


import {Workout,formAssessment,calorieEstimate,summary} from './dist/workout.mjs';
import {featureVector,trainBaseline,makeSample} from './dist/training.mjs';
const partialAttempt=new RepCounter('curl');run(partialAttempt,[170,115,170]);assert.equal(partialAttempt.reps.length,0);assert.equal(partialAttempt.attempts[0].quality,'partial');
const interrupted=new RepCounter('curl');let it=run(interrupted,[170,80]);interrupted.update(NaN,it+1);assert.equal(interrupted.reps.length,0);assert.equal(interrupted.attempts[0].quality,'uncertain');
const work=new Workout();let wt=0;
function addCurls(){for(const elbow of [170,80,170,80,170])for(let n=0;n<20;n++){work.update({side:11,elbow,knee:NaN,upperVisible:true,lowerVisible:false,upright:true,horizontal:false,elbowLow:true},wt);wt+=.05;}}
addCurls();assert.equal(work.current.exercise,'curl');assert.equal(work.reps.length,2);wt+=11;work.tick(wt);assert.equal(work.sets.length,1);assert.equal(work.current.exercise,null);
addCurls();work.finish(wt);assert.equal(work.sets.length,2);assert.equal(work.reps.length,4);assert.equal(summary(work.sets).full,4);
const stable=Array.from({length:21},(_,i)=>({t:i*.1,features:{torsoLean:0,shoulder:10,elbow:100,knee:null,hip:null,lateralAngle:null,armDifference:0}}));
const fullRep={start:0,end:2,duration:2,quality:'full'};
assert.equal(formAssessment(stable,'curl',fullRep).status,'no-flags');
const swaying=stable.map((s,i)=>({...s,features:{...s.features,torsoLean:i*2}}));
assert.equal(formAssessment(swaying,'curl',fullRep).status,'review');
assert.equal(formAssessment(stable,'squat',fullRep).status,'not-assessable','No unsupported form claims');
assert.equal(formAssessment(stable.map(s=>({...s,features:null})),'curl',fullRep).status,'not-assessable');
assert.equal(calorieEstimate(work.sets,null),null);assert.equal(calorieEstimate([],66),null);
const estimate=calorieEstimate([{reps:[{duration:60}]}],60);assert.equal(estimate.low,3.15);assert.equal(estimate.high,6.825);assert.equal(estimate.seconds,60);
assert.equal(featureVector(stable).length,24);
assert.throws(()=>featureVector(stable.map(s=>({...s,features:null}))),/Too little/);
const training=[];
for(const group of ['a','b','c'])for(const label of ['curl','idle'])for(let n=0;n<2;n++)training.push({schema:'buff-scan-training-v1',id:group+label+n,sessionId:group+label+n,start:0,end:2,group,label,vector:Array(24).fill(label==='curl'?1:0)});
const fitted=trainBaseline(training,'c');assert.equal(fitted.report.accuracy,1);assert.deepEqual(fitted.report.trainingGroups,['a','b']);assert.equal(fitted.report.testClips,4);assert.equal(fitted.model.installed,false);
assert.throws(()=>trainBaseline(training.filter(s=>s.group!=='b'),'c'),/three participants/);
assert.throws(()=>trainBaseline([...training,{...training[0],id:'overlap'}],'c'),/Overlapping/);
assert.throws(()=>trainBaseline(training.filter(s=>s.label!=='idle'),'c'),/two labels/);
assert.throws(()=>makeSample({session:{duration:2,poseSamples:stable},start:0,end:2,label:'curl',group:'',source:'own-consented'}),/participant/);
console.log('Passed: automatic multiple sets, partial and uncertain attempts, scoped form flags, calorie inputs, training features and person-held-out evaluation.');


// Exercise result rendering and per-set editing with a minimal DOM.
function fakeElement(){return {children:[],value:'',textContent:'',hidden:false,disabled:false,append(...x){this.children.push(...x);},replaceChildren(...x){this.children=x;},setAttribute(){},removeAttribute(){},load(){},play(){return Promise.resolve();}};}
const uiElements=new Map();const ui=id=>{if(!uiElements.has(id))uiElements.set(id,fakeElement());return uiElements.get(id);};
const resultCtx={score:arcadeScore,document:{createElement:fakeElement,body:{classList:{remove(){}}}},$:ui,Option:class{constructor(label,value){this.label=label;this.value=value;}},summary,calorieEstimate,formatCalories,selectedSetIndex:0,currentSession:null,replayUrl:null,quickSessionId:null,
 profileWeight:()=>null,renderReport(){},recordingExtension:()=>'webm',view(){},name:k=>k,time:s=>String(Math.round(s)),URL:{createObjectURL:()=>'',revokeObjectURL(){}},EXERCISES,
 async dbAction(mode,fn){return fn({put:()=>{}});},alert:m=>{throw Error(m);},setTimeout(){}};
vm.createContext(resultCtx);
vm.runInContext(app.slice(app.indexOf('function stat('),app.indexOf('function download(')),resultCtx);
const uiSession={id:'test',date:'2026-12-02',duration:40,exercise:'mixed',source:'camera',blob:null,reps:[],sets:[
 {exercise:'curl',start:0,end:2,reps:[{...fullRep}],attempts:[{...fullRep,form:{status:'no-flags',flags:[],checks:['Torso steadiness']}}],weight:10,unit:'kg',weightBasis:'unconfirmed',reviewedCount:null},
 {exercise:'squat',start:15,end:17,reps:[{...fullRep,start:15,end:17}],attempts:[{...fullRep,start:15,end:17}],weight:null,unit:'kg',weightBasis:'unconfirmed',reviewedCount:null}]};
resultCtx.showResult(uiSession);assert.equal(ui('setList').children.length,2);assert.equal(ui('reviewExercise').value,'curl');
ui('setList').children[1].onclick();assert.equal(ui('reviewExercise').value,'squat');assert.equal(ui('reviewWeight').value,'');
ui('correctedReps').value='3';ui('reviewWeight').value='20';ui('reviewExercise').value='row';ui('reviewUnit').value='kg';ui('reviewBasis').value='total-load';ui('bodyKg').value='60';
await ui('saveCorrection').onclick();assert.equal(uiSession.sets[1].reviewedCount,3);assert.equal(uiSession.sets[1].weight,20);assert.equal(uiSession.sets[0].weight,10);assert.equal(uiSession.sets[1].attempts[0].form.status,'not-assessable');
console.log('Passed: multi-set review renders and corrections apply to the selected set only.');


import {formGrade,recordingOptions,recordingExtension,reportData,formatCalories} from './dist/presentation.mjs';
assert.equal(formGrade([]).label,'Not assessed');
assert.equal(formGrade([{form:{status:'not-assessable'}}]).label,'Not assessed');
assert.equal(formGrade([{form:{status:'no-flags'}}]).label,'Excellent');
assert.equal(formGrade(Array.from({length:4},(_,i)=>({form:{status:i===0?'review':'no-flags'}}))).label,'Good');
assert.equal(formGrade([{form:{status:'review'}}]).label,'Poor');
assert.equal(recordingOptions(t=>t==='video/mp4').mimeType,'video/mp4');
assert.equal(recordingOptions(t=>t==='video/mp4').videoBitsPerSecond,1600000);
assert.equal(recordingOptions(t=>t==='video/mp4',2200000).videoBitsPerSecond,2200000);
assert.equal(formatCalories({low:.1,high:.3}),'0.1–0.3 kcal','Short sets stay visible instead of rounding to zero');
assert.equal(recordingOptions(t=>t==='video/webm').mimeType,'video/webm');
assert.equal(recordingExtension({type:'video/webm'}),'webm');
assert.equal(recordingExtension({type:'video/quicktime'}),'mov');
assert.equal(reportData(uiSession).reps,4,'Report totals include corrected per-set counts');
console.log('Passed: limited form grades, honest container selection and report totals.');


import {score as arcadeScore} from './dist/hits.mjs';
const round=(...tones)=>({attempts:tones.map(tone=>({hit:{tone}}))});
assert.deepEqual(arcadeScore([round('good','great','miss','good'),round('excellent')]),{total:280,best:2,combo:1,gain:100});
addCurls();
const saved=work.sets.length;
for(let i=0;i<150;i++){work.update({side:11,elbow:i%2?170:162,knee:NaN,upperVisible:true,lowerVisible:false,upright:true,horizontal:false,elbowLow:true},wt);wt+=.05;}
assert.equal(work.sets.length,saved+1);
addCurls();assert.equal(work.current.reps.length,2);

import {comboTimeline} from './dist/video-export.mjs';
const clip=(end,...tones)=>({end,attempts:tones.map((tone,i)=>({end:end-tones.length+i+1,hit:{tone}}))});
const events=comboTimeline([clip(5,'good','great','miss','excellent'),clip(16,'fantastic','good')]);
assert.deepEqual(events.map(e=>e.combo),[1,2,0,1,1,2]);
assert.equal(events[3].until,6.5);
assert.equal(events[4].time,15);

import {drawCombo as drawPop} from './dist/video-export.mjs';
const drawn=[];
const fakeCanvas=new Proxy({fillText:text=>drawn.push(text)},{get:(o,k)=>o[k]??(()=>{})});
drawPop(fakeCanvas,{combo:3,tone:'great'},.2);
assert.ok(drawn.includes('GREAT!'));
drawn.length=0;
drawPop(fakeCanvas,{combo:3,tone:'great'},.9);
assert.deepEqual(drawn,['×3','COMBO']);

import {stats as logStats} from './dist/logger.mjs';
const bench=kg=>({name:'Bench press',rows:[{kg,reps:'8'}]});
assert.deepEqual(logStats([bench('42.5'),{name:'Push-up',rows:[{kg:'0',reps:12}]}],[{groups:[bench(40)]}]),{count:2,reps:20,volume:340,records:['bench press'],xp:70});
assert.equal(logStats([bench(40)],[{groups:[bench(40)]}]).records.length,0);

import {nextStep} from './dist/logger.mjs';
const guided=[{name:'Squat',rows:[{},{}]},{name:'Push-up',rows:[{}]}];
for(const [i,j] of [[0,0],[0,1],[1,0]]){
 const step=nextStep(guided);
 assert.deepEqual([step.i,step.j],[i,j]);
 step.r.done=true;
}
assert.equal(nextStep(guided),null);
guided[0].rows[1].done=false;
assert.equal(nextStep(guided).j,1);

import {needsBaseline,applyBaseline} from './dist/logger.mjs';
const unseen={name:'Bench press',rows:[{done:false},{done:false}]};
assert.equal(needsBaseline(unseen,[]),true);
assert.equal(needsBaseline(unseen,[{groups:[bench(40)]}]),false);
applyBaseline(unseen,'42.5','9','Muscle');
assert.equal(needsBaseline(unseen,[]),false);
assert.deepEqual(unseen.rows.map(r=>[r.kg,r.reps,r.done]),[['42.5','9',false],['42.5','9',false]]);
applyBaseline(unseen,'0','18','Fitness');
assert.equal(unseen.rows[0].reps,'14');

import {guides,pictures} from './dist/guides.mjs';
import {moves as guidedMoves} from './dist/coach.mjs';
for(const exercise of Object.values(guidedMoves).flat()){
 const [id,cue]=guides[exercise.toLowerCase()];
 assert.ok(cue.length>20);
 assert.equal(pictures(id).match(/<figure>/g).length,2);
}

import {progressCounts} from './dist/logger.mjs';
const chunks=[{rows:[{done:true},{done:false}]},{rows:[{done:false}]}];
assert.deepEqual(progressCounts(chunks,chunks[0]),{sets:1,total:2,exercises:0,all:2});
chunks[0].rows[1].done=true;
assert.deepEqual(progressCounts(chunks,chunks[1]),{sets:0,total:1,exercises:1,all:2});

import {plan,distribution} from './dist/coach.mjs';
import {card} from './dist/muscles.mjs';
for(const gear of ['Gym','Bodyweight','Dumbbells']){
 const choices=[0,1,2].map(i=>plan({gear,goal:'Muscle',focus:'Balanced',level:'New',minutes:20},[],i));
 assert.equal(new Set(choices.map(p=>p.groups.map(g=>g.name).join())).size,3);
 for(const p of choices){
  assert.equal(distribution(p.groups).reduce((n,x)=>n+x[1],0),100);
  assert.ok(card(p,0).includes('<svg'));
 }
}

import {logger as launchLogger} from './dist/logger.mjs';
{
 const dialog={showModal(){this.open=true},querySelector(){return null}};
 const env={document:globalThis.document,localStorage:globalThis.localStorage};
 try{
  globalThis.document={createElement:()=>dialog,body:{append(){}}};
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>null}});
  const launch=launchLogger({dbAction:async()=>[]});
  await launch();
  assert.ok(dialog.innerHTML.includes('How long today?'));
  const tap=(act,value)=>dialog.onclick({target:{closest:()=>null,dataset:{act,value}}});
  assert.ok(!dialog.innerHTML.includes('What to focus on?'));
  await tap('minutes','35');
  assert.ok(dialog.innerHTML.includes('What do you have today?'));
  await tap('equipment','Bodyweight');
  assert.ok(dialog.innerHTML.includes('What to focus on?'));
  assert.ok(!dialog.innerHTML.includes('How long today?'));
  await tap('daily');
  await tap('minutes','35');
  await tap('focus','Core');
  assert.ok(dialog.innerHTML.includes('Core focus'));
  await tap('refocus');
  assert.ok(dialog.innerHTML.includes('aria-label="Go back"'));
  assert.ok(dialog.innerHTML.includes('data-value="Core" aria-pressed="true"'));
  await tap('daily');
  assert.ok(dialog.innerHTML.includes('data-value="35" aria-pressed="true"'));
  await tap('minutes','35');
  assert.ok(dialog.innerHTML.includes('data-value="Core" aria-pressed="true"'));
  await tap('focus','Core');
  assert.equal(dialog.innerHTML.match(/class="planCard"/g)?.length,3,dialog.innerHTML);
  assert.ok(dialog.innerHTML.includes('Start workout'));
  dialog.querySelector=selector=>['#rest','.recovery','#countdown'].includes(selector)?{}:null;
  dialog.querySelectorAll=()=>[];
  localStorage.setItem=()=>{};
  try{
   await tap('planned');
   assert.ok(dialog.innerHTML.includes('Do this exercise last'));
   await tap('deferMove');
   assert.ok(dialog.innerHTML.includes('Do this exercise last'));
   assert.ok(dialog.innerHTML.includes('Recommend for me'));
   await tap('ignore');
   assert.ok(dialog.innerHTML.includes('Start exercise'));
   await tap('beginMove');
   assert.ok(!dialog.innerHTML.includes('How did it feel?'));
   await tap('done');
   assert.ok(dialog.innerHTML.includes('How did it feel?'));
   await tap('rate','Easy');
   assert.ok(!dialog.innerHTML.includes('How did it feel?'));
   await tap('continue');
   assert.ok(dialog.innerHTML.includes('value="10"'));
   await tap('done');
   assert.ok(dialog.innerHTML.includes('complete · 2 sets'));
  }finally{dialog.onclose()}
 }finally{
  globalThis.document=env.document;
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:env.localStorage});
 }
}

import {trial,rate,shouldAsk} from './dist/logger.mjs';
const calibration={name:'Biceps curl',rows:[{reps:'10'},{reps:'10'},{reps:'10'}]};
trial(calibration,{level:'New'});
assert.equal(calibration.rows[0].kg,'4');
assert.ok(shouldAsk(calibration,0,null));
rate(calibration,0,'Hard');
assert.equal(calibration.rows[1].kg,'3');
assert.equal(calibration.rows[0].kg,'4');
const priorLog={rows:[{kg:'4'}]};
assert.equal(shouldAsk(calibration,0,priorLog),false);
assert.ok(shouldAsk(calibration,0,{rows:[{kg:'2'}]}));
assert.ok(shouldAsk(calibration,2,priorLog));
calibration.rows[1].target='12';
assert.ok(shouldAsk(calibration,1,priorLog));

assert.equal(calibration.rows[2].kg,'3');

import {muscleTargets,liftRow} from './dist/share.mjs';
const lift=(date,kg,reps)=>({date,groups:[{name:'Dumbbell reverse lunge',area:'Legs',rows:Array(3).fill({kg,reps})}]});
const todayLift=lift('2026-12-18',16,16);
assert.deepEqual(liftRow(todayLift.groups[0]),{name:'Reverse lunge',dumbbell:true,sets:3,reps:'16',kg:'16'});
const rowFor=(rows)=>liftRow({name:'Curl',rows:rows.map(([reps,kg])=>({reps,kg}))});
assert.deepEqual(rowFor([[8,12],[10,14],[12,16]]),{name:'Curl',dumbbell:false,sets:3,reps:'8 · 10 · 12',kg:'12 · 14 · 16'});
assert.deepEqual(rowFor([[11,11],[11,12]]),{name:'Curl',dumbbell:false,sets:2,reps:'11',kg:'11 · 12'});
assert.equal(rowFor([[8,12],[10,12]]).kg,'12');
assert.equal(rowFor([[10,0]]).kg,'BW');
import {paint as renderShare,runs} from './dist/share.mjs';
assert.deepEqual(runs([{kg:2,reps:8},{kg:2,reps:8},{kg:4,reps:6}]),[{weight:'2 kg',reps:8,sets:2},{weight:'4 kg',reps:6,sets:1}]);
assert.deepEqual([...muscleTargets(todayLift.groups)],['Legs']);
assert.deepEqual([...muscleTargets([{name:'Bench press'}])],['Chest']);
for(const withMap of [true,false])for(const clear of [true,false]){
 const labels=[],images=[],backs=[];
 const ctx={measureText:t=>({width:t.length*22}),fillText:t=>labels.push(t),fillRect(){},drawImage:(...args)=>images.push(args),beginPath(){},roundRect:(...args)=>backs.push(args),fill(){},stroke(){},createLinearGradient:()=>({addColorStop(){}})};
 const canvas={getContext:()=>ctx};
 renderShare(canvas,todayLift,withMap?{}:null,clear);
 assert.equal(backs.length,clear?0:1);
 assert.equal(images.length,Number(withMap));
 assert.ok(labels.includes('REPS')&&labels.includes('SETS')&&labels.includes('3')&&labels.includes('16'));
 assert.ok(!labels.some(t=>t.includes('PR')||t==='Legs'));
}
console.log('Passed combined muscle and lift exports with rounded and transparent backgrounds.');
for(const width of [320,375,390]){
 const drawn=[];
 const ctx={measureText:t=>({width:t.length*23}),fillRect(){},fillText(...args){drawn.push([this.font,...args])}};
 const canvas={getContext:()=>ctx};
 const groups=[todayLift.groups[0],{name:'Dumbbell shoulder press',rows:[8,10,12,14,16].map((reps,i)=>({reps,kg:12+i*2}))}];
 renderShare(canvas,{...todayLift,groups},null,true);
 const lines=drawn.filter(([font])=>font.includes('42px'));
 assert.equal(lines.length,8);
 assert.equal(new Set(lines.map(v=>v[3])).size,2);
 assert.ok(lines.every(v=>v.length===4));
 assert.ok(canvas.width/3.25>width-40);
 assert.ok(lines.some(v=>v[1]==='12 · 14 · 16 · 18 · 20'));
}

import {exerciseMatches} from './dist/logger.mjs';
const catalogue=['Bench press','Dumbbell shoulder press','Dumbbell row','Push-up','Incline bench press'];
assert.deepEqual(exerciseMatches(catalogue,'db pr'),['Dumbbell shoulder press']);
assert.deepEqual(exerciseMatches(catalogue,'PUSHUP'),['Push-up']);
assert.deepEqual(exerciseMatches(catalogue,'BENCH'),['Bench press','Incline bench press']);
assert.deepEqual(exerciseMatches(catalogue,'unlisted exercise'),[]);
assert.equal(exerciseMatches(catalogue,'').length,5);
console.log('Passed: live search, word matching, aliases and custom exercise fallback.');
{
 const env={document:globalThis.document,localStorage:globalThis.localStorage};
 let stored;
 const input={value:'',focus(){},select(){},scrollIntoView(){}},results={};
 const entry={scrollIntoView(){},querySelector:()=>input};
 const dialog={querySelectorAll:()=>[],showModal(){this.open=true},querySelector:q=>q==='#pick'?input:q==='#results'?results:q.startsWith('article')?entry:null};
 try{
  globalThis.document={createElement:()=>dialog,body:{append(){}}};
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>null,removeItem(){stored=null},setItem(k,v){stored=JSON.parse(v)}}});
  const open=launchLogger({dbAction:async()=>[]});
  const tap=(act,name)=>dialog.onclick({target:{closest:()=>null,dataset:{act,name}}});
  await open();await tap('later');
  assert.ok(dialog.innerHTML.includes('Search exercises'));
  input.id='pick';input.value='bench';dialog.oninput({target:input});
  assert.ok(results.innerHTML.includes('Bench press')&&!results.innerHTML.includes('Squat'));
  input.value='My custom lift';dialog.oninput({target:input});
  assert.ok(results.innerHTML.includes('Add “My custom lift”'));
  const fields=['10','7.5','9','8','8','10'].map(value=>({value,reportValidity:()=>true}));
  dialog.querySelectorAll=q=>q==='[data-entry]'?fields:[];
  input.value='';await tap('pickMove','Dumbbell crunch');
  assert.equal(dialog.innerHTML.match(/<input /g).length,6);
  assert.ok(dialog.innerHTML.includes('Save exercise'));
  assert.ok(!/preset|Effort|nextField|roller/.test(dialog.innerHTML));
  await tap('saveMove');
  assert.deepEqual(stored.groups[0].rows.map(r=>r.kg),['7.5','8','10']);
  await tap('pickMove','Dumbbell crunch');
  assert.ok(dialog.innerHTML.includes('value="7.5"'));
  await dialog.onclick({target:{closest:()=>null,dataset:{act:'lessRow',index:'2'}}});
  fields.splice(4);
  fields[2].value='12';fields[3].value='0';
  await tap('saveMove');
  assert.equal(stored.groups.length,1);
  assert.equal(stored.groups[0].rows.length,2);
  assert.equal(stored.groups[0].rows[1].reps,'12');
  assert.equal(stored.groups[0].rows[1].kg,'0');
  await tap('pickMove','Dumbbell crunch');await tap('deleteMove');
  assert.equal(stored,null);
  dialog.onclose();
 }finally{globalThis.document=env.document;Object.defineProperty(globalThis,'localStorage',{configurable:true,value:env.localStorage})}
}
import {alternatives,prescribe} from './dist/coach.mjs';
for(const gear of Object.keys(guidedMoves)){
 for(const focus of ['Balanced','Legs','Chest','Back',...(gear==='Bodyweight'?['Core','Glutes','Calves']:['Arms','Shoulders'])]){
  for(const minutes of [20,35,50])for(const prior of [[],[{plan:'A',groups:[]}]]){
   const p={gear,focus,minutes,level:'New',goal:'Muscle'};
   const {groups}=plan(p,prior);
   assert.equal(new Set(groups.map(g=>g.name)).size,minutes===20?3:minutes===35?4:6,JSON.stringify(p));
   if(focus!=='Balanced')assert.equal(groups[0].area,focus);
   if(['Chest','Arms','Shoulders','Back'].includes(focus))assert.ok(!groups.some(g=>g.area==='Legs'));
   for(const [index,g] of groups.entries()){
    assert.ok(guides[g.name.toLowerCase()],g.name);
    for(const alt of alternatives(p,groups,index)){
     assert.equal(alt.area,g.area);
     assert.ok(guides[alt.name.toLowerCase()],alt.name);
     assert.ok(!groups.some(x=>x.name===alt.name));
     if(gear==='Bodyweight')assert.ok(guidedMoves.Bodyweight.includes(alt.name));
    }
   }
  }
 }
}
const pastSet={name:'Bench press',feel:'Right',rows:[{kg:'40',reps:'10'},{kg:'40',reps:'10'}]};
const progressed=prescribe({goal:'Muscle'},[{groups:[pastSet]}],{name:'Bench press',area:'Chest'},2);
assert.equal(progressed.rows[0].reps,'11');
assert.match(progressed.hint,/Last time/);
console.log('Passed focused plans, guided alternatives and previous-session context.');
{
 const env={document:globalThis.document,localStorage:globalThis.localStorage};
 const dialog={showModal(){this.open=true},querySelector:q=>q==='#rest'?{}:null};
 let draft;
 try{
  globalThis.document={createElement:()=>dialog,body:{append(){}}};
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>null,setItem:(k,v)=>{if(k==='buff-scan-log-v1')draft=JSON.parse(v)}}});
  const launch=launchLogger({dbAction:async()=>[]});
  const tap=(act,value)=>dialog.onclick({target:{closest:()=>null,dataset:{act,value}}});
  await launch();await tap('minutes','20');await tap('equipment','Gym');await tap('focus','Chest');
  assert.ok(dialog.innerHTML.includes('Other workouts'));
  await tap('planned');
  const first=draft.groups[0].name;
  assert.ok(dialog.innerHTML.includes('Swap exercise'));
  await tap('substitute','0');
  assert.notEqual(draft.groups[0].name,first);
  assert.equal(draft.groups[0].area,'Chest');
  assert.ok(dialog.innerHTML.includes('Undo swap'));
  await tap('undoSwap');assert.equal(draft.groups[0].name,first);
 }finally{
  dialog.onclose();globalThis.document=env.document;
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:env.localStorage});
 }
}
