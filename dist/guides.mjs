// Photo paths from https://github.com/yuhonas/free-exercise-db
export const guides={
 'bench press':['Barbell_Bench_Press_-_Medium_Grip','Plant your feet and brace your upper back. Lower to mid-chest, then press up.'],
 'incline bench press':['Barbell_Incline_Bench_Press_-_Medium_Grip','Set a slight incline. Lower to the upper chest and press up over your shoulders.'],
 'dumbbell press':['Dumbbell_Bench_Press','Keep your feet planted. Lower the weights beside your chest, then press up.'],
 'chest fly':['Dumbbell_Flyes','Keep a soft bend in your elbows. Open wide within a comfortable range, then hug the weights back together.'],
 'push-up':['Pushups','Brace from head to heels. Lower your chest between your hands and press the floor away.'],
 squat:['Barbell_Squat','Brace with the bar across your upper back. Bend hips and knees together, then stand through your whole foot.'],
 'leg press':['Leg_Press','Keep your hips against the pad. Bend your knees toward your chest, then push back without snapping them straight.'],
 'leg extension':['Leg_Extensions','Align knees with the pivot. Straighten your legs, pause, then lower slowly.'],
 'leg curl':['Seated_Leg_Curl','Set the pad just above your heels. Pull your heels down and back, then return slowly.'],
 'calf raise':['calf','Stand tall with support. Rise onto the balls of your feet, pause, then lower slowly.'],
 lunge:['Dumbbell_Lunges','Step forward and lower your rear knee. Push through your front foot to return. Alternate sides.'],
 deadlift:['Barbell_Deadlift','Start with the bar over midfoot. Brace and push the floor away, keeping the bar close as you stand.'],
 'romanian deadlift':['Romanian_Deadlift','Soften your knees. Push hips back with the bar close, then drive hips forward to stand.'],
 'hip thrust':['Barbell_Hip_Thrust','Rest your upper back on the bench. Press through your feet to lift your hips, then lower slowly.'],
 'pull-up':['Pullups','Start in a controlled hang. Draw elbows down toward your ribs, then lower without swinging.'],
 'lat pulldown':['Wide-Grip_Lat_Pulldown','Secure your thighs. Bring the bar toward your upper chest and return slowly.'],
 'seated row':['Seated_Cable_Rows','Stay tall. Pull the handle toward your waist, then reach forward without rocking.'],
 'bent-over row':['Bent_Over_Barbell_Row','Hinge and brace. Pull the bar toward your lower ribs and lower it without swinging.'],
 'shoulder press':['Barbell_Shoulder_Press','Start at shoulder height. Press overhead with ribs down, then return slowly.'],
 'lateral raise':['Side_Lateral_Raise','Keep elbows slightly bent. Raise your arms out to shoulder height, then lower with control.'],
 'face pull':['Face_Pull','Pull the rope toward your face. Separate your hands beside your ears, then return slowly.'],
 'biceps curl':['Dumbbell_Bicep_Curl','Keep elbows near your sides. Curl palms up toward your shoulders and lower slowly.'],
 'hammer curl':['Hammer_Curls','Keep palms facing each other. Bend your elbows without swinging, then lower slowly.'],
 'triceps pushdown':['Triceps_Pushdown','Keep elbows tucked. Press the bar down until your arms straighten, then ease it back up.'],
 dips:['Dips_-_Triceps_Version','Support yourself on the bars. Bend elbows to a comfortable depth, then press back up.'],
 crunch:['Crunches','Bend your knees and plant your feet. Curl shoulders toward your ribs, then lower without pulling your neck.'],
 'hanging leg raise':['Hanging_Leg_Raise','Hang steadily. Raise your legs without swinging, then lower slowly.'],
 'goblet squat':['Goblet_Squat','Hold one dumbbell at your chest. Sit down between your heels, then stand tall.'],
 'dumbbell floor press':['Dumbbell_Floor_Press','Lie on your back. Lower until your upper arms lightly touch the floor, then press up.'],
 'dumbbell row':['Bent_Over_Two-Dumbbell_Row','Hinge at the hips. Pull both weights toward your ribs, then lower without rocking.'],
 'dumbbell deadlift':['Stiff-Legged_Dumbbell_Deadlift','Keep knees soft and weights close. Hinge until you feel a hamstring stretch, then stand.'],
 'dumbbell shoulder press':['Dumbbell_Shoulder_Press','Hold weights beside your shoulders. Press up without arching your back and lower slowly.'],
 'dumbbell reverse lunge':['Dumbbell_Rear_Lunge','Hold weights at your sides. Step back, lower your rear knee, then push through the front foot. Alternate sides.'],
 'dumbbell hip thrust':['thrust','Support your upper back on a stable bench. Hold a padded dumbbell across your hips. Lift until your torso is level, then lower.'],
 'bodyweight squat':['Bodyweight_Squat','Keep heels down. Bend hips and knees together, then push through your feet to stand.'],
 'wall push-up':['wall','Place hands on the wall at chest height. Keep your body straight as you lean in, then push away.'],
 'prone w raise':['prone','Lie face down with elbows bent in a W. Gently lift hands and elbows, squeeze shoulder blades, then lower.'],
 'glute bridge':['Butt_Lift_Bridge','Lie on your back with knees bent. Press through your feet, raise your hips and lower slowly.'],
 'dead bug':['Dead_Bug','Keep your lower back steady. Extend opposite arm and leg, return and switch sides.'],
 'reverse lunge':['reverse','Step back, lower your rear knee, then push through your front foot to stand. Alternate sides.'],
 'bird dog':['bird','Start on hands and knees. Reach opposite arm and leg long, keep hips level, then switch sides.']
};
const poses={
 calf:['M60 25V56L60 92H75','M60 15V46L60 84L75 92'],
 wall:['M94 6V94 M49 24L94 24 M49 24L36 56L20 92','M94 6V94 M77 24L70 43L94 24 M77 24L51 56L20 92'],
 bird:['M36 42V90 M36 42H82V90H110','M5 42H115 M36 42V90 M82 42V90H110'],
 reverse:['M60 25V54L53 92 M60 54L70 92','M60 37V64H30V92 M60 64L84 88L109 88'],
 thrust:['M12 52H38V92 M27 46L62 77L90 49V92 M53 66H70','M12 52H38V92 M27 46H90V92 M53 37H70'],
 prone:['M8 85H110 M15 76H92 M48 76L62 82L35 82','M8 85H110 M15 76H92 M48 76L62 60L35 54']
};
export function pictures(id){
 return [0,1].map(i=>{
  const path=poses[id]?.[i];
  const media=path?`<svg viewBox="0 0 120 100" aria-hidden="true"><path stroke="#d5fa48" stroke-width="5" stroke-linecap="round" fill="none" d="${path}"/><circle r="7" fill="white" cx="${({bird:28,prone:14,wall:i?77:49,thrust:23,reverse:60,calf:60})[id]}" cy="${({bird:30,prone:66,wall:13,thrust:35,reverse:i?26:14,calf:i?6:14})[id]}"/></svg>`:`<img referrerpolicy="no-referrer" src="https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/${id}/${i}.jpg" alt="Position ${i+1}">`;
  return '<figure>'+media+'<figcaption>'+(i?'02':'01')+'</figcaption></figure>';
 }).join('');
}
