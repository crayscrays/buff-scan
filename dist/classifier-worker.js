// Runs pretrained image inference away from the UI. No frames leave this device.
import {pipeline, env, RawImage} from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1';
env.allowLocalModels=false;
env.backends.onnx.wasm.numThreads=1;
let classifier;
self.onmessage=async({data})=>{try{
 if(data.type==='load'){
 classifier=await pipeline('zero-shot-image-classification','Xenova/clip-vit-base-patch32',{
 revision:'6b7c523703ae26e39be4b03774966f8571c7f523',device:'wasm',dtype:'q8',
 progress_callback:p=>{if(p.status==='progress')self.postMessage({type:'progress',progress:Math.round(p.progress||0)});}
 });self.postMessage({type:'ready'});
 }else if(data.type==='classify'){
 const input=new RawImage(new Uint8ClampedArray(data.pixels),data.width,data.height,4);
 const predictions=await classifier(input,data.labels);self.postMessage({type:'prediction',predictions,t:data.t,run:data.run});
 }
 }catch(e){self.postMessage({type:'error',message:e.message,run:data.run});}};
