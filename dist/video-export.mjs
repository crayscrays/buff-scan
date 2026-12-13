import {recordingOptions,formatCalories} from './presentation.mjs';
import {score,hitCounts} from './hits.mjs?v=combo3';

export function reviewValues(sets,weights,bodyKg){
 if(weights.length!==sets.length)throw Error('Review every detected set.');
 const parsed=weights.map(({value,unit},i)=>{
  const number=value===''?null:Number(value);
  if(number!==null&&(!Number.isFinite(number)||number<0||number>1000))throw Error('Check the load for set '+(i+1)+'.');
  return {weight:number,unit:unit==='lb'?'lb':'kg'};
 });
 const kg=bodyKg===''?null:Number(bodyKg);
 if(kg!==null&&(!Number.isFinite(kg)||kg<25||kg>350))throw Error('Check body weight (25–350 kg).');
 return {weights:parsed,bodyKg:kg};
}

export function drawFinalCard(ctx,w,h,session,calories,names){
 const sets=session.sets??(session.exercise&&session.exercise!=='unknown'?[session]:[]),counts=hitCounts(sets);
 ctx.save();ctx.scale(w/480,h/854);w=480;h=854;
 ctx.fillStyle='#101914';ctx.fillRect(0,0,w,h);
 ctx.textAlign='center';ctx.fillStyle='#d2f36a';ctx.font='bold 25px sans-serif';ctx.fillText('buff scan',w/2,105);
 ctx.fillStyle='#fff';ctx.font='bold 28px sans-serif';ctx.fillText('WORKOUT COMPLETE',w/2,158);
 ctx.font='16px sans-serif';ctx.fillText(sets.length+' sets · '+sets.reduce((n,s)=>n+(s.reviewedCount??s.reps.length),0)+' reps',w/2,190);
 const game=score(sets);ctx.fillStyle='#d5fa48';ctx.fillText(game.total+' PTS   /   BEST ×'+game.best,w/2,215);let y=244;for(let i=0;i<Math.min(sets.length,5);i++){
  const s=sets[i],label=(names[s.exercise]||s.exercise||'Exercise')+' · '+(s.weight==null?'weight unknown':s.weight+' '+s.unit+' '+(s.weightBasis==='per-dumbbell'?'each':s.weightBasis==='total-load'?'total':''));
  ctx.font='14px sans-serif';ctx.fillStyle='#eff3e9';ctx.fillText('SET '+(i+1)+'  '+label,w/2,y,w-28);y+=25;
 }
 if(sets.length>5){ctx.fillText('+'+(sets.length-5)+' more sets in report card',w/2,y);y+=25;}
 y=Math.max(400,y+22);for(const [label,count] of Object.entries(counts)){
  ctx.fillStyle=label==='FANTASTIC'||label==='EXCELLENT'?'#d2f36a':'#eff3e9';ctx.font='bold 16px sans-serif';ctx.textAlign='left';ctx.fillText(label,82,y);ctx.textAlign='right';ctx.fillText(String(count),w-82,y);y+=27;
 }
 ctx.textAlign='center';ctx.fillStyle='#d2f36a';ctx.font='bold 32px sans-serif';ctx.fillText(formatCalories(calories)||'Add body weight for kcal',w/2,680,w-24);
 ctx.font='bold 15px sans-serif';ctx.fillText('ESTIMATED CALORIES',w/2,710,w-24);
 ctx.fillStyle='#aebba6';ctx.font='12px sans-serif';ctx.fillText('Counted movement only · rest excluded',w/2,735,w-24);
 if(session.bodyKg)ctx.fillText('Body weight '+session.bodyKg+' kg · broad MET range',w/2,756,w-24);
 ctx.fillText('Arcade scores use limited camera checks',w/2,801,w-24);
 ctx.restore();
}

// Re-encode locally so post-session edits are actually present in the downloaded video.
export async function exportReviewedVideo(session,calories,names,onProgress=()=>{}){
 if(!session.blob)throw Error('No recording to export.');
 if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream)throw Error('This browser cannot export an updated video. Download the report card instead.');
 const video=document.createElement('video');video.playsInline=true;video.muted=true;video.preload='auto';const url=URL.createObjectURL(session.blob);video.src=url;
 const canvas=document.createElement('canvas');canvas.width=720;canvas.height=1280;const ctx=canvas.getContext('2d');
 let stream,recorder,raf=0,interval=0,parts=[];
 try{
  await new Promise((resolve,reject)=>{video.onloadedmetadata=resolve;video.onerror=()=>reject(Error('The recording could not be opened for export.'));video.load();});
  const duration=Number.isFinite(video.duration)?video.duration:session.duration;
  stream=canvas.captureStream(24);recorder=new MediaRecorder(stream,recordingOptions(x=>MediaRecorder.isTypeSupported(x),2200000));
  recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
  const paint=()=>{
   const t=video.currentTime,w=canvas.width,h=canvas.height;
   if(t>=session.duration){drawFinalCard(ctx,w,h,session,calories,names);return;}
   ctx.fillStyle='#101914';ctx.fillRect(0,0,w,h);
   if(video.readyState>=2){const scale=Math.min(w/video.videoWidth,h/video.videoHeight),dw=video.videoWidth*scale,dh=video.videoHeight*scale;ctx.drawImage(video,(w-dw)/2,(h-dh)/2,dw,dh);}
   const sets=session.sets??(session.exercise&&session.exercise!=='unknown'?[session]:[]);
   const set=sets.find(s=>t>=(s.start??0)&&t<=(s.end??session.duration));
   if(set){const index=sets.indexOf(set);ctx.fillStyle='#101914d9';ctx.fillRect(15,h-120,w-30,90);ctx.textAlign='center';ctx.fillStyle='#fff';ctx.font='bold 23px sans-serif';ctx.fillText('SET '+(index+1)+' · '+(names[set.exercise]||set.exercise),w/2,h-82,w-42);ctx.fillStyle='#d2f36a';ctx.fillText(set.weight==null?'Weight unknown':set.weight+' '+set.unit+' · '+(set.weightBasis||'unconfirmed'),w/2,h-43,w-42);}
  };
  paint();recorder.start(1000);
  const ended=new Promise((resolve,reject)=>{video.onended=resolve;video.onerror=()=>reject(Error('Playback stopped during export.'));});
  interval=setInterval(()=>{paint();onProgress(Math.min(99,Math.round(video.currentTime/Math.max(duration,1)*100)));},42);
  await video.play();await ended;clearInterval(interval);interval=0;
  if(!session.recordingAnnotated){drawFinalCard(ctx,720,1280,session,calories,names);await new Promise(resolve=>setTimeout(resolve,3500));}
  await new Promise(resolve=>{recorder.onstop=resolve;recorder.stop();});
  if(!parts.length)throw Error('The browser produced an empty video.');
  return new Blob(parts,{type:recorder.mimeType});
 }finally{clearInterval(interval);cancelAnimationFrame(raf);video.pause();if(recorder?.state==='recording')recorder.stop();stream?.getTracks().forEach(track=>track.stop());URL.revokeObjectURL(url);}
}

