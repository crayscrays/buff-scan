import {formGrade,recordingOptions,recordingExtension,reportData,reportCanvas,formatCalories} from './presentation.mjs';
import {score,hitForAttempt,newHits,hitCounts} from './hits.mjs?v=combo3';
import {reviewValues,exportReviewedVideo} from './video-export.mjs?v=combo3';
import {TRAINING_LABELS,makeSample,trainBaseline} from './training.mjs';
import {Workout,formAssessment,calorieEstimate,summary} from './workout.mjs?v=combo3';
import {PATTERNS,EXERCISES,AutoSet,WeightEvidence,bodyFeatures,dominantColor} from './auto-engine.mjs?v=combo3';
const $=id=>document.getElementById(id);
// One catalog drives recognition names, the guide and post-session corrections.
for(const [key,pattern] of Object.entries(PATTERNS)){
 const card=document.createElement('article');card.className='exercise-card';
 const title=document.createElement('h3');title.textContent=pattern.name;
 const position=document.createElement('p');position.textContent=pattern.view;
 const cycle=document.createElement('strong');cycle.textContent=pattern.cycle;
 const note=document.createElement('p');note.className='field-note';note.textContent=pattern.note;
 card.append(title,position,cycle,note);$('exerciseGuide').append(card);
}
$('reviewExercise').replaceChildren(...Object.entries(EXERCISES).map(([key,label])=>new Option(label,key)));

let model,stream,recorder,chunks=[],active=false,finishing=false,source='camera',uploadedBlob,uploadUrl,lastFrame=-1,started=0,raf,currentSession,replayUrl;
let reportBlob=null,reportRenderToken=0;
let exportingVideo=false;
let quickSessionId=null;
let workout,poseSamples=[],lastSample=-1,selectedSetIndex=0;
let engine,evidence,ocrWorker,ocrPromise,ocrBusy=false,ocrUnavailable=false;
let run=0,lastOCR=-10,lastPoseTick=0,latestPoints=null,timer,wakeLock,recordingError=false,loading=false,bytes=0;
let recordCanvas,recordStream,paintRaf=0,paintTime=0,hitEvent=null,seenHits=new Set(),recordingAnnotated=false;
const dbPromise=new Promise((resolve,reject)=>{const r=indexedDB.open('buff-scan',2);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('sessions'))r.result.createObjectStore('sessions',{keyPath:'id'});if(!r.result.objectStoreNames.contains('training'))r.result.createObjectStore('training',{keyPath:'id'});};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
dbPromise.catch(()=>status('Device storage unavailable. Download your results before leaving.'));
async function dbAction(mode,fn,storeName='sessions'){const db=await dbPromise;return new Promise((resolve,reject)=>{const tx=db.transaction(storeName,mode),r=fn(tx.objectStore(storeName));tx.oncomplete=()=>resolve(r.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}
function status(message){$('status').textContent=message;$('cameraMessage').textContent=message;}
function time(s){return `${Math.floor(s/60).toString().padStart(2,'0')}:${Math.floor(s%60).toString().padStart(2,'0')}`;}
function name(key){return key==='mixed'?'Multiple exercises':EXERCISES[key]||'Unclassified movement';}
function clock(){return source==='upload'?$('camera').currentTime:(performance.now()-started)/1000;}
function view(id){if($(id).hidden){window.scrollTo?.(0,0);$('replay').pause();}if(id==='studio'&&!active&&!loading){$('cameraEmpty').hidden=false;$('status').textContent='';}for(const v of ['studio','history','result'])$(v).hidden=v!==id;document.querySelectorAll('.nav').forEach(b=>b.classList.toggle('active',b.dataset.view===id));$('pageTitle').textContent=id==='history'?'My sessions':id==='result'?'Set breakdown':'Workout studio';if(id==='history')renderHistory();}
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>{if(active||loading||finishing){status('Finish or cancel the current recording first.');return;}view(b.dataset.view);};
function script(src){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>{s.remove();reject(Error('Model download failed. Check your connection and retry.'));};document.head.append(s);});}
async function loadModels(){
 if(!model){status('Loading body-tracking AI…');const {FilesetResolver,PoseLandmarker}=await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/vision_bundle.mjs');const files=await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm');model=await PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'},runningMode:'VIDEO',numPoses:2,minPoseDetectionConfidence:.6,minTrackingConfidence:.6});}
 $('classifierStatus').textContent='Joint movement matching · no large exercise model';
}

async function getOCR(){if(!ocrPromise)ocrPromise=(async()=>{if(!window.Tesseract)await script('https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js');ocrWorker=await Tesseract.createWorker('eng',1);return ocrWorker;})().catch(e=>{ocrPromise=null;throw e;});return ocrPromise;}
function releaseCamera(){$('nextSet').hidden=true;cancelAnimationFrame(raf);clearInterval(timer);if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;$('camera').pause();$('camera').srcObject=null;wakeLock?.release().catch(()=>{});wakeLock=null;$('liveDot').classList.remove('on');$('stopSet').hidden=true;$('disconnect').hidden=true;}
function stopPaint(){cancelAnimationFrame(paintRaf);paintRaf=0;recordStream?.getTracks().forEach(track=>track.stop());recordStream=null;}
function drawVideoFrame(){
 if(!recordCanvas)return;
 const v=$('camera');if(v.readyState<2)return;
 const c=recordCanvas.getContext('2d'),w=recordCanvas.width,h=recordCanvas.height;
 c.fillStyle='#101914';c.fillRect(0,0,w,h);
 const scale=Math.min(w/v.videoWidth,h/v.videoHeight),dw=v.videoWidth*scale,dh=v.videoHeight*scale;
 c.drawImage(v,(w-dw)/2,(h-dh)/2,dw,dh);
 const overlay=$('overlay');if(overlay.width&&overlay.height)c.drawImage(overlay,(w-dw)/2,(h-dh)/2,dw,dh);
 c.fillStyle='#101914bb';c.fillRect(16,16,w-32,55);
 c.fillStyle='#d2f36a';c.font='bold 23px sans-serif';c.fillText('buff scan',30,52);
 if(workout){c.fillStyle='#fff';c.font='18px sans-serif';c.textAlign='right';c.fillText((engine.exercise?name(engine.exercise):'Finding exercise')+' · '+workout.reps.length+' reps',w-30,52);c.textAlign='left';}
 if(hitEvent&&engine.exercise)drawCombo(c,workout.sets.length+1,clock()-hitEvent.time);
}
function paintRecording(now){if(!active)return;if(now-paintTime>=40){paintTime=now;try{drawVideoFrame();}catch{}}paintRaf=requestAnimationFrame(paintRecording);}
function drawCombo(c,n,age){
 const {combo,total,gain,label,tone}=hitEvent;
 const color={miss:'#ff7565',poor:'#ffac68',good:'#91deff',great:'#83ffcc',excellent:'#d5fa48',fantastic:'#ffd552'}[tone];
 const flash=Math.max(0,1-age*3);
 c.save();
 if(c.canvas===recordCanvas)c.translate(60,115);
 c.fillStyle='#080909e8';c.fillRect(0,0,600,116);
 c.fillStyle='#fff';c.font='bold 21px system-ui';c.textAlign='left';
 c.fillText('SET '+n,18,33);c.fillText(total+' PTS',170,33);
 c.fillStyle=color;c.font='900 '+(36+Math.round(9*flash))+'px system-ui';
 c.fillText('×'+combo+' COMBO',16,78,235);
 c.textAlign='right';c.font='800 26px system-ui';
 c.fillText(label,582,41);c.fillText('+'+gain,582,78);
 for(let i=0;i<10;i++){
  c.fillStyle=i<(combo?(combo-1)%10+1:0)?color:'#383b39';
  c.fillRect(18+i*57,94,51,10);
 }
 c.restore();
}
function checkHits(t){
 const sets=[...workout.sets,...(engine.exercise?[{exercise:engine.exercise,start:engine.startedAt,attempts:engine.attempts}]:[])];
 for(const event of newHits(sets,seenHits)){
  const assessment=formAssessment(poseSamples,event.exercise,event.attempt);
  Object.assign(event.attempt,{form:assessment,hit:hitForAttempt(event.attempt,event.exercise,assessment)});
  hitEvent={...event.attempt.hit,...score(sets),time:t};
 }
 if(!engine.exercise)hitEvent=null;
 $('hitFlash').hidden=!hitEvent;
 if(hitEvent)drawCombo($('hitFlash').getContext('2d'),sets.length,t-hitEvent.time);
}
async function showVideoSummary(sets){
 const counts=hitCounts(sets);
 const c=recordCanvas.getContext('2d'),w=recordCanvas.width,h=recordCanvas.height;
 const paint=()=>{
  c.fillStyle='#101914';c.fillRect(0,0,w,h);
  c.textAlign='center';c.fillStyle='#d2f36a';c.font='bold 24px sans-serif';c.fillText('buff scan',w/2,h*.18);
  c.fillStyle='#fff';c.font='bold 28px sans-serif';c.fillText('WORKOUT COMPLETE',w/2,h*.29);
  c.font='14px sans-serif';c.fillText(sets.length+' sets · '+sets.reduce((n,s)=>n+s.reps.length,0)+' full reps',w/2,h*.34);
  const game=score(sets);c.font='bold 24px sans-serif';c.fillText(game.total+' PTS   /   BEST ×'+game.best,w/2,h*.39);const labels=Object.keys(counts);for(let i=0;i<labels.length;i++){
   const y=h*.43+i*31;c.fillStyle=i>3?'#d2f36a':'#fff';c.font='bold 17px sans-serif';c.textAlign='left';c.fillText(labels[i],w*.18,y);c.textAlign='right';c.fillText(String(counts[labels[i]]),w*.82,y);
  }
  const calories=calorieEstimate(sets,profileWeight());c.fillStyle='#d2f36a';c.font='bold 38px sans-serif';c.textAlign='center';c.fillText(formatCalories(calories)||'Add body weight for kcal',w/2,h*.78,w-40);
  c.font='bold 19px sans-serif';c.fillText('ESTIMATED CALORIES',w/2,h*.82,w-40);
  c.textAlign='center';c.fillStyle='#aebba6';c.font='12px sans-serif';c.fillText('Arcade movement score · limited form checks',w/2,h*.9,w-30);
 };
 paint();await new Promise(resolve=>{const timer=setInterval(paint,100);setTimeout(()=>{clearInterval(timer);resolve();},3500);});
}
function controls(busy){document.body.classList.toggle('is-recording',busy);$('enableCamera').disabled=busy;$('uploadTrigger').disabled=busy;$('cameraSelect').disabled=busy;$('qrOpen').disabled=busy;}
async function cameraOn(){if(active||loading||finishing)return;loading=true;const startupRun=++run;controls(true);view('studio');status('Opening camera. Allow access when your browser asks.');try{
 releaseCamera();source='camera';uploadedBlob=null;if(uploadUrl){URL.revokeObjectURL(uploadUrl);uploadUrl=null;}
 if(!navigator.mediaDevices?.getUserMedia)throw Error('Camera requires HTTPS or localhost.');
 const device=$('cameraSelect').value;stream=await navigator.mediaDevices.getUserMedia({video:device?{deviceId:{exact:device},width:{ideal:720,max:1280},height:{ideal:1280,max:1280},frameRate:{ideal:20,max:24}}:{width:{ideal:720,max:1280},height:{ideal:1280,max:1280},frameRate:{ideal:20,max:24},facingMode:'user'},audio:false});
 const v=$('camera');v.removeAttribute('src');v.muted=true;v.playsInline=true;v.srcObject=stream;await v.play();
 $('cameraEmpty').hidden=true;$('cameraState').textContent='CAMERA ON · PREPARING';$('disconnect').hidden=false;status('Camera ready. Preparing AI; wait before starting your set.');
 const devices=await navigator.mediaDevices.enumerateDevices(),selected=stream.getVideoTracks()[0].getSettings().deviceId;
 $('cameraSelect').replaceChildren(...devices.filter(d=>d.kind==='videoinput').map((d,i)=>{const o=new Option(d.label||`Camera ${i+1}`,d.deviceId);o.selected=d.deviceId===selected;return o;}));
 await loadModels();if(startupRun!==run||!stream)return;await begin();
 }catch(e){active=false;stopPaint();releaseCamera();$('cameraEmpty').hidden=false;$('cameraState').textContent='CAMERA OFF';status(e.name==='NotAllowedError'?'Camera access was blocked. Allow camera access in this site’s browser settings, then retry.':e.name==='NotFoundError'?'No camera found on this device. Try uploading a video.':e.name==='NotReadableError'?'Camera is busy. Close other apps using it, then retry.':`Startup failed: ${e.message}. Tap Start to retry.`);}finally{loading=false;if(!active)controls(false);}}
async function begin(){
 workout=new Workout();engine=workout.current;poseSamples=[];lastSample=-1;evidence=new WeightEvidence();chunks=[];bytes=0;recordingError=false;recorder=null;recordCanvas=null;hitEvent=null;seenHits=new Set();recordingAnnotated=false;lastOCR=-10;lastFrame=-1;latestPoints=null;run++;
 if(source==='camera'&&!window.MediaRecorder)throw Error('This browser cannot record video. Try Chrome or Safari.');
 if(window.MediaRecorder&&HTMLCanvasElement.prototype.captureStream){
  recordCanvas=document.createElement('canvas');recordCanvas.width=720;recordCanvas.height=1280;
  drawVideoFrame();try{recordStream=recordCanvas.captureStream(24);recorder=new MediaRecorder(recordStream,recordingOptions(x=>MediaRecorder.isTypeSupported(x)));recordingAnnotated=true;}catch{stopPaint();recordCanvas=null;recorder=null;}
 }
 if(!recorder&&source==='camera')recorder=new MediaRecorder(stream,recordingOptions(x=>MediaRecorder.isTypeSupported(x)));
 if(recorder){
 recorder.ondataavailable=e=>{if(e.data.size){chunks.push(e.data);bytes+=e.data.size;if(bytes>100*1024*1024&&active)finishSet('Recording reached its memory limit.');}};
 recorder.onerror=()=>{recordingError=true;if(active)finishSet('Video recording failed; movement data retained.');};
 recorder.start(1000);
 }
 started=performance.now();active=true;if(recordingAnnotated)paintRaf=requestAnimationFrame(paintRecording);$('hitFlash').hidden=true;$('cameraEmpty').hidden=true;$('liveDot').classList.add('on');$('cameraState').textContent='RECORDING · WATCHING';$('detectedExercise').textContent='Watching for movement';$('liveWeight').textContent='Looking for a label';$('repCount').textContent='0';$('tempo').textContent='—';$('stopSet').hidden=false;$('disconnect').hidden=false;controls(true);
 $('ocrStatus').textContent='Reading visible labels automatically. Suggestions are editable afterward.';ocrUnavailable=false;
 if(source==='upload')await $('camera').play();
 if(navigator.wakeLock)try{wakeLock=await navigator.wakeLock.request('screen');}catch{}
 status('Recording. Do two full reps to establish a set; rest for 7 seconds to separate sets. Tap Finish & review when done.');
 timer=setInterval(()=>{if(!active)return;const t=clock();$('elapsed').textContent=time(t);if(t>=180)finishSet('Three-minute recording limit reached.');else {workout.tick(t);engine=workout.current;captureSetWeights();checkHits(t);updateLiveHUD();}},250);
 loop();
}
const edges=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]];
function draw(points){const c=$('overlay'),v=$('camera');if(c.width!==v.videoWidth||c.height!==v.videoHeight){c.width=v.videoWidth;c.height=v.videoHeight;}const ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);if(!points)return;ctx.strokeStyle='#d2f36a';ctx.lineWidth=3;for(const[a,b]of edges){if(points[a].visibility<.5||points[b].visibility<.5)continue;ctx.beginPath();ctx.moveTo(points[a].x*c.width,points[a].y*c.height);ctx.lineTo(points[b].x*c.width,points[b].y*c.height);ctx.stroke();}ctx.fillStyle='#ffffff';for(const p of points){if(p.visibility<.5)continue;ctx.beginPath();ctx.arc(p.x*c.width,p.y*c.height,5,0,Math.PI*2);ctx.fill();}}
function crop(rect,maxWidth=640){const v=$('camera'),c=document.createElement('canvas');const [x,y,w,h]=rect;c.width=Math.max(1,Math.round(maxWidth));c.height=Math.max(1,Math.round(maxWidth*h/w));c.getContext('2d').drawImage(v,x,y,w,h,0,0,c.width,c.height);return c;}
async function scanWeight(points,t){
 if(ocrBusy||ocrUnavailable||t-lastOCR<3.5)return;ocrBusy=true;lastOCR=t;const token=run;
 // Read near one visible hand, alternating sides. Never infer a total from one label.
 const wrists=[points[15],points[16]].filter(p=>p.visibility>.65);if(!wrists.length){ocrBusy=false;return;}
 const v=$('camera'),p=wrists[Math.floor(t/3.5)%wrists.length],size=Math.min(v.videoWidth,v.videoHeight)*.45;
 const rect=[Math.max(0,Math.min(v.videoWidth-size,p.x*v.videoWidth-size/2)),Math.max(0,Math.min(v.videoHeight-size,p.y*v.videoHeight-size/2)),size,size];
 const c=crop(rect,640),snapshot=c.toDataURL('image/jpeg',.65),color=dominantColor(c.getContext('2d').getImageData(0,0,c.width,c.height).data);
 try{const ocr=await getOCR();if(!active||token!==run)return;const {data}=await ocr.recognize(c);if(!active||token!==run)return;evidence.add(data.text,t,snapshot,color);const suggestion=evidence.suggestion();$('liveWeight').textContent=suggestion?`${suggestion.value} ${suggestion.unit} · suggested`:'Looking for a clear label';$('ocrStatus').textContent=suggestion?'Repeated label reading found. Review load basis after the set.':'Reading near your hands. Unknown weights stay blank.';
 }catch(e){if(token===run){ocrUnavailable=true;$('ocrStatus').textContent='Weight reader unavailable. You can edit the weight after the set.';}}finally{ocrBusy=false;}
}
function loop(){if(!active)return;const v=$('camera'),now=performance.now();if(v.readyState>=2&&v.currentTime!==lastFrame&&now-lastPoseTick>65){lastFrame=v.currentTime;lastPoseTick=now;try{
 const result=model.detectForVideo(v,now),points=result.landmarks.length===1?result.landmarks[0]:null;latestPoints=points;draw(points);const t=clock();const f=bodyFeatures(points,v.videoWidth,v.videoHeight,engine.side);workout.update(f,t);engine=workout.current;captureSetWeights();
 if(t-lastSample>=.1){lastSample=t;poseSamples.push({t,features:f?Object.fromEntries(['elbow','knee','hip','shoulder','lateralAngle','armDifference','torsoLean','upperVisible','lowerVisible','side'].map(k=>[k,typeof f[k]==='number'&&!Number.isFinite(f[k])?null:f[k]])):null});}
 checkHits(t);
 $('trackingStatus').textContent=result.landmarks.length>1?'Multiple people · counting paused':f?'Body visible · tracking':'No usable joints · show shoulders and hips, plus the moving arms or legs';
 $('angleValue').textContent=f?`Elbow ${Number.isFinite(f.elbow)?Math.round(f.elbow)+'°':'—'} · Knee ${Number.isFinite(f.knee)?Math.round(f.knee)+'°':'—'}`:'No joint angles';
 if(points&&f){scanWeight(points,t);}
 const reps=workout.reps;$('repCount').textContent=reps.length;$('detectedExercise').textContent=engine.exercise?name(engine.exercise):workout.sets.length?'Rest · ready for next set':'Comparing joint movement…';$('classifierStatus').textContent=engine.exercise?'Matched repeated joint-angle cycles':Object.entries(engine.counters).map(([key,c])=>`${name(key)}: ${c.reps.filter(r=>t-r.end<20).length}/2`).join(' · ');$('cameraMessage').textContent=!f?$('trackingStatus').textContent:engine.exercise?`${name(engine.exercise)} · Set ${workout.sets.length+1} · ${engine.reps.length} reps`:'Recording · skeleton tracked. Do two complete cycles. See the supported-exercise guide below. Finish & review saves even unmatched movement.';$('phaseLabel').textContent=engine.exercise?'Full reps detected':'Two full reps establish a set';$('tempo').textContent=reps.length?`${(reps.reduce((s,r)=>s+r.duration,0)/reps.length).toFixed(1)}s`:'—';
 updateLiveHUD();
 
 }catch(e){finishSet(`Tracking stopped: ${e.message}`);return;}}
 if(active)raf=requestAnimationFrame(loop);
}
function captureSetWeights(){
 for(const s of workout.sets){if(s.weightChecked)continue;const ev=new WeightEvidence();ev.observations=evidence.observations.filter(o=>o.t>=s.start&&o.t<=s.end);const w=ev.suggestion();Object.assign(s,{weightChecked:true,weight:w?.value??null,unit:w?.unit||'kg',weightSource:w?'visible-label':'unknown',weightBasis:'unconfirmed',weightEvidence:w,reviewedCount:null});}
}
async function finishSet(reason='Finished manually.'){
 if(!active||finishing)return;finishing=true;active=false;const duration=clock(),setEngine=engine,weight=evidence.suggestion(),poster=workoutPoster();workout.finish(duration);captureSetWeights();
 for(const s of workout.sets){for(const a of s.attempts){a.form=formAssessment(poseSamples,s.exercise,a);a.hit=hitForAttempt(a,s.exercise,a.form);}}run++;$('stopSet').disabled=true;clearInterval(timer);cancelAnimationFrame(raf);cancelAnimationFrame(paintRaf);let blob=source==='upload'?uploadedBlob:null;
 if(recordingAnnotated&&recorder?.state==='recording')await showVideoSummary(workout.sets);
 if(recorder?.state==='recording')await new Promise(resolve=>{recorder.addEventListener('stop',resolve,{once:true});recorder.stop();});
 const generatedVideo=!!recorder&&!recordingError&&chunks.length>0;
 if(generatedVideo)blob=new Blob(chunks,{type:recorder.mimeType});
 stopPaint();releaseCamera();controls(false);$('stopSet').disabled=false;
 currentSession={id:crypto.randomUUID(),date:new Date().toISOString(),exercise:workout.sets.length&&workout.sets.every(x=>x.exercise===workout.sets[0].exercise)?workout.sets[0].exercise:workout.sets.length?'mixed':'unknown',weight:weight?.value??null,unit:weight?.unit||'kg',weightSource:weight?'visible-label':'unknown',weightBasis:'unconfirmed',weightEvidence:weight,reviewedCount:null,duration,reps:workout.reps,sets:workout.sets,poseSamples,poster,bodyKg:profileWeight(),blob,recordingAnnotated:generatedVideo&&recordingAnnotated,source,sourceFilename:source==='upload'?uploadedBlob?.name??null:null,reason,recognition:'Pose joint movement templates v3; limited heuristic form observations'};
 try{await dbAction('readwrite',s=>s.put(currentSession));}catch{alert('Device storage is unavailable or full. Download your recording and breakdown to keep them.');}
 chunks=[];finishing=false;selectedSetIndex=0;showResult(currentSession);updateCount();status(reason);
}
async function cancel(){if(loading&&!active){run++;releaseCamera();$('cameraEmpty').hidden=false;$('cameraState').textContent='CAMERA OFF';status('Camera closed. Waiting for AI preparation to finish before retrying.');return;}if(!active)return;active=false;run++;if(recorder?.state==='recording')await new Promise(resolve=>{recorder.addEventListener('stop',resolve,{once:true});recorder.stop();});stopPaint();releaseCamera();chunks=[];controls(false);$('cameraEmpty').hidden=false;$('cameraState').textContent='CAMERA OFF';status('Recording cancelled. No workout saved.');}
$('enableCamera').onclick=cameraOn;$('cameraSelect').onchange=()=>{};$('stopSet').onclick=()=>finishSet();$('disconnect').onclick=cancel;
$('uploadTrigger').onclick=()=>$('uploadVideo').click();$('uploadVideo').onchange=async e=>{const file=e.target.files[0];if(!file||loading||active)return;loading=true;controls(true);try{
 if(file.size>100*1024*1024)throw Error('Use a clip smaller than 100 MB.');await loadModels();releaseCamera();source='upload';uploadedBlob=file;if(uploadUrl)URL.revokeObjectURL(uploadUrl);uploadUrl=URL.createObjectURL(file);const v=$('camera');v.src=uploadUrl;
 await new Promise((resolve,reject)=>{v.onloadeddata=resolve;v.onerror=()=>reject(Error('Video format not supported. Try MP4 or WebM.'));v.load();});v.onloadeddata=null;v.onerror=null;if(!Number.isFinite(v.duration)||v.duration>180)throw Error('Use a workout segment up to three minutes long.');await begin();
 }catch(err){active=false;stopPaint();releaseCamera();controls(false);$('cameraEmpty').hidden=false;status(err.message);}finally{loading=false;e.target.value='';}};
$('camera').onended=()=>{if(active)finishSet('Uploaded clip analysed.');};
function stat(label,value){const row=document.createElement('div');row.className='result-stat';const a=document.createElement('span'),b=document.createElement('b');a.textContent=label;b.textContent=value;row.append(a,b);return row;}
function sessionSets(s){return Array.isArray(s.sets)?s.sets:s.exercise!=='unknown'?[{...s,attempts:s.reps.map(r=>({...r,quality:'full'}))}]:[];}
function reviewTarget(){return currentSession.sets?.[selectedSetIndex]??currentSession;}
function quickReview(session){
 const sets=sessionSets(session),container=$('quickSetWeights');
 if(quickSessionId===session.id&&container.children.length===sets.length)return;
 container.replaceChildren();
 quickSessionId=session.id;
 for(const [i,set] of sets.entries()){
  const row=document.createElement('div');row.className='quick-set';
  const label=document.createElement('label');label.textContent='Set '+(i+1)+' · '+(set.reviewedCount??set.reps.length)+' reps'+(session.exercise==='mixed'?' · '+name(set.exercise):'');label.htmlFor='quickSet'+i;
  const input=document.createElement('input');input.id='quickSet'+i;input.type='number';input.min='0';input.max='1000';input.step='0.5';input.placeholder='Weight unknown';input.value=set.weight??'';
  const unit=document.createElement('select');unit.setAttribute('aria-label','Set '+(i+1)+' weight unit');unit.append(new Option('kg','kg'),new Option('lb','lb'));unit.value=set.unit||'kg';
  row.append(label,input,unit);container.append(row);
 }
 $('quickBodyKg').value=session.bodyKg??profileWeight()??'';
 $('quickCalorie').textContent='';
}
function quickInputs(){return reviewValues(sessionSets(currentSession),[...$('quickSetWeights').querySelectorAll('.quick-set')].map(row=>({value:row.querySelector('input').value,unit:row.querySelector('select').value})),$('quickBodyKg').value);}
async function saveQuickReview(){
 const values=quickInputs(),sets=sessionSets(currentSession);
 for(let i=0;i<sets.length;i++){
  const set=currentSession.sets?.[i]??currentSession,review=values.weights[i],changed=set.weight!==review.weight||set.unit!==review.unit;
  set.weight=review.weight;set.unit=review.unit;
  if(changed)set.weightSource=review.weight===null?'unknown':'user-confirmed';
 }
 currentSession.bodyKg=values.bodyKg;currentSession.calories=calorieEstimate(sets,values.bodyKg);
 $('bodyKg').value=values.bodyKg??'';saveProfileWeight(values.bodyKg??'');
 if(!currentSession.preview)await dbAction('readwrite',store=>store.put(currentSession));
 renderReport(currentSession.calories);
 return currentSession.calories;
}
function showResult(session){
 currentSession=session;document.body.classList.remove('is-recording');view('result');
 const sets=sessionSets(session),totals=summary(sets);
 if(selectedSetIndex>=sets.length)selectedSetIndex=0;
 const target=reviewTarget();
 quickReview(session);
 const game=score(sets);
 $('highScore').textContent=game.total?game.total+' pts   /   Best combo ×'+game.best:'';
 $('workoutTitle').textContent=name(session.exercise);
 $('resultSubtitle').textContent=new Date(session.date).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
 $('scoreline').replaceChildren(stat('Reps',sets.reduce((n,s)=>n+(s.reviewedCount??s.reps.length),0)),stat('Sets',totals.sets),stat('Duration',time(session.duration)));
 if(replayUrl)URL.revokeObjectURL(replayUrl);
 $('replay').hidden=!session.blob;$('noRecording').hidden=!!session.blob;$('downloadVideo').disabled=!session.blob;
 $('downloadOriginal').hidden=!session.blob;
 if(session.blob){replayUrl=URL.createObjectURL(session.blob);$('replay').src=replayUrl;}else{$('replay').removeAttribute('src');$('replay').load();}
 $('resultMetrics').replaceChildren(stat('Detected sets',totals.sets),stat('Full-range reps',totals.full),stat('Partial attempts',totals.partial),stat('Uncertain attempts',totals.uncertain),stat('Form: no flags observed',totals.noFlags),stat('Form: review suggested',totals.review),stat('Form: not assessed',totals.notAssessed),stat('Recording duration',time(session.duration)));
 $('setList').replaceChildren(...sets.map((s,i)=>{
  const b=document.createElement('button');b.className='outline full';b.textContent='Set '+(i+1)+' · '+name(s.exercise)+' · '+(s.reviewedCount??s.reps.length)+' reps · '+(s.weight==null?'Weight unknown':s.weight+' '+s.unit+' ('+s.weightBasis+')')+(i===selectedSetIndex?' · selected':'');
  b.onclick=()=>{selectedSetIndex=i;showResult(session);};return b;
 }));
 if(!sets.length)$('setList').textContent='No set identified. Your video and joint samples can still be labelled for training.';
 $('reviewSetTitle').textContent=sets.length?'Review set '+(selectedSetIndex+1):'Review unclassified clip';
 $('correctedReps').value=target.reviewedCount??target.reps.length;$('reviewExercise').value=target.exercise||'unknown';$('reviewWeight').value=target.weight??'';$('reviewUnit').value=target.unit||'kg';$('reviewBasis').value=target.weightBasis||'unconfirmed';
 $('weightEvidenceNote').textContent=target.weightEvidence?'Repeated visible label; confirm whether this is per dumbbell, total load or machine stack.':'No reliable label reading. Weight stays unknown unless you review it.';
 $('weightEvidenceImage').hidden=!target.weightEvidence?.image;if(target.weightEvidence?.image)$('weightEvidenceImage').src=target.weightEvidence.image;
 const attempts=target.attempts??target.reps;
 $('repTimeline').replaceChildren(...attempts.map((r,i)=>{const b=document.createElement('button');b.textContent='Attempt '+(i+1)+' · '+(r.hit?.label||r.quality||'full');const small=document.createElement('small');small.textContent=time(r.start)+' · '+(r.form?.status||'not-assessable')+(r.form?.flags?.length?' · '+r.form.flags.join('; '):'');b.append(small);b.disabled=!session.blob;b.onclick=()=>{$('replay').currentTime=r.start;$('replay').play().catch(()=>{});};return b;}));
 if(!attempts.length)$('repTimeline').textContent='No assessable attempts. Review the recording.';
 $('bodyKg').value=session.bodyKg??profileWeight()??'';renderCalories();
 const ext=recordingExtension(session.blob);$('downloadVideo').textContent=session.blob?'Save video · '+ext.toUpperCase():'No video available';
 $('videoFormatNote').textContent=session.blob?(session.recordingAnnotated?(ext==='mp4'?'720p · Includes rep ratings and summary.':'720p annotated WebM · this browser cannot encode MP4. Use a browser with MP4 recording support.'):(session.source==='upload'?'Original uploaded clip; this browser cannot capture the annotated video.':'Camera video; this browser cannot capture the annotated video.')):'Record a workout to download its video.';
 $('sampleStart').value=Math.max(0,target.start??0).toFixed(1);$('sampleEnd').value=Math.min(session.duration,target.end??session.duration).toFixed(1);
 $('trainingLabel').value=target.exercise in EXERCISES&&target.exercise!=='unknown'?target.exercise:'';
 $('trainingNotice').textContent='No trained classifier installed. Saving examples does not change live detection yet.';
}
function renderCalories(){
 const kg=$('quickBodyKg').value===''?null:Number($('quickBodyKg').value),estimate=calorieEstimate(sessionSets(currentSession),kg);
 $('calorieHeadline').textContent=formatCalories(estimate)||($('quickBodyKg').value?'No counted reps':'Add body weight');
 $('calorieResult').textContent=estimate?formatCalories(estimate)+' estimated during '+Math.round(estimate.seconds)+' seconds of counted movement. Gross energy; rest excluded. Assumes 3–6.5 MET, not measured intensity.':'Calories unavailable without body weight and counted movement. Body weight cannot be determined from video.';
 $('quickCalorie').textContent=estimate?'From '+Math.round(estimate.seconds)+' seconds of counted movement · rest excluded.':$('quickBodyKg').value?'No full reps were counted for a calorie estimate.':'Enter body weight above to see a calorie range.';
 renderReport(estimate);
}
$('quickBodyKg').oninput=()=>{$('bodyKg').value=$('quickBodyKg').value;renderCalories();};
$('bodyKg').oninput=()=>{$('quickBodyKg').value=$('bodyKg').value;renderCalories();};
$('saveCorrection').onclick=async()=>{
 const count=Number($('correctedReps').value),raw=$('reviewWeight').value,weight=raw===''?null:Number(raw),kg=$('bodyKg').value===''?null:Number($('bodyKg').value);
 if(!Number.isInteger(count)||count<0||count>999||weight!==null&&(!Number.isFinite(weight)||weight<0||weight>1000)||kg!==null&&(!Number.isFinite(kg)||kg<25||kg>350)){alert('Check reps, load and optional body weight (25–350 kg).');return;}
 const target=reviewTarget(),exercise=$('reviewExercise').value;
 if(target.exercise!==exercise)for(const a of target.attempts??[]){a.form={status:'not-assessable',checks:[],flags:['Exercise label changed; original assessment invalidated']};}
 Object.assign(target,{reviewedCount:count,exercise,weight,unit:$('reviewUnit').value,weightBasis:$('reviewBasis').value,weightSource:weight===null?'unknown':'user-confirmed'});
 currentSession.bodyKg=kg;currentSession.calories=calorieEstimate(sessionSets(currentSession),kg);
 if(currentSession.sets?.length)currentSession.exercise=new Set(currentSession.sets.map(s=>s.exercise)).size===1?currentSession.sets[0].exercise:'mixed';
 try{await dbAction('readwrite',s=>s.put(currentSession));quickSessionId=null;showResult(currentSession);$('saveCorrection').textContent='Review saved ✓';setTimeout(()=>$('saveCorrection').textContent='Save review',2000);}catch{alert('Could not save. Export your results.');}
};
function download(blob,filename){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}
$('downloadVideo').onclick=async()=>{
 if(!currentSession.blob||exportingVideo)return;
 exportingVideo=true;$('downloadVideo').disabled=true;
 try{
  const estimate=await saveQuickReview();
  $('videoFormatNote').textContent='Updating video locally at normal playback speed. Keep this page open…';
  const output=await exportReviewedVideo(currentSession,estimate,EXERCISES,percent=>{$('downloadVideo').textContent='Creating video · '+percent+'%';});
  download(output,`buff-scan-${currentSession.id}-reviewed.${recordingExtension(output)}`);
  $('videoFormatNote').textContent='Updated video downloaded · '+recordingExtension(output).toUpperCase()+' · '+(output.size/1024/1024).toFixed(1)+' MB. Calories are estimated; weight labels are your reviewed values.';
 }catch(e){$('videoFormatNote').textContent=e.message||'Could not create updated video. Your original recording is still available.';}
 finally{exportingVideo=false;$('downloadVideo').disabled=false;$('downloadVideo').textContent='Save & download video';}
};$('downloadData').onclick=()=>{const {blob,poseSamples,...data}=currentSession;download(new Blob([JSON.stringify({...data,note:'Experimental recognition. Suggested weight is a visible label, not a verified total. Form flags are limited heuristics, not a certification. Calories are an estimate requiring body weight.'},null,2)],{type:'application/json'}),'buff-scan-breakdown.json');};$('anotherSet').onclick=()=>{$('replay').pause();view('studio');$('cameraEmpty').hidden=false;cameraOn();};
$('downloadOriginal').onclick=()=>{if(currentSession.blob)download(currentSession.blob,`buff-scan-${currentSession.id}-original.${recordingExtension(currentSession.blob)}`);};
async function updateCount(){try{$('historyCount').textContent=(await dbAction('readonly',s=>s.getAll())).length;}catch{}}
async function renderHistory(){try{const sessions=(await dbAction('readonly',s=>s.getAll())).sort((a,b)=>b.date.localeCompare(a.date));$('sessionList').replaceChildren();if(!sessions.length){const empty=document.createElement('div');empty.className='empty';empty.textContent='No workouts yet. Record a set to see it here.';$('sessionList').append(empty);}for(const s of sessions){const row=document.createElement('div');row.className='session';const info=document.createElement('div'),h=document.createElement('h3'),p=document.createElement('p');h.textContent=`${name(s.exercise)} · ${sessionSets(s).length} sets · ${s.sets?.reduce((n,x)=>n+(x.reviewedCount??x.reps.length),0)??s.reviewedCount??s.reps.length} reps`;p.textContent=`${s.weight===null?'Weight unknown':s.weight+' '+s.unit} · ${time(s.duration)} · ${new Date(s.date).toLocaleString()}${s.reviewedCount!==null?' · Reviewed':''}`;info.append(h,p);const open=document.createElement('button');open.className='outline';open.textContent='Replay';open.onclick=()=>{selectedSetIndex=0;showResult(s);};const del=document.createElement('button');del.className='delete';del.textContent='Delete';del.onclick=async()=>{if(confirm('Delete this set and its saved video from this device?')){try{await dbAction('readwrite',store=>store.delete(s.id));renderHistory();updateCount();}catch{alert('Could not delete this set.');}}};row.append(info,open,del);$('sessionList').append(row);}}catch{$('sessionList').textContent='Browser storage is unavailable. Enable site storage to keep your sessions.';}}
$('qrOpen').onclick=async()=>{const url=new URL(location.href);url.search='';$('stationLink').value=url.href;$('qrDialog').showModal();try{if(!window.qrcode)await script('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js');const qr=qrcode(0,'M');qr.addData(url.href);qr.make();$('qrCode').innerHTML=qr.createSvgTag({cellSize:4,margin:12,scalable:true});}catch(e){$('qrCode').textContent=e.message;}};
$('qrClose').onclick=()=>$('qrDialog').close();$('copyLink').onclick=async()=>{try{await navigator.clipboard.writeText($('stationLink').value);$('copyLink').textContent='Copied ✓';}catch{$('stationLink').select();}};
updateCount();window.addEventListener('beforeunload',e=>{if(active||finishing){e.preventDefault();e.returnValue='';}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&active)finishSet('Stopped because the app moved to the background.');});
window.addEventListener('pagehide',()=>{if(stream)stream.getTracks().forEach(t=>t.stop());});


$('trainingLabel').replaceChildren(new Option('Choose label',''),...Object.entries(TRAINING_LABELS).map(([k,v])=>new Option(v,k)));
$('saveSample').onclick=async()=>{
 try{
  if(!$('sampleConsent').checked)throw Error('Confirm that you may use this recording for training.');
  const sample=makeSample({session:currentSession,start:Number($('sampleStart').value),end:Number($('sampleEnd').value),label:$('trainingLabel').value,group:$('participantId').value,source:$('sampleSource').value});
  const existing=await dbAction('readonly',s=>s.getAll(),'training');
  if(existing.some(s=>s.sessionId===sample.sessionId&&s.start===sample.start&&s.end===sample.end))throw Error('This exact interval is already saved. Choose a different example.');
  await dbAction('readwrite',s=>s.put(sample),'training');$('trainingNotice').textContent='Training example saved locally. Live recognition has not changed.';await trainingCount();
 }catch(e){$('trainingNotice').textContent=e.message;}
};
async function trainingCount(){try{const rows=await dbAction('readonly',s=>s.getAll(),'training');$('trainingCount').textContent=rows.length+' labelled examples · '+new Set(rows.map(s=>s.group)).size+' participants';}catch{$('trainingCount').textContent='Training storage unavailable';}}
$('exportTraining').onclick=async()=>{try{const samples=await dbAction('readonly',s=>s.getAll(),'training');if(!samples.length)throw Error('Save labelled examples after reviewing a recording first.');download(new Blob([JSON.stringify({schema:'buff-scan-training-bundle-v1',samples},null,2)],{type:'application/json'}),'buff-scan-training.json');}catch(e){$('trainingStatus').textContent=e.message;}};
$('trainPreview').onclick=async()=>{
 try{const samples=await dbAction('readonly',s=>s.getAll(),'training');const result=trainBaseline(samples,$('testParticipant').value.trim());$('trainingStatus').textContent='Held-out accuracy: '+Math.round(result.report.accuracy*100)+'% on '+result.report.testClips+' clips from '+result.report.testGroup+'. Experimental baseline only; not installed in live detection. Model and evaluation downloaded.';download(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}),'buff-scan-baseline.json');}catch(e){$('trainingStatus').textContent=e.message;}
};
trainingCount();


function profileWeight(){const n=Number($('profileKg').value);return Number.isFinite(n)&&n>=25&&n<=350?n:null;}
function saveProfileWeight(value){$('profileKg').value=value;try{if(profileWeight())localStorage.setItem('buff-scan-body-kg',String(profileWeight()));else localStorage.removeItem('buff-scan-body-kg');}catch{}}
try{$('profileKg').value=localStorage.getItem('buff-scan-body-kg')??'';}catch{}
$('profileKg').oninput=()=>saveProfileWeight($('profileKg').value);
function workoutPoster(){try{const v=$('camera');if(v.readyState<2||!v.videoWidth)return null;return crop([0,0,v.videoWidth,v.videoHeight],720).toDataURL('image/jpeg',.65);}catch{return null;}}
$('nextSet').onclick=()=>{
 if(!active||!engine.exercise)return;
 workout.close(clock(),'Manual split');engine=workout.current;captureSetWeights();
 hitEvent=null;$('hitFlash').hidden=true;updateLiveHUD();
};
function updateLiveHUD(){
 if(!workout)return;
 const current=workout.current,sets=[...workout.sets,...(current.exercise?[{exercise:current.exercise,reps:current.reps,attempts:current.attempts}]:[])];
 $('liveExercise').textContent=current.exercise?name(current.exercise):workout.sets.length?'Rest · ready for next set':'Finding your movement…';
 const n=workout.sets.length+1,left=current.restLeft(clock());
 $('nextSet').hidden=!current.exercise||source==='upload';
 $('cameraState').textContent='REC   /   SET '+n;
 if(current.exercise||workout.sets.length)$('cameraMessage').textContent=current.exercise?(left<=5?'Resting · Set '+(n+1)+' in '+left+'s':name(current.exercise)):'Set '+(n-1)+' saved · Start set '+n;
 $('liveSets').textContent=n;$('liveReps').textContent=current.reps.length;
 const currentEvidence=new WeightEvidence();currentEvidence.observations=evidence.observations.filter(o=>o.t>=(current.startedAt??workout.sets.at(-1)?.end??0));const weight=currentEvidence.suggestion();$('hudWeight').textContent=weight?weight.value+' '+weight.unit:'—';
 const calories=calorieEstimate(sets,profileWeight());$('liveCalories').textContent=calories?formatCalories(calories).replace(' kcal',''):'—';
 const recent=current.attempts.slice(-5).map(a=>({...a,form:formAssessment(poseSamples,current.exercise,a)}));
 const grade=formGrade(recent);$('liveForm').textContent='Form · '+grade.label;$('liveForm').dataset.tone=grade.tone;
 $('liveFormNote').textContent=recent.length?grade.note:current.exercise?'Finish a rep for limited form feedback.':'Two complete reps establish a set.';
}
async function renderReport(estimate){
 const token=++reportRenderToken;reportBlob=null;$('downloadReport').disabled=true;$('reportStatus').textContent='Preparing report…';
 try{const canvas=await reportCanvas(currentSession,EXERCISES,estimate);if(token!==reportRenderToken)return;
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(token!==reportRenderToken)return;if(!blob)throw Error('Could not create image');
 reportBlob=blob;$('reportPreview').src=canvas.toDataURL('image/png');$('downloadReport').disabled=false;$('reportStatus').textContent='Shareable report image · form ratings are limited estimates.';
 }catch{$('reportStatus').textContent='Report image unavailable. Your breakdown can still be exported.';}
}
$('downloadReport').onclick=()=>{if(reportBlob)download(reportBlob,'buff-scan-report.png');};


// Explicit demo mode for reviewing mobile layout. Never saves simulated workouts.
if(new URLSearchParams(location.search).get('preview')==='1'){
 $('previewBar').hidden=false;
 const demoSets=Array.from({length:3},(_,set)=>{const start=set*45;const reps=Array.from({length:10},(_,i)=>({start:start+i*3,end:start+(i+1)*3,duration:3,quality:'full',form:{status:set===2&&i===4?'review':'no-flags',flags:set===2&&i===4?['Torso sway exceeded 15° in this camera view']:[],checks:['Torso steadiness','Upper-arm position']}}));return {exercise:'curl',start,end:start+30,reps,attempts:reps,weight:10,unit:'kg',weightBasis:'per-dumbbell',weightSource:'user-confirmed',reviewedCount:null};});
 const demo={id:'mobile-preview',preview:true,date:new Date().toISOString(),duration:135,exercise:'curl',sets:demoSets,reps:demoSets.flatMap(s=>s.reps),bodyKg:70,blob:null,source:'camera',poseSamples:[]};
 function previewStart(){document.body.classList.remove('is-recording');view('studio');$('cameraEmpty').hidden=false;$('stopSet').hidden=true;$('cameraState').textContent='PREVIEW · CAMERA OFF';}
 function previewLive(){
  view('studio');document.body.classList.add('is-recording');$('cameraEmpty').hidden=true;$('stopSet').hidden=false;$('stopSet').textContent='Preview report';
  $('cameraState').textContent='DEMO · NOT RECORDING';$('cameraMessage').textContent='Illustrative preview · simulated movement and stats';$('trackingStatus').textContent='Demo skeleton';$('liveExercise').textContent='Biceps curl';
  $('liveSets').textContent='2';$('liveReps').textContent='8';$('hudWeight').textContent='10 kg';$('liveCalories').textContent='3–7';$('elapsed').textContent='01:12';$('phaseLabel').textContent='18 full-range reps total';
  $('liveForm').textContent='Form · Excellent';$('liveForm').dataset.tone='excellent';$('liveFormNote').textContent='No flags in recent demo reps · limited checks';
  hitEvent={combo:8,total:1060,gain:135,tone:'excellent',label:'EXCELLENT'};$('hitFlash').hidden=false;drawCombo($('hitFlash').getContext('2d'),2,1);const canvas=$('overlay');canvas.width=720;canvas.height=960;const c=canvas.getContext('2d');c.clearRect(0,0,720,960);
  const joints=[[360,170],[360,245],[280,275],[245,405],[285,310],[440,275],[475,405],[485,535],[310,520],[410,520],[295,685],[425,685],[275,845],[445,845]];
  c.lineWidth=13;c.lineCap='round';c.strokeStyle='#d2f36a';for(const [a,b] of [[0,1],[1,2],[2,3],[3,4],[1,5],[5,6],[6,7],[2,8],[5,9],[8,9],[8,10],[10,12],[9,11],[11,13]]){c.beginPath();c.moveTo(...joints[a]);c.lineTo(...joints[b]);c.stroke();}
  for(const p of joints){c.fillStyle='#f3f8e8';c.beginPath();c.arc(...p,10,0,Math.PI*2);c.fill();}
 }
 function previewResult(){selectedSetIndex=0;showResult(demo);$('trainingNotice').textContent='Demo only. Recording and training actions are disabled.';}
 $('previewStart').onclick=previewStart;$('previewLive').onclick=previewLive;$('previewResult').onclick=previewResult;
 $('enableCamera').onclick=previewLive;$('stopSet').onclick=previewResult;$('anotherSet').onclick=previewStart;
 for(const id of ['uploadTrigger','saveCorrection','saveSample','trainPreview','exportTraining','profileKg'])$(id).disabled=true;
 $('bodyKg').oninput=renderCalories; // Demo inputs never update the real profile.
 previewStart();
}

const options=$('options');
$('tips').onclick=()=>{
 for(const item of document.querySelectorAll('#studio .setup,#studio .exercise-guide, header #qrOpen')){
  const marker=document.createComment('guide');
  item.before(marker);
  options.append(item);
  options.addEventListener('close',()=>marker.replaceWith(item),{once:true});
 }
 options.showModal();
};
