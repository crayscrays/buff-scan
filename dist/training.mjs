export const TRAINING_LABELS={squat:'Squat',curl:'Biceps curl',press:'Shoulder press',pushup:'Push-up',lateral:'Lateral raise',row:'Bent-over row',hinge:'Hip hinge',lunge:'Lunge',situp:'Sit-up',triceps:'Overhead triceps extension',jumpingjack:'Jumping jack',idle:'Rest / other movement'};
export const FEATURE_KEYS=['elbow','knee','hip','shoulder','lateralAngle','torsoLean'];
export function featureVector(samples){
 if(!Array.isArray(samples)||samples.length<10)throw Error('At least 10 tracked samples are required.');
 const visible=samples.filter(s=>s.features).length/samples.length;
 if(visible<.7)throw Error('Too little visible movement: improve framing or select another interval.');
 const vector=[];
 for(const key of FEATURE_KEYS){
  const values=samples.map(s=>s.features?.[key]).filter(v=>typeof v==='number'&&Number.isFinite(v));
  const mean=values.length?values.reduce((a,b)=>a+b,0)/values.length:0;
  vector.push(mean/180,values.length?(Math.max(...values)-Math.min(...values))/180:0,values.length?Math.sqrt(values.reduce((n,x)=>n+(x-mean)**2,0)/values.length)/180:0,values.length/samples.length);
 }
 return vector;
}
export function makeSample({session,start,end,label,group,source}){
 if(!(label in TRAINING_LABELS))throw Error('Choose an exercise label.');
 if(!group?.trim())throw Error('Enter a consistent participant ID; use the same ID for all clips from that person.');
 if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end>session.duration+.1||end-start<1)throw Error('Choose a valid interval at least one second long.');
 const samples=(session.poseSamples??[]).filter(s=>s.t>=start&&s.t<=end);
 const vector=featureVector(samples);
 return {schema:'buff-scan-training-v1',id:crypto.randomUUID(),sessionId:session.id,label,group:group.trim(),source,sourceFilename:session.sourceFilename??null,attribution:source==='mmfit-7607736-cc-by-4.0'?'Strömbäck, Huang and Radu. MM-Fit (2020), DOI 10.1145/3432701. Video/depth release: https://zenodo.org/records/7607736, CC BY 4.0. Features extracted with MediaPipe.':null,start,end,vector,samples,featureKeys:FEATURE_KEYS,createdAt:new Date().toISOString()};
}
function distance(a,b){return Math.sqrt(a.reduce((n,x,i)=>n+(x-b[i])**2,0)/a.length);}
export function predict(model,vector){
 if(!Array.isArray(vector)||vector.length!==model.mean.length)return null;
 const x=vector.map((v,i)=>(v-model.mean[i])/model.scale[i]);
 const ranked=Object.entries(model.centroids).map(([label,c])=>({label,distance:distance(x,c)})).sort((a,b)=>a.distance-b.distance);
 return ranked[0]??null;
}
export function trainBaseline(samples,testGroup){
 const usable=samples.filter(s=>s.schema==='buff-scan-training-v1');
 const sessions=new Map();
 for(const s of usable){
  if(!s.group||!s.sessionId||!(s.label in TRAINING_LABELS))throw Error('Every example needs a participant, source recording and recognised label.');
  const prior=sessions.get(s.sessionId)||[];
  if(prior.some(p=>p.group!==s.group))throw Error('One recording cannot belong to different participants.');
  if(prior.some(p=>Math.max(p.start,s.start)<Math.min(p.end,s.end)))throw Error('Overlapping intervals from one recording cannot be independent training examples.');
  prior.push(s);sessions.set(s.sessionId,prior);
 }
 const groups=[...new Set(usable.map(s=>s.group))];
 if(groups.length<3)throw Error('Collect samples from at least three participants for a first person-held-out evaluation.');
 if(!groups.includes(testGroup))throw Error('Choose an existing participant ID for testing.');
 const train=usable.filter(s=>s.group!==testGroup),test=usable.filter(s=>s.group===testGroup),labels=[...new Set(usable.map(s=>s.label))];
 if(labels.length<2)throw Error('Collect at least two labels, including rest / other movement.');
 if(!labels.includes('idle'))throw Error('Include rest / other movement examples so ordinary actions are tested.');
 for(const label of labels){
  const rows=train.filter(s=>s.label===label),testing=test.filter(s=>s.label===label);
  if(rows.length<4||new Set(rows.map(s=>s.group)).size<2||testing.length<2)throw Error('Each label needs four training clips across two people and two clips from the held-out test person: '+label);
 }
 const dim=FEATURE_KEYS.length*4;
 for(const s of usable)if(!Array.isArray(s.vector)||s.vector.length!==dim||!s.vector.every(Number.isFinite))throw Error('Invalid feature vector.');
 const mean=Array.from({length:dim},(_,i)=>train.reduce((n,s)=>n+s.vector[i],0)/train.length);
 const scale=mean.map((m,i)=>Math.max(.01,Math.sqrt(train.reduce((n,s)=>n+(s.vector[i]-m)**2,0)/train.length)));
 const centroids={};
 for(const label of labels){const rows=train.filter(s=>s.label===label);centroids[label]=mean.map((m,i)=>rows.reduce((n,s)=>n+(s.vector[i]-m)/scale[i],0)/rows.length);}
 const model={schema:'buff-scan-baseline-v1',kind:'nearest-centroid-angle-statistics',mean,scale,centroids,featureKeys:FEATURE_KEYS,installed:false};
 const confusion={},perClass={};let correct=0;
 for(const s of test){const p=predict(model,s.vector).label;correct+=p===s.label?1:0;confusion[s.label]??={};confusion[s.label][p]=(confusion[s.label][p]??0)+1;perClass[s.label]??={correct:0,total:0};perClass[s.label].total++;if(p===s.label)perClass[s.label].correct++;}
 return {model,report:{testGroup,trainingGroups:groups.filter(g=>g!==testGroup),trainClips:train.length,testClips:test.length,accuracy:correct/test.length,perClass,confusion,warning:'Prototype evaluation only. No production accuracy claim. Rep counting and form checks are not trained by this model.'}};
}
