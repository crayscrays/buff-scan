export function formGrade(attempts=[]){
 const assessed=attempts.filter(a=>a.form&&a.form.status!=='not-assessable');
 if(!attempts.length||assessed.length/attempts.length<.8)return {label:'Not assessed',tone:'unknown',note:'Not enough assessable reps'};
 const flagged=assessed.filter(a=>a.form.status==='review').length;
 const ratio=flagged/assessed.length;
 return {label:ratio===0?'Excellent':ratio<=.25?'Good':'Poor',tone:ratio===0?'excellent':ratio<=.25?'good':'poor',note:flagged+' of '+assessed.length+' assessed attempts flagged · limited camera checks'};
}
export function recordingOptions(supported,videoBitsPerSecond=1600000){
 const mime=['video/mp4;codecs=avc1.42E01E','video/mp4','video/webm;codecs=vp8','video/webm'].find(supported);
 return mime?{mimeType:mime,videoBitsPerSecond}:{videoBitsPerSecond};
}
export function recordingExtension(blob){
 const type=blob?.type??'';
 return type.includes('mp4')?'mp4':type.includes('webm')?'webm':type.includes('quicktime')?'mov':'video';
}
export function formatCalories(estimate){
 if(!estimate)return null;
 const format=estimate.high<10?n=>n.toFixed(1):n=>String(Math.round(n));
 return format(estimate.low)+'–'+format(estimate.high)+' kcal';
}
export function reportData(session){
 const sets=Array.isArray(session.sets)?session.sets:session.exercise!=='unknown'?[session]:[];
 const attempts=sets.flatMap(s=>s.attempts??s.reps??[]);
 return {sets:sets.length,reps:sets.reduce((n,s)=>n+(s.reviewedCount??s.reps.length),0),grade:formGrade(attempts),rows:sets.map((s,i)=>({number:i+1,exercise:s.exercise,reps:s.reviewedCount??s.reps.length,weight:s.weight==null?'Unknown':s.weight+' '+s.unit+(s.weightSource==='user-confirmed'?'':' suggested'),basis:s.weightBasis??'unconfirmed',grade:formGrade(s.attempts??s.reps).label}))};
}
export async function reportCanvas(session,names,calories){
 const data=reportData(session),canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1150+data.rows.length*115;
 const c=canvas.getContext('2d');c.fillStyle='#101914';c.fillRect(0,0,canvas.width,canvas.height);
 if(session.poster){try{const img=new Image();img.src=session.poster;await img.decode();const scale=Math.max(1080/img.width,560/img.height);c.save();c.beginPath();c.rect(0,0,1080,560);c.clip();c.drawImage(img,(1080-img.width*scale)/2,(560-img.height*scale)/2,img.width*scale,img.height*scale);c.restore();}catch{}}
 const gradient=c.createLinearGradient(0,0,0,600);gradient.addColorStop(0,'#10191455');gradient.addColorStop(1,'#101914');c.fillStyle=gradient;c.fillRect(0,0,1080,600);
 const text=(value,x,y,size=30,color='#eff3e9')=>{c.fillStyle=color;c.font='600 '+size+'px sans-serif';c.fillText(String(value),x,y,960);};
 text('buff scan',60,90,45,'#d2f36a');text(session.preview?'DEMO · ILLUSTRATIVE DATA':'WORKOUT REPORT',60,300,25,'#d2f36a');
 text('Every rep counts.',60,380,66);text(new Date(session.date).toLocaleString(),60,435,27,'#bac5b4');
 text(data.sets+' SETS',60,560,40);text(data.reps+' REPS',550,560,40);
 text(formatCalories(calories)||'Calories unavailable',60,650,43);
 text('Estimated counted-movement energy · rest excluded',60,700,24,'#a9b6a2');
 text('FORM · '+data.grade.label.toUpperCase(),60,790,38);
 text(data.grade.note,60,835,24,'#a9b6a2');
 let y=925;
 for(const row of data.rows){c.fillStyle='#243328';c.fillRect(60,y-40,960,100);text('SET '+row.number+'  '+(names[row.exercise]||row.exercise),85,y,28);text(row.reps+' reps · '+row.weight+' · '+row.basis,85,y+40,25,'#d2f36a');text(row.grade,760,y,25);y+=115;}
 text('Weight labels are not verified total loads.',60,y+45,23,'#a9b6a2');
 text('Form grade uses limited heuristics, not a technique certification.',60,y+85,23,'#a9b6a2');
 text(calories?'Body weight: '+calories.bodyKg+' kg · assumed 3–6.5 MET':'Add body weight after recording for a calorie estimate.',60,y+125,23,'#a9b6a2');
 return canvas;
}
