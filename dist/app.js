import {EXERCISES,PROMPTS,AutoSet,ClassVotes,WeightEvidence,bodyFeatures,dominantColor} from './auto-engine.mjs';
const $=id=>document.getElementById(id);
let model,stream,recorder,chunks=[],active=false,finishing=false,source='camera',uploadedBlob,uploadUrl,lastFrame=-1,started=0,raf,currentSession,replayUrl;
let engine,votes,evidence,worker,workerReady=false,workerBusy=false,workerPromise,ocrWorker,ocrPromise,ocrBusy=false,ocrUnavailable=false;
let run=0,lastClassify=-10,lastOCR=-10,lastPoseTick=0,latestPoints=null,timer,wakeLock,recordingError=false,loading=false,bytes=0;
const dbPromise=new Promise((resolve,reject)=>{const r=indexedDB.open('buff-scan',1);r.onupgradeneeded=()=>r.result.createObjectStore('sessions',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
dbPromise.catch(()=>status('Device storage unavailable. Download your results before leaving.'));
async function dbAction(mode,fn){const db=await dbPromise;return new Promise((resolve,reject)=>{const tx=db.transaction('sessions',mode),r=fn(tx.objectStore('sessions'));tx.oncomplete=()=>resolve(r.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}
function status(message){$('status').textContent=message;$('cameraMessage').textContent=message;}
function time(s){return `${Math.floor(s/60).toString().padStart(2,'0')}:${Math.floor(s%60).toString().padStart(2,'0')}`;}
function name(key){return EXERCISES[key]||'Unclassified movement';}
function clock(){return source==='upload'?$('camera').currentTime:(performance.now()-started)/1000;}
function view(id){for(const v of ['studio','history','result'])$(v).hidden=v!==id;document.querySelectorAll('.nav').forEach(b=>b.classList.toggle('active',b.dataset.view===id));$('pageTitle').textContent=id==='history'?'My sessions':id==='result'?'Set breakdown':'Workout studio';if(id==='history')renderHistory();}
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>{if(active||loading||finishing){status('Finish or cancel the current recording first.');return;}view(b.dataset.view);};
function script(src){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>{s.remove();reject(Error('Model download failed. Check your connection and retry.'));};document.head.append(s);});}
async function loadModels(){
 if(!model){status('Loading body-tracking AI…');const {FilesetResolver,PoseLandmarker}=await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/vision_bundle.mjs');const files=await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm');model=await PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'},runningMode:'VIDEO',numPoses:2,minPoseDetectionConfidence:.6,minTrackingConfidence:.6});}
 if(!workerPromise){$('classifierStatus').textContent='Downloading exercise AI. First use can take a few minutes; the browser caches model files.';status('Preparing exercise AI. First download can take a few minutes; keep this page open.');workerPromise=new Promise((resolve,reject)=>{
 worker=new Worker(new URL('./classifier-worker.js',import.meta.url),{type:'module'});
 const timeout=setTimeout(()=>{worker.terminate();workerPromise=null;reject(Error('Exercise AI took too long to load. Retry on a stable connection.'));},180000);
 worker.onerror=()=>{clearTimeout(timeout);workerBusy=false;workerReady=false;workerPromise=null;reject(Error('Exercise AI could not start in this browser. Try current Chrome or Safari.'));if(active)finishSet('Exercise model stopped; review the result.');};
 worker.onmessage=({data})=>{if(data.type==='ready'){clearTimeout(timeout);workerReady=true;$('classifierStatus').textContent='Exercise AI ready · runs locally';resolve();}
 else if(data.type==='progress'){$('classifierStatus').textContent=`Loading exercise AI file: ${data.progress}% · no video upload`;if(loading)status(`Preparing exercise AI: ${data.progress}% of current file. Wait before lifting.`);}
 else if(data.type==='prediction'){workerBusy=false;if(active&&data.run===run)votes.add(data.predictions,data.t);}
 else if(data.type==='error'){clearTimeout(timeout);workerBusy=false;if(!workerReady){worker.terminate();workerPromise=null;reject(Error(data.message));}else{$('classifierStatus').textContent='Exercise reading failed. Continuing with existing evidence.';}}
 };worker.postMessage({type:'load'});
 });}
 await workerPromise;
}
async function getOCR(){if(!ocrPromise)ocrPromise=(async()=>{if(!window.Tesseract)await script('https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js');ocrWorker=await Tesseract.createWorker('eng',1);return ocrWorker;})().catch(e=>{ocrPromise=null;throw e;});return ocrPromise;}
function releaseCamera(){cancelAnimationFrame(raf);clearInterval(timer);if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;$('camera').pause();$('camera').srcObject=null;wakeLock?.release().catch(()=>{});wakeLock=null;$('liveDot').classList.remove('on');$('stopSet').hidden=true;$('disconnect').hidden=true;}
function controls(busy){$('enableCamera').disabled=busy;$('uploadTrigger').disabled=busy;$('cameraSelect').disabled=busy;$('qrOpen').disabled=busy;}
async function cameraOn(){if(active||loading||finishing)return;loading=true;const startupRun=++run;controls(true);view('studio');status('Opening camera. Allow access when your browser asks.');try{
 releaseCamera();source='camera';uploadedBlob=null;if(uploadUrl){URL.revokeObjectURL(uploadUrl);uploadUrl=null;}
 if(!navigator.mediaDevices?.getUserMedia)throw Error('Camera requires HTTPS or localhost.');
 const device=$('cameraSelect').value;stream=await navigator.mediaDevices.getUserMedia({video:device?{deviceId:{exact:device},width:{ideal:1280},height:{ideal:720}}:{width:{ideal:1280},height:{ideal:720},facingMode:'user'},audio:false});
 const v=$('camera');v.removeAttribute('src');v.muted=true;v.playsInline=true;v.srcObject=stream;await v.play();
 $('cameraEmpty').hidden=true;$('cameraState').textContent='CAMERA ON · PREPARING';$('disconnect').hidden=false;status('Camera ready. Preparing AI; wait before starting your set.');
 const devices=await navigator.mediaDevices.enumerateDevices(),selected=stream.getVideoTracks()[0].getSettings().deviceId;
 $('cameraSelect').replaceChildren(...devices.filter(d=>d.kind==='videoinput').map((d,i)=>{const o=new Option(d.label||`Camera ${i+1}`,d.deviceId);o.selected=d.deviceId===selected;return o;}));
 await loadModels();if(startupRun!==run||!stream)return;await begin();
 }catch(e){active=false;releaseCamera();$('cameraEmpty').hidden=false;$('cameraState').textContent='CAMERA OFF';status(e.name==='NotAllowedError'?'Camera access was blocked. Allow camera access in this site’s browser settings, then retry.':e.name==='NotFoundError'?'No camera found on this device. Try uploading a video.':e.name==='NotReadableError'?'Camera is busy. Close other apps using it, then retry.':`Startup failed: ${e.message}. Tap Open camera to retry.`);}finally{loading=false;if(!active)controls(false);}}
async function begin(){
 engine=new AutoSet();votes=new ClassVotes();evidence=new WeightEvidence();chunks=[];bytes=0;recordingError=false;recorder=null;lastClassify=-10;lastOCR=-10;lastFrame=-1;latestPoints=null;run++;
 if(source==='camera'){
 if(!window.MediaRecorder)throw Error('This browser cannot record video. Try Chrome or Safari.');
 const mime=['video/webm;codecs=vp8','video/mp4','video/webm'].find(x=>MediaRecorder.isTypeSupported(x));recorder=new MediaRecorder(stream,mime?{mimeType:mime,videoBitsPerSecond:2000000}:undefined);
 recorder.ondataavailable=e=>{if(e.data.size){chunks.push(e.data);bytes+=e.data.size;if(bytes>100*1024*1024&&active)finishSet('Recording reached its memory limit.');}};
 recorder.onerror=()=>{recordingError=true;if(active)finishSet('Video recording failed; movement data retained.');};
 recorder.start(1000);
 }
 started=performance.now();active=true;$('cameraEmpty').hidden=true;$('liveDot').classList.add('on');$('cameraState').textContent='RECORDING · WATCHING';$('detectedExercise').textContent='Watching for movement';$('liveWeight').textContent='Looking for a label';$('repCount').textContent='0';$('tempo').textContent='—';$('stopSet').hidden=false;$('disconnect').hidden=false;controls(true);
 $('ocrStatus').textContent='Reading visible labels automatically. Suggestions are editable afterward.';ocrUnavailable=false;
 if(source==='upload')await $('camera').play();
 if(navigator.wakeLock)try{wakeLock=await navigator.wakeLock.request('screen');}catch{}
 status('Recording. Do two full reps to establish a set; pause for 10 seconds to finish.');
 timer=setInterval(()=>{if(!active)return;const t=clock();$('elapsed').textContent=time(t);if(t>=180)finishSet('Three-minute recording limit reached.');else if(source==='camera'&&engine.shouldFinish(t))finishSet('Set finished after 10 seconds without lifting.');},250);
 loop();
}
const edges=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]];
function draw(points){const c=$('overlay'),v=$('camera');if(c.width!==v.videoWidth||c.height!==v.videoHeight){c.width=v.videoWidth;c.height=v.videoHeight;}const ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);if(!points)return;ctx.strokeStyle='#d2f36a';ctx.lineWidth=3;for(const[a,b]of edges){if(points[a].visibility<.65||points[b].visibility<.65)continue;ctx.beginPath();ctx.moveTo(points[a].x*c.width,points[a].y*c.height);ctx.lineTo(points[b].x*c.width,points[b].y*c.height);ctx.stroke();}}
function crop(rect,maxWidth=640){const v=$('camera'),c=document.createElement('canvas');const [x,y,w,h]=rect;c.width=Math.max(1,Math.round(maxWidth));c.height=Math.max(1,Math.round(maxWidth*h/w));c.getContext('2d').drawImage(v,x,y,w,h,0,0,c.width,c.height);return c;}
function personRect(points){const v=$('camera'),visible=points.filter(p=>p.visibility>.65);const xs=visible.map(p=>p.x),ys=visible.map(p=>p.y);const x=Math.max(0,Math.min(...xs)-.12),y=Math.max(0,Math.min(...ys)-.1);return [x*v.videoWidth,y*v.videoHeight,Math.max(.1,Math.min(1,Math.max(...xs)+.12)-x)*v.videoWidth,Math.max(.1,Math.min(1,Math.max(...ys)+.1)-y)*v.videoHeight];}
function classify(points,t){if(!workerReady||workerBusy||t-lastClassify<2.5)return;lastClassify=t;workerBusy=true;const c=crop(personRect(points),224),pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;worker.postMessage({type:'classify',pixels:pixels.buffer,width:c.width,height:c.height,labels:Object.values(PROMPTS),t,run},[pixels.buffer]);}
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
 const result=model.detectForVideo(v,now),points=result.landmarks.length===1?result.landmarks[0]:null;latestPoints=points;draw(points);const t=clock();const f=bodyFeatures(points,v.videoWidth,v.videoHeight,engine.side);engine.update(f,t,votes.current(t));
 $('trackingStatus').textContent=result.landmarks.length>1?'Multiple people · counting paused':f?'Body visible · tracking':'Keep your whole body in frame';
 $('angleValue').textContent=f?`${Math.round(engine.exercise==='squat'?f.knee:f.elbow)}°`:'— °';
 if(points&&f){classify(points,t);scanWeight(points,t);}
 const reps=engine.reps;$('repCount').textContent=reps.length;$('detectedExercise').textContent=engine.exercise?name(engine.exercise):'Identifying movement…';$('phaseLabel').textContent=engine.exercise?'Full reps detected':'Two full reps establish a set';$('tempo').textContent=reps.length?`${(reps.reduce((s,r)=>s+r.duration,0)/reps.length).toFixed(1)}s`:'—';
 if(engine.exercise){$('cameraState').textContent='RECORDING · SET DETECTED';if(engine.shouldFinish(t)&&source==='camera')finishSet('Set finished after 10 seconds without lifting.');}
 }catch(e){finishSet(`Tracking stopped: ${e.message}`);return;}}
 if(active)raf=requestAnimationFrame(loop);
}
async function finishSet(reason='Finished manually.'){
 if(!active||finishing)return;finishing=true;active=false;const duration=clock(),setEngine=engine,weight=evidence.suggestion();run++;$('stopSet').disabled=true;clearInterval(timer);cancelAnimationFrame(raf);let blob=source==='upload'?uploadedBlob:null;
 if(recorder?.state==='recording')await new Promise(resolve=>{recorder.addEventListener('stop',resolve,{once:true});recorder.stop();});
 if(source==='camera'&&!recordingError&&chunks.length)blob=new Blob(chunks,{type:recorder.mimeType});
 releaseCamera();controls(false);$('stopSet').disabled=false;
 currentSession={id:crypto.randomUUID(),date:new Date().toISOString(),exercise:setEngine.exercise||'unknown',weight:weight?.value??null,unit:weight?.unit||'kg',weightSource:weight?'visible-label':'unknown',weightBasis:'unconfirmed',weightEvidence:weight,reviewedCount:null,duration,reps:setEngine.reps,blob,source,reason,recognition:'CLIP image votes + pose cycle validation'};
 try{await dbAction('readwrite',s=>s.put(currentSession));}catch{alert('Device storage is unavailable or full. Download your recording and breakdown to keep them.');}
 chunks=[];finishing=false;showResult(currentSession);updateCount();status(reason);
}
async function cancel(){if(loading&&!active){run++;releaseCamera();$('cameraEmpty').hidden=false;$('cameraState').textContent='CAMERA OFF';status('Camera closed. Waiting for AI preparation to finish before retrying.');return;}if(!active)return;active=false;run++;if(recorder?.state==='recording')await new Promise(resolve=>{recorder.addEventListener('stop',resolve,{once:true});recorder.stop();});releaseCamera();chunks=[];controls(false);$('cameraEmpty').hidden=false;$('cameraState').textContent='CAMERA OFF';status('Recording cancelled. No workout saved.');}
$('enableCamera').onclick=cameraOn;$('cameraSelect').onchange=()=>{};$('stopSet').onclick=()=>finishSet();$('disconnect').onclick=cancel;
$('uploadTrigger').onclick=()=>$('uploadVideo').click();$('uploadVideo').onchange=async e=>{const file=e.target.files[0];if(!file||loading||active)return;loading=true;controls(true);try{
 if(file.size>100*1024*1024)throw Error('Use a clip smaller than 100 MB.');await loadModels();releaseCamera();source='upload';uploadedBlob=file;if(uploadUrl)URL.revokeObjectURL(uploadUrl);uploadUrl=URL.createObjectURL(file);const v=$('camera');v.src=uploadUrl;
 await new Promise((resolve,reject)=>{v.onloadeddata=resolve;v.onerror=()=>reject(Error('Video format not supported. Try MP4 or WebM.'));v.load();});v.onloadeddata=null;v.onerror=null;if(!Number.isFinite(v.duration)||v.duration>180)throw Error('Use a single-set clip up to three minutes long.');await begin();
 }catch(err){active=false;releaseCamera();controls(false);$('cameraEmpty').hidden=false;status(err.message);}finally{loading=false;e.target.value='';}};
$('camera').onended=()=>{if(active)finishSet('Uploaded clip analysed.');};
function stat(label,value){const row=document.createElement('div');row.className='result-stat';const a=document.createElement('span'),b=document.createElement('b');a.textContent=label;b.textContent=value;row.append(a,b);return row;}
function showResult(session){currentSession=session;view('result');$('resultSubtitle').textContent=`${name(session.exercise)} · ${new Date(session.date).toLocaleString()} · ${session.source==='upload'?'Uploaded video':'Camera session'}`;if(replayUrl)URL.revokeObjectURL(replayUrl);$('replay').hidden=!session.blob;$('noRecording').hidden=!!session.blob;$('downloadVideo').disabled=!session.blob;if(session.blob){replayUrl=URL.createObjectURL(session.blob);$('replay').src=replayUrl;}else{$('replay').removeAttribute('src');$('replay').load();}const avg=session.reps.length?session.reps.reduce((s,r)=>s+r.duration,0)/session.reps.length:0;$('resultMetrics').replaceChildren(stat('AI-counted reps',session.reps.length),stat(session.weightSource==='user-confirmed'?'Reviewed weight':'Suggested label weight',session.weight===null?'Unknown':`${session.weight} ${session.unit}`),stat('Set duration',time(session.duration)),stat('Average rep',avg?`${avg.toFixed(1)}s`:'—'));$('correctedReps').value=session.reviewedCount??session.reps.length;
$('reviewExercise').value=session.exercise||'unknown';$('reviewWeight').value=session.weight??'';$('reviewUnit').value=session.unit||'kg';$('reviewBasis').value=session.weightBasis||'unconfirmed';
$('weightEvidenceNote').textContent=session.weightEvidence?`Label observed ${session.weightEvidence.observations} times. This is not a verified total load. Colour in crop: ${session.weightEvidence.color||'unclear'}; colour is not mapped to kilograms.`:'No reliable label reading. Weight is optional; edit it if you know it.';
$('weightEvidenceImage').hidden=!session.weightEvidence?.image;if(session.weightEvidence?.image)$('weightEvidenceImage').src=session.weightEvidence.image;$('repTimeline').replaceChildren(...session.reps.map((r,i)=>{const b=document.createElement('button');b.textContent=`Rep ${i+1}`;const small=document.createElement('small');small.textContent=`${time(r.start)} · ${r.duration.toFixed(1)}s`;b.append(small);b.disabled=!session.blob;b.onclick=()=>{$('replay').currentTime=r.start;$('replay').play().catch(()=>{});};return b;}));if(!session.reps.length)$('repTimeline').textContent='No complete reps detected. Review the video and enter a corrected count.';}
$('saveCorrection').onclick=async()=>{const count=Number($('correctedReps').value),raw=$('reviewWeight').value,weight=raw===''?null:Number(raw);if(!Number.isInteger(count)||count<0||count>999||weight!==null&&(!Number.isFinite(weight)||weight<0||weight>1000)){alert('Check the rep count and weight.');return;}
currentSession.reviewedCount=count;currentSession.exercise=$('reviewExercise').value;currentSession.weight=weight;currentSession.unit=$('reviewUnit').value;currentSession.weightBasis=$('reviewBasis').value;currentSession.weightSource=weight===null?'unknown':'user-confirmed';
try{await dbAction('readwrite',s=>s.put(currentSession));showResult(currentSession);$('saveCorrection').textContent='Review saved ✓';setTimeout(()=>$('saveCorrection').textContent='Save review',2000);}catch{alert('Could not save. Export the breakdown to keep your review.');}};
function download(blob,filename){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}
$('downloadVideo').onclick=()=>{if(currentSession.blob)download(currentSession.blob,`buff-scan-${currentSession.id}.${currentSession.blob.type.includes('mp4')?'mp4':'webm'}`);};$('downloadData').onclick=()=>{const {blob,...data}=currentSession;download(new Blob([JSON.stringify({...data,note:'Experimental recognition. Suggested weight is a visible label, not a verified total. Original evidence retained separately.'},null,2)],{type:'application/json'}),'buff-scan-breakdown.json');};$('anotherSet').onclick=()=>{$('replay').pause();view('studio');$('cameraEmpty').hidden=false;cameraOn();};
async function updateCount(){try{$('historyCount').textContent=(await dbAction('readonly',s=>s.getAll())).length;}catch{}}
async function renderHistory(){try{const sessions=(await dbAction('readonly',s=>s.getAll())).sort((a,b)=>b.date.localeCompare(a.date));$('sessionList').replaceChildren();if(!sessions.length){const empty=document.createElement('div');empty.className='empty';empty.textContent='Your first set starts here. Head to Workout studio to record it.';$('sessionList').append(empty);}for(const s of sessions){const row=document.createElement('div');row.className='session';const info=document.createElement('div'),h=document.createElement('h3'),p=document.createElement('p');h.textContent=`${name(s.exercise)} · ${s.reviewedCount??s.reps.length} reps`;p.textContent=`${s.weight===null?'Weight unknown':s.weight+' '+s.unit} · ${time(s.duration)} · ${new Date(s.date).toLocaleString()}${s.reviewedCount!==null?' · Reviewed':''}`;info.append(h,p);const open=document.createElement('button');open.className='outline';open.textContent='View set ↗';open.onclick=()=>showResult(s);const del=document.createElement('button');del.className='delete';del.textContent='Delete';del.onclick=async()=>{if(confirm('Delete this set and its saved video from this device?')){try{await dbAction('readwrite',store=>store.delete(s.id));renderHistory();updateCount();}catch{alert('Could not delete this set.');}}};row.append(info,open,del);$('sessionList').append(row);}}catch{$('sessionList').textContent='Browser storage is unavailable. Enable site storage to keep your sessions.';}}
$('qrOpen').onclick=async()=>{const url=new URL(location.href);url.search='';$('stationLink').value=url.href;$('qrDialog').showModal();try{if(!window.qrcode)await script('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js');const qr=qrcode(0,'M');qr.addData(url.href);qr.make();$('qrCode').innerHTML=qr.createSvgTag({cellSize:4,margin:12,scalable:true});}catch(e){$('qrCode').textContent=e.message;}};
$('qrClose').onclick=()=>$('qrDialog').close();$('copyLink').onclick=async()=>{try{await navigator.clipboard.writeText($('stationLink').value);$('copyLink').textContent='Copied ✓';}catch{$('stationLink').select();}};
updateCount();window.addEventListener('beforeunload',e=>{if(active||finishing){e.preventDefault();e.returnValue='';}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&active)finishSet('Stopped because the app moved to the background.');});
window.addEventListener('pagehide',()=>{if(stream)stream.getTracks().forEach(t=>t.stop());});
