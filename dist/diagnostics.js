const output=document.getElementById('results');
const log=text=>output.textContent+=text+'\n';
const bytes=new Uint8Array([0,97,115,109,1,0,0,0]);
try {await WebAssembly.compile(bytes);log('PASS: WebAssembly compilation on page');}catch(e){log('FAIL: '+e.message);}
const url=URL.createObjectURL(new Blob(["WebAssembly.compile(new Uint8Array([0,97,115,109,1,0,0,0])).then(()=>postMessage('PASS: WebAssembly in worker')).catch(e=>postMessage('FAIL: '+e.message));"],{type:'text/javascript'}));
try {const worker=new Worker(url);worker.onmessage=e=>{log(e.data);worker.terminate();URL.revokeObjectURL(url);};worker.onerror=e=>{log('FAIL: worker '+e.message);worker.terminate();URL.revokeObjectURL(url);};}catch(e){log('FAIL: '+e.message);URL.revokeObjectURL(url);}
document.getElementById('check').onclick=async()=>{document.getElementById('check').disabled=true;try{
 log('Loading body model…');
 const {FilesetResolver,PoseLandmarker}=await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/vision_bundle.mjs');
 const files=await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm');
 const pose=await PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'},runningMode:'VIDEO'});
 pose.close();log('PASS: MediaPipe body model initialized');
 log('Loading exercise model…');
 await new Promise((resolve,reject)=>{const worker=new Worker('./classifier-worker.js',{type:'module'});const timeout=setTimeout(()=>{worker.terminate();reject(Error('Exercise model timed out'));},180000);const finish=e=>{clearTimeout(timeout);worker.terminate();e?reject(e):resolve();};worker.onerror=e=>finish(Error(e.message));worker.onmessage=({data})=>{if(data.type==='ready')finish();else if(data.type==='error')finish(Error(data.message));};worker.postMessage({type:'load'});});
 log('PASS: Exercise model initialized');
 }catch(e){log('FAIL: '+e.message);}finally{document.getElementById('check').disabled=false;}};
