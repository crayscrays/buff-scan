import assert from 'node:assert/strict';
import {RepCounter,angle,weightCandidates,jointSample} from './dist/engine.mjs';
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
 releaseCamera(){ctx.stream=null;events.push('released');},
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
