import {distribution} from './coach.mjs?v=map1';
export function figure(back,parts){
 const path=(name,d)=>'<path fill="'+(parts.has(name)?'#d5fa48':'#424943')+'" d="'+d+'"/>';
 const half=path('', 'M0 5Q11 4 10 16L8 23L5 26L6 31L19 36L25 43L19 62L14 78L17 95L18 114L13 137L14 152L9 180L14 188L4 188L3 178L4 142L0 105Z')+
 path('Shoulders','M16 35Q29 34 29 52L19 48L14 41Z')+
 path('Arms','M20 49L29 53L31 68L38 91L33 93L23 71Z')+
 path('','M33 93L39 91L43 100L42 107L38 106L35 101Z')+
 (back?
 path('Back','M0 29L15 35L19 50L13 71L1 80L0 46Z')+
 path('Glutes','M1 83Q18 76 18 98Q14 107 1 101Z'):
 path('Chest','M1 39Q10 35 16 41L20 51Q12 59 1 54Z')+
 path('Core','M1 56L15 57L12 77L2 89Z'))+
 path('Legs',back?'M2 103L18 101Q20 116 13 135L5 133Z':'M3 96L16 86Q22 109 13 134L6 133Z')+
 path(back?'Calves':'','M5 141L13 139Q18 150 9 174L5 174Z');
 return '<g transform="translate('+(back?146:48)+' 0)" stroke="#1c211e" stroke-width="1.25" stroke-linejoin="round">'+half+'<g transform="scale(-1 1)">'+half+'</g></g>';
}
export function card(plan,index){
 const share=distribution(plan.groups),parts=new Set(share.map(x=>x[0]));
 return `<button class="planCard" data-act="choose" data-choice="${index}" aria-pressed="${index===0}">
 <span class="planName">${plan.title}</span>
 <span class="split"><svg viewBox="0 0 194 194" aria-hidden="true">${figure(false,parts)+figure(true,parts)}</svg>
 <span class="legend">${share.map(([name,n])=>`<span>${name}<b>${n}%</b></span>`).join('')}</span></span>
 <small>Share of planned sets</small></button>`;
}
