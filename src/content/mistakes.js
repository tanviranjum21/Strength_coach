/**
 * The three most common mistakes in each exercise, each with its fix. Unlike the cue, these are for looking
 * up between sets, so they stay short.
 *
 * @type {Record<string, [mistake: string, fix: string][]>}
 */
export const MISTAKES = {
  // Squat
  bsq: [
    ['Knees fall inwards', 'Push them out, in line with your toes.'],
    ['Heels lift off the floor', 'Keep your weight over mid-foot. Go a little less deep if you need to.'],
    [
      'Hips shoot up before the bar',
      'Drive your chest up as you push. Use less weight if it keeps happening.',
    ],
  ],
  legp: [
    ['Hips curl off the seat', 'Stop lowering just before your lower back rounds.'],
    ['Knees snap straight at the top', 'Finish with a soft knee.'],
    ['Tiny half reps with too much weight', 'Take plates off until your knees bend to about 90 degrees.'],
  ],
  hack: [
    ['Heels lift at the bottom', 'Move your feet a little further up the platform.'],
    ['Lower back leaves the pad', 'Brace your stomach and stop where your back stays flat.'],
    ['Dropping fast into the bottom', 'Take two to three seconds on the way down.'],
  ],
  gsq: [
    ['Leaning forward', 'Keep the dumbbell against your chest and your elbows under it.'],
    ['Knees fall inwards', 'Use your elbows to nudge them out at the bottom.'],
    ['Stopping too high', 'Lower until your thighs are about level, if that is comfortable.'],
  ],
  sumo: [
    ['Knees fall inside the feet', 'Turn your toes out less and push your knees over them.'],
    ['Bending at the waist to lower the weight', 'Keep your chest tall and drop your hips straight down.'],
    ['Leaning back at the top', 'Finish by squeezing your glutes and standing straight.'],
  ],
  tsq: [
    ['Speeding up as you get tired', 'Count three seconds down on every rep, even the last.'],
    ['Heels lift off the floor', 'Sit back more and spread your weight across your whole foot.'],
    ['Skipping the pause', 'Hold still for a full second at the bottom.'],
  ],
  boxsq: [
    ['Dropping the last few inches', 'Lower with control until you only just touch the seat.'],
    ['Rocking forward to get up', 'Lean your chest slightly forward first, then push through your heels.'],
    ['Pushing up with your hands', 'Reach your arms forward. Use a higher chair if you need help.'],
  ],
  lext: [
    ['Swinging the weight up', 'Lift for one second and lower for three.'],
    ['Hips lift off the seat', 'Hold the handles and choose a lighter weight.'],
    ['Knees out of line with the machine', 'Set the back pad so your knees sit level with the pivot.'],
  ],

  // Horizontal push
  bench: [
    ['Elbows flared straight out', 'Tuck them to about 45 degrees from your sides.'],
    ['Bouncing the bar off your chest', 'Touch lightly, then press.'],
    ['Shoulders rolling forward', 'Squeeze your shoulder blades together and keep them there.'],
  ],
  cpress: [
    ['Seat too low or too high', 'Set it so the handles are level with the middle of your chest.'],
    ['Shoulders shrugging up', 'Pull them down and back before the first rep.'],
    ['Letting the weights crash down', 'Take two seconds on the way back and stop just before they touch.'],
  ],
  dbp: [
    ['Wrists bent back', 'Keep your knuckles pointing at the ceiling.'],
    ['Stopping short at the bottom', 'Lower until the dumbbells are level with your chest.'],
    ['Clashing the dumbbells at the top', 'Stop when they are above your shoulders, a few inches apart.'],
  ],
  idbp: [
    ['Bench set too steep', 'About 30 degrees works your chest. Steeper turns it into a shoulder press.'],
    ['Arching off the bench', 'Keep your ribs down and your feet flat.'],
    ['Dumbbells drifting towards your face', 'Keep them above your upper chest.'],
  ],
  pushup: [
    ['Hips sagging', 'Squeeze your glutes and stomach so you move as one plank.'],
    ['Elbows flared straight out', 'Point them back at about 45 degrees.'],
    ['Leading with your chin', 'Look at the floor just ahead of your hands. Your chest arrives first.'],
  ],
  ipush: [
    ['Bending at the hips', 'Walk your feet back until your body is one straight line.'],
    ['Hands too high', 'Place them so your chest, not your neck, meets the edge.'],
    ['Using something that can slide', 'Push it against a wall, or use a worktop.'],
  ],
  fpush: [
    ['Lower back sagging', 'Brace your stomach. Use a lower step if you cannot hold the line.'],
    ['Only bending your elbows a little', 'Lower until your nose nearly touches the floor.'],
    ['Shoulders creeping up to your ears', 'Push them down, away from your ears, all the way through.'],
  ],

  // Vertical push
  ohp: [
    ['Leaning back', 'Squeeze your glutes and keep your ribs down.'],
    ['Pushing the bar around your face', 'Move your head back a little, then through once the bar passes.'],
    ['Elbows behind the bar', 'Start with your elbows just in front of it.'],
  ],
  mohp: [
    ['Arching away from the pad', 'Keep your lower back on it and choose a lighter weight.'],
    ['Lowering too far', 'Stop when your hands are level with your ears.'],
    ['Shrugging as you press', 'Keep some space between your shoulders and your ears.'],
  ],
  dohp: [
    ['Dumbbells drifting forward', 'Press straight up so they finish over your shoulders.'],
    ['Arching your back', 'Pull your ribs down. Set the bench one notch back from upright.'],
    ['Half reps', 'Lower to ear height every time.'],
  ],
  hkp: [
    ['Leaning to one side', 'Squeeze the glute of your back leg and stay tall.'],
    ['Pressing out to the side', 'Finish with your upper arm beside your ear.'],
    ['Flaring your ribs', 'Breathe out as you press.'],
  ],
  ngp: [
    ['Bouncing your elbows off the floor', 'Touch down softly and pause for a moment.'],
    ['Elbows out wide', 'Keep them close to your sides with palms facing in.'],
    ['Wrists tipping back', 'Keep the dumbbells stacked over your forearms.'],
  ],
  pike: [
    ['Turning it into a normal press-up', 'Keep your hips high from start to finish.'],
    ['Head landing between your hands', 'Aim for the floor in front of them.'],
    ['Elbows flaring out', 'Point them back towards your feet.'],
  ],
  cgpu: [
    ['Hands too close together', 'Put them under your shoulders. A diamond shape strains your wrists.'],
    ['Elbows drifting out', 'Let them brush your ribs.'],
    ['Hips sagging', 'Squeeze your glutes, or do it with your hands raised.'],
  ],

  // Horizontal pull
  crow: [
    ['Rocking back and forth', 'Keep your torso still and let your arms and back do the work.'],
    ['Pulling with your hands only', 'Think of driving your elbows behind you.'],
    ['Rounding forward to reach', 'Let your arms go long, but keep your chest up.'],
  ],
  csrow: [
    ['Chest lifting off the pad', 'Use less weight and stay glued to it.'],
    ['Shrugging the weight up', 'Pull towards your hips, not your ears.'],
    ['Cutting the stretch short', 'Straighten your arms fully between reps.'],
  ],
  bbrow: [
    ['Standing up a little each rep', 'Hold your back at the same angle for the whole set.'],
    ['Rounding your back', 'Push your hips further back and bend your knees slightly.'],
    ['Jerking the bar up', 'If you need a swing to start it, it is too heavy.'],
  ],
  drow: [
    ['Twisting to lift the weight', 'Keep both shoulders level with the floor.'],
    ['Pulling to your chest', 'Pull to your hip, like starting a lawnmower slowly.'],
    ['Dropping the weight', 'Lower for two seconds until your arm is straight.'],
  ],
  irow: [
    ['Hips sagging', 'Squeeze your glutes and stay as straight as a plank.'],
    ['Reaching with your chin', 'Bring your chest to the bar.'],
    ['Using something unsteady', 'Test it with your full weight first.'],
  ],
  swim: [
    ['Lifting your chest high', 'Keep your forehead near the floor and move only your arms.'],
    ['Thumbs pointing down', 'Turn them to the ceiling.'],
    ['Rushing', 'Pause for a second at each letter.'],
  ],

  // Vertical pull
  latp: [
    ['Leaning far back', 'Lean back only a little, and keep that angle.'],
    ['Pulling behind your neck', 'Bring the bar to your upper chest.'],
    ['Letting the bar yank you up', 'Take two to three seconds on the way up.'],
  ],
  pullup: [
    ['Kicking or swinging', 'Cross your ankles and start each rep from still.'],
    ['Half reps', 'Start with straight arms and finish with your chin over the bar.'],
    ['Shrugged shoulders', 'Pull your shoulder blades down before you bend your arms.'],
  ],
  apull: [
    ['Too much help', 'Lower the assistance once you reach 12 clean reps.'],
    ['Pushing with your knees', 'Rest them on the pad and let your back pull.'],
    ['Not going all the way down', 'Straighten your arms at the bottom.'],
  ],
  slat: [
    ['Bending your elbows', 'Lock in a soft bend and keep it. This is not a pushdown.'],
    ['Rocking your body', 'Lean forward slightly, then stay still.'],
    ['Going too heavy', 'If your arms bend, use less weight.'],
  ],
  dpo: [
    ['Bending your elbows as you lower', 'Keep the same soft bend throughout.'],
    ['Arching your back', 'Keep your ribs down as the weight goes behind you.'],
    ['Lowering too far', 'Stop when you feel a stretch, before your shoulders pinch.'],
  ],
  d2row: [
    ['Rounding your back', 'Lift your chest and push your hips back.'],
    ['Standing up as you pull', 'Hold the hinge. Only your arms move.'],
    ['Shrugging', 'Pull your elbows towards your back pockets.'],
  ],
  bpullup: [
    ['Dropping on the way down', 'Lower for a full five seconds. That is where you get stronger.'],
    ['Kicking to get up', 'Use a chair to step to the top instead.'],
    ['Trusting a loose bar', 'Hang from it gently first and check the fixings.'],
  ],
  revsnow: [
    ['Arms resting on the floor', 'Keep them hovering all the way round.'],
    ['Holding your breath', 'Breathe out as your arms go overhead.'],
    ['Lifting your legs', 'Keep your feet on the floor, so your lower back can relax.'],
  ],

  // Hinge
  rdl: [
    ['Squatting instead of hinging', 'Soften your knees, then only move your hips back.'],
    ['Bar drifting away from your legs', 'Drag it down your thighs.'],
    ['Rounding to reach the floor', 'Stop when your hamstrings are tight, usually mid-shin.'],
  ],
  dl: [
    ['Rounding your lower back', 'Lift your chest and take the slack out of the bar before you pull.'],
    ['Hips rising first', 'Push the floor away so hips and shoulders rise together.'],
    ['Leaning back at the top', 'Stand tall and stop there.'],
  ],
  hthr: [
    ['Arching your back at the top', 'Tuck your chin and finish with your glutes, ribs down.'],
    ['Feet too far away', 'Your shins should be upright at the top.'],
    ['Not reaching full height', 'Lift until your hips are level with your knees.'],
  ],
  drdl: [
    ['Rounding your back', 'Keep your chest proud and stop sooner.'],
    ['Bending your knees too much', 'Keep a small, fixed bend and move your hips back.'],
    ['Dumbbells swinging forward', 'Slide them down the front of your legs.'],
  ],
  dbridge: [
    ['Pushing through your toes', 'Drive through your heels.'],
    ['Arching instead of lifting', 'Tilt your hips up and squeeze your glutes.'],
    ['Skipping the squeeze', 'Hold the top for one full second.'],
  ],
  gbr: [
    ['Pushing through your toes', 'Lift your toes slightly and push through your heels.'],
    ['Arching your lower back', 'Stop when your body is straight from knees to shoulders.'],
    ['Dropping back down', 'Lower for two seconds and only just touch the floor.'],
  ],
  slb: [
    ['Hips tilting to one side', 'Put your hands on your hip bones and keep them level.'],
    ['Swinging the free leg', 'Hold it still in line with your other thigh.'],
    ['Foot too far away', 'Bring your heel closer if you feel cramp behind your thigh.'],
  ],

  // Lunge
  bss: [
    ['Front foot too close to the bench', 'Hop it forward until your heel stays down at the bottom.'],
    ['Pushing off the back foot', 'Keep most of your weight on the front heel.'],
    ['Knee falling inwards', 'Point it over your middle toes.'],
  ],
  rlunge: [
    ['Stepping onto a tightrope', 'Keep your feet hip-width apart for balance.'],
    ['Step too short', 'Step far enough that your front heel stays down.'],
    ['Banging your knee on the floor', 'Lower slowly and stop just above it.'],
  ],
  stepup: [
    ['Pushing off the back foot', 'Lift your back toes so the front leg does the work.'],
    ['Only your toes on the step', 'Put your whole foot on it.'],
    ['Dropping down', 'Take two to three seconds to step back.'],
  ],
  sldl: [
    ['Hips opening to the side', 'Point both hip bones at the floor.'],
    ['Rounding to reach down', 'Go only as low as your back stays flat.'],
    ['Locking your standing knee', 'Keep it slightly bent.'],
  ],
  blunge: [
    ['Leaning far forward', 'Stay tall with a slight lean from the hips.'],
    ['Front knee wobbling', 'Slow down and keep it over your middle toes.'],
    ['Pushing off the back foot', 'Stand up through your front heel.'],
  ],
  bstep: [
    ['Pushing off the back foot', 'Barely touch the floor with your back toes.'],
    ['Leaning on your thigh', 'Keep your hands off your leg. Use a lower step instead.'],
    ['Knee falling inwards', 'Keep it in line with your toes.'],
  ],
  sidel: [
    ['Rolling backwards', 'Stack your hips and lean forward a touch.'],
    ['Toes turning up', 'Point them forward, or slightly down.'],
    ['Swinging your leg high', 'A small, slow lift works the muscle better.'],
  ],

  // Hamstring curl
  lcurl: [
    ['Hips lifting off the pad', 'Press them down and use less weight.'],
    ['Letting the weight drop', 'Take three seconds to straighten your legs.'],
    ['Pad in the wrong place', 'Set it just above your heels, not on your calves.'],
  ],
  slegc: [
    ['Sliding forward in the seat', 'Tighten the thigh pad so you cannot move.'],
    ['Stopping halfway', 'Pull until your heels are under the seat.'],
    ['Rushing the way back', 'Take three seconds to straighten your legs.'],
  ],
  dlcurl: [
    ['Starting too heavy', 'Begin with 2 to 4 kg, until gripping it feels safe.'],
    ['Hips lifting', 'Push them into the floor or bench.'],
    ['Curling past upright', 'Stop just before your shins are vertical, so the weight stays put.'],
  ],
  slcurl: [
    ['Hips dropping', 'Keep them high all the way out and back.'],
    ['Sliding out too far, too soon', 'Start with half the distance.'],
    ['Feet not sliding', 'Use a towel on a hard floor, or a plate on carpet.'],
  ],

  // Side delts
  latr: [
    ['Swinging the weights', 'Choose a lighter pair and lift for a slow count of two.'],
    ['Shrugging', 'Push the dumbbells out, away from you, rather than up.'],
    ['Lifting above your shoulders', 'Stop when your arms are level.'],
  ],
  clatr: [
    ['Leaning away to cheat', 'Stand tall and use less weight.'],
    ['Leading with your hand', 'Lead with your elbow.'],
    ['Letting the cable snap back', 'Lower for three seconds.'],
  ],
  plank2: [
    ['Hips swinging side to side', 'Move your feet wider and slow down.'],
    ['Hips in the air', 'Stay in one line from head to heels.'],
    ['Racing', 'Pause on each shoulder tap.'],
  ],

  // Rear delts
  fpull: [
    ['Pulling to your chest', 'Aim for your forehead, with your elbows high.'],
    ['Leaning back', 'Stand with one foot forward and use less weight.'],
    ['Hands ending in front of your elbows', 'Turn your knuckles back at the end.'],
  ],
  rfly: [
    ['Standing up as you lift', 'Keep your chest facing the floor.'],
    ['Turning it into a row', 'Keep your elbows softly bent and your arms wide.'],
    ['Going too heavy', 'These are small muscles. Light weights and clean reps win.'],
  ],
  wallsl: [
    ['Lifting your whole chest', 'Keep it on the floor and move only your arms.'],
    ['Shrugging', 'Slide your shoulder blades down towards your back pockets.'],
    ['Bending your elbows', 'Keep your arms long.'],
  ],

  // Biceps
  curl: [
    ['Swinging your back', 'Stand against a wall if you cannot stop it.'],
    ['Elbows drifting forward', 'Pin them to your sides.'],
    ['Dropping the weight', 'Lower for two seconds, right to the bottom.'],
  ],
  ham: [
    ['Turning your palms up', 'Keep your thumbs on top the whole way.'],
    ['Elbows swinging', 'Hold them still at your sides.'],
    ['Short reps', 'Straighten your arms fully between reps.'],
  ],
  bcurl: [
    ['Leaning back to finish', 'Squeeze your glutes. Drop the weight if you still lean.'],
    ['Wrists curling in', 'Keep them straight.'],
    ['Only doing the top half', 'Start every rep with straight arms.'],
  ],
  ccurl: [
    ['Standing too close', 'Step back until the cable is tight at the bottom.'],
    ['Elbows moving forward', 'Keep them beside your ribs.'],
    ['Letting the stack touch down', 'Stop just before it, so your arms keep working.'],
  ],
  tcurl: [
    ['Leg not pushing back', 'Press down with your foot to make it hard.'],
    ['Leaning back', 'Stand tall, near a wall for balance.'],
    ['Letting go on the way down', 'Resist for three seconds.'],
  ],

  // Triceps
  pdown: [
    ['Elbows moving forward and back', 'Glue them to your ribs.'],
    ['Leaning your weight on the bar', 'Stand tall. Your arms do the work.'],
    ['Not straightening fully', 'Finish each rep with your arms straight.'],
  ],
  otri: [
    ['Elbows flaring wide', 'Keep them pointing forward, near your ears.'],
    ['Arching your back', 'Put one foot forward and pull your ribs down.'],
    ['Cutting the stretch short', 'Let your hands go behind your head before you press.'],
  ],
  dtri: [
    ['Upper arms moving', 'Keep them still. Only your forearms swing.'],
    ['Elbows spreading', 'Keep them shoulder-width apart.'],
    ['Starting too heavy', 'The weight is near your face, so start light.'],
  ],
  dkick: [
    ['Upper arm dropping', 'Hold it level with your body.'],
    ['Swinging the weight', 'Pause for a second with your arm straight.'],
    ['Going too heavy', 'If your arm will not straighten, use a lighter dumbbell.'],
  ],
  kpu: [
    ['Bending at the hips', 'Stay straight from your knees to your head.'],
    ['Elbows flaring', 'Let them slide past your ribs.'],
    ['Kneeling on a hard floor', 'Fold a towel or mat under your knees.'],
  ],
  bdip: [
    ['Going too deep', 'Stop when your elbows reach 90 degrees.'],
    ['Hips drifting away from the bench', 'Let your back brush the edge.'],
    ['Shoulders rolling forward', 'Keep your chest up. Choose another exercise if your shoulders hurt.'],
  ],

  // Calves
  calf: [
    ['Bouncing', 'Pause for a second at the top and the bottom.'],
    ['Half the movement', 'Let your heels drop below the step.'],
    ['Bending your knees to help', 'Keep them almost straight.'],
  ],
  dcalf: [
    ['Standing on the flat floor', 'Use a step, so your heels can drop.'],
    ['Rolling onto your little toes', 'Push up through your big toe.'],
    ['Bouncing', 'Lower for two seconds and pause.'],
  ],
  bcalf: [
    ['Pulling yourself up with your hand', 'Use the wall only for balance.'],
    ['Half the movement', 'Go from a full stretch to as high as you can.'],
    ['Rushing', 'Two seconds down, one second pause.'],
  ],
  scalf: [
    ['Bouncing the weight', 'Pause at the bottom and at the top.'],
    ['Pad on your knees', 'Rest it on your thighs, just behind them.'],
    ['Too heavy for a full lift', 'Pick a weight that lets your heels rise all the way.'],
  ],

  // Core
  cabc: [
    ['Sitting back onto your heels', 'Keep your hips still and curl your spine.'],
    ['Pulling with your arms', 'Hold the rope by your head and leave it there.'],
    ['Going too heavy', 'You should feel your stomach, not your hips.'],
  ],
  plank: [
    ['Hips sagging', 'Squeeze your glutes. Stop the set when you cannot hold the line.'],
    ['Hips too high', 'Lower them until you are straight from head to heels.'],
    ['Holding your breath', 'Take slow breaths throughout.'],
  ],
  dbug: [
    ['Lower back lifting', 'Press it down. Reach less far if it lifts.'],
    ['Moving too fast', 'Take three seconds to reach out.'],
    ['Holding your breath', 'Breathe out as your arm and leg go away.'],
  ],
  splank: [
    ['Hips dropping', 'Push the floor away and lift them.'],
    ['Rolling forward', 'Stack your shoulders and hips.'],
    ['Elbow too far out', 'Put it right under your shoulder.'],
  ],
  bdog: [
    ['Back sagging', 'Brace as if you were about to be nudged.'],
    ['Lifting your leg too high', 'Stop when it is level with your back.'],
    ['Hips tilting', 'Imagine a cup of tea on your lower back.'],
  ],
  hkr: [
    ['Swinging', 'Pause at the bottom until you are still.'],
    ['Only lifting your thighs', 'Curl your hips up at the top.'],
    ['Dropping your legs', 'Lower them for two seconds.'],
  ],
};
