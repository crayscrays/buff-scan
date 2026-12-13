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
 let stream,recorder,raf=0,frameId,parts=[];
 const timeline=session.recordingAnnotated?[]:comboTimeline(session.sets??[]);
 let cursor=-1,lastProgress=-1;
 try{
  await new Promise((resolve,reject)=>{video.onloadeddata=resolve;video.onerror=()=>reject(Error('The recording could not be opened for export.'));video.load();});

  stream=canvas.captureStream(30);recorder=new MediaRecorder(stream,recordingOptions(x=>MediaRecorder.isTypeSupported(x),1250000));
  recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
  const paint=()=>{
   const t=video.currentTime,w=canvas.width,h=canvas.height;
   if(t>=session.duration){drawFinalCard(ctx,w,h,session,calories,names);return;}
   ctx.fillStyle='#101914';ctx.fillRect(0,0,w,h);
   if(video.readyState>=2){const scale=Math.min(w/video.videoWidth,h/video.videoHeight),dw=video.videoWidth*scale,dh=video.videoHeight*scale;ctx.drawImage(video,(w-dw)/2,(h-dh)/2,dw,dh);}
   while(cursor+1<timeline.length&&timeline[cursor+1].time<=t)cursor++;
   const event=timeline[cursor];
   if(event&&t<event.until){ctx.save();ctx.translate(60,54);drawCombo(ctx,event,t-event.time);ctx.restore();}
   const set=session.sets?.find(s=>t>=s.start&&t<=s.end);
   if(set?.weight!=null){
    ctx.textAlign='center';ctx.font='bold 23px system-ui';ctx.fillStyle='#101914dc';ctx.fillRect(235,h-110,250,52);
    ctx.fillStyle='#fff';ctx.fillText('SET '+(session.sets.indexOf(set)+1)+'  ·  '+set.weight+' '+set.unit+(set.weightBasis==='per-dumbbell'?' each':''),w/2,h-76,235);
   }
  };
  paint();recorder.start(1000);
  const ended=new Promise((resolve,reject)=>{video.onended=resolve;recorder.onerror=()=>reject(Error("Video encoding failed. Download the original or retry."));video.onerror=()=>reject(Error('Playback stopped during export.'));});
  let lastTime=-1;
  const frame=(_now,metadata)=>{
   if(video.ended)return;
   if(metadata||video.currentTime!==lastTime){
    lastTime=video.currentTime;paint();
    const percent=Math.min(99,Math.round(lastTime/Math.max(session.duration,1)*100));
    if(percent!==lastProgress){lastProgress=percent;onProgress(percent);}
   }
   if(video.requestVideoFrameCallback)frameId=video.requestVideoFrameCallback(frame);
   else raf=requestAnimationFrame(frame);
  };
  await video.play();frame();await ended;
  if(!session.recordingAnnotated){
   const card=()=>drawFinalCard(ctx,720,1280,session,calories,names);
   card();await new Promise(resolve=>setTimeout(resolve,3500));card();
   await new Promise(resolve=>setTimeout(resolve,80));
  }
  await new Promise(resolve=>{recorder.onstop=resolve;recorder.stop();});
  if(!parts.length)throw Error('The browser produced an empty video.');
  return new Blob(parts,{type:recorder.mimeType});
 }finally{if(frameId!=null)video.cancelVideoFrameCallback?.(frameId);cancelAnimationFrame(raf);video.pause();if(recorder?.state==='recording')recorder.stop();stream?.getTracks().forEach(track=>track.stop());URL.revokeObjectURL(url);}
}


export function drawCombo(ctx,event,age){
 const {combo,tone}=event;
 const color=tone==='miss'?'#ff7565':tone==='poor'?'#ffbf68':'#d5fa48';
 ctx.save();
 ctx.fillStyle='#090b09';ctx.fillRect(0,0,600,76);
 ctx.fillStyle=color;ctx.textAlign='left';ctx.font='900 30px system-ui';
 ctx.fillText('×'+combo,16,49);
 ctx.font='bold 17px system-ui';ctx.fillStyle='#fff';ctx.fillText('COMBO',94,45);
 for(let i=0;i<10;i++){
  ctx.fillStyle=i<(combo?(combo-1)%10+1:0)?color:'#41463e';
  ctx.fillRect(180+i*41,27,36,22);
 }
 if(age>=0&&age<.85){
  const ink={miss:'#ff796f',poor:'#ffa767',good:'#85d4ff',great:'#79ffd4',excellent:'#d5fa48',fantastic:'#ffdd59'};
  const size=age < .09 ? .7+age*5:1+Math.max(0,.24-age);
  ctx.globalAlpha=Math.min(1,(.85-age)/.23);
  ctx.translate(300,124);ctx.scale(size,size);
  ctx.font='italic 900 44px system-ui';ctx.textAlign='center';ctx.lineJoin='round';
  const label=tone.toUpperCase()+(tone==='miss'?'':'!');
  ctx.strokeStyle='#090b09';ctx.lineWidth=9;ctx.strokeText(label,0,12);
  ctx.fillStyle=ink[tone]||color;ctx.fillText(label,0,12);
 }
 ctx.restore();
}

// Compute once per export. Only show hits after their recorded end time.
export function comboTimeline(sets){
 const events=[];
 for(const set of sets){
  let combo=0;
  for(const a of set.attempts??[]){
   if(!a.hit)continue;
   const tone=a.hit.tone;
   combo=['poor','miss'].includes(tone)?0:combo+1;
   events.push({time:a.end,until:Math.min(a.end+7,(set.end??a.end)+1.5),combo,tone});
  }
 }
 return events;
}
