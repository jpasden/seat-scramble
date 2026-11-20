const {test}=require('node:test'),assert=require('node:assert/strict');
const Anim=require('../js/scramble-animations');
test('fourteen distinct scramble modes and backward-compatible default',()=>{
 assert.equal(Anim.modes.length,14);assert.equal(new Set(Anim.modes.map(([id])=>id)).size,14);
 assert.equal(Anim.normalize(undefined),'random');assert.equal(Anim.normalize('unknown'),'random');assert.equal(Anim.normalize('random'),'random');
});
test('Random excludes the previously played mode, including a manually selected animation',()=>{
 let previous='down-up';const seen=new Set();
 for(let i=0;i<100;i++){
  const next=Anim.choose('random',previous,()=>i%10/10);
  assert.notEqual(next,previous);assert.ok(Anim.modes.some(([id])=>id===next));seen.add(next);previous=next;
 }
 assert.ok(seen.size>2);
 for(const [id] of Anim.modes)assert.equal(Anim.choose(id,id),id);
});
test('all animations land exactly on destination and keep intermediate paths within the board',()=>{
 const from={x:300,y:200},to={x:900,y:650},paths=new Set();
 for(const [mode] of Anim.modes)for(const index of [0,5,35]){
  const plan=Anim.plan(mode,from,to,index,36,()=>.4),last=plan.points.at(-1);
  assert.equal(plan.points[0].x,from.x);assert.equal(plan.points[0].y,from.y);assert.equal(last.x,to.x);assert.equal(last.y,to.y);
  assert.ok(plan.duration>=1100&&plan.duration<=(mode==='paper-airplanes'?4200:3000));
  let offset=0;
  for(const p of plan.points){assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y));if(p.offset!==undefined){assert.ok(p.offset>=offset&&p.offset<=1);offset=p.offset;}}
  for(const p of plan.points.slice(1,-1)){assert.ok(p.x>=72&&p.x<=1128);assert.ok(p.y>=35&&p.y<=765);}
  const frames=Anim.keyframes(plan.points,to,{width:1200,height:800});
  assert.equal(Math.abs((last.rotate||0)%360),0);
  assert.equal(frames.at(-1).transform,`translate(calc(-50% + 0px), calc(-50% + 0px)) rotate(${last.rotate||0}deg) scale(1)`);
  if(index===0)paths.add(JSON.stringify(plan.points));
 }
 assert.equal(paths.size,14);
});
test('stack and deal staggers release while keeping every endpoint intact',()=>{
 const first=Anim.plan('stack-deal',{x:100,y:100},{x:800,y:600},0,36);
 const last=Anim.plan('stack-deal',{x:100,y:100},{x:800,y:600},35,36);
 assert.ok(first.points[2].offset<last.points[2].offset);
 assert.equal(first.points.at(-1).offset,1);assert.equal(last.points.at(-1).offset,1);
});

test('rainfall fades to the top and then descends gently toward its own seat without a bottom bounce',()=>{
 for(const to of [{x:300,y:27},{x:300,y:102},{x:900,y:650}]){
  const plan=Anim.plan('rainfall',{x:100,y:600},to,0,24,()=>.4);
  const fall=plan.points.slice(2);
  assert.equal(fall[0].opacity,0);assert.ok(plan.duration>=2400);
  for(let i=1;i<fall.length;i++){assert.ok(fall[i].y>=fall[i-1].y);assert.ok(fall[i].y<=to.y);}
 }
});
test('ping pong varies rally timing, orientation and number of bounces',()=>{
 const a=Anim.plan('ping-pong',{x:300,y:200},{x:900,y:650},0,24,()=>.1);
 const b=Anim.plan('ping-pong',{x:300,y:200},{x:900,y:650},0,24,()=>.9);
 assert.notEqual(a.duration,b.duration);assert.notEqual(a.points.length,b.points.length);
 assert.notEqual(a.points[1].x,b.points[1].x);assert.equal(a.easing,'linear');
});
test('zigzag releases cards at different waypoints and changes stacking during the trip',()=>{
 const first=Anim.plan('zig-zag',{x:300,y:200},{x:900,y:650},0,24,()=>.4);
 const last=Anim.plan('zig-zag',{x:300,y:200},{x:900,y:650},23,24,()=>.4);
 assert.ok(first.points.at(-3).offset<last.points.at(-3).offset);
 assert.ok(new Set(last.points.map(p=>p.zIndex)).size>3);
 assert.equal(first.points.at(-3).easing,'cubic-bezier(.1,.8,.2,1)');
});
test('orbit is upright and steady; whirlwind tightens downward and tumbles',()=>{
 const orbit=Anim.plan('orbit',{x:300,y:200},{x:900,y:650},0,24);
 const whirl=Anim.plan('whirlwind',{x:300,y:200},{x:900,y:650},0,24);
 assert.ok(orbit.points.slice(1,-1).every(p=>p.rotate===0&&p.scale===1));
 assert.ok(whirl.points.at(-2).rotate>=1080);assert.ok(whirl.points.at(-2).scale<.6);
 assert.ok(whirl.points.at(-2).y>whirl.points[1].y);
});
test('explosion launches cards outward in a short, sharp burst',()=>{
 const plan=Anim.plan('explosion',{x:300,y:200},{x:900,y:650},0,24,()=>.9);
 assert.equal(plan.points[1].scale,.3);
 assert.ok((plan.points[2].offset-plan.points[1].offset)*plan.duration<220);
 assert.ok(Math.abs(plan.points[2].rotate)>80);
});

test('Teleport replaces Wave and migrates the saved selection',()=>{
 assert.ok(Anim.modes.some(([id,label])=>id==='teleport'&&label==='Teleport'));
 assert.ok(!Anim.modes.some(([id])=>id==='wave'));assert.equal(Anim.normalize('wave'),'teleport');
});
test('teleport cards wink out in sequence, travel invisibly, then appear in sequence',()=>{
 for(const count of [1,6,36,100]){
  const cues=Array.from({length:count},(_,i)=>Anim.teleportTiming(i,count));
  assert.ok(Math.max(...cues.map(c=>c.hidden))<Math.min(...cues.map(c=>c.arrive)));
  for(let i=0;i<count;i++){
   if(i){assert.ok(cues[i].hidden>cues[i-1].hidden);assert.ok(cues[i].visible>cues[i-1].visible);}
   const from={x:100,y:200},to={x:900,y:600},p=Anim.plan('teleport',from,to,i,count);
   assert.equal(p.easing,'linear');
   for(let j=1;j<p.points.length;j++){
    const a=p.points[j-1],b=p.points[j];
    if(a.x!==b.x||a.y!==b.y){assert.equal(a.opacity,0);assert.equal(b.opacity,0);}
   }
   assert.equal(p.points.at(-1).opacity,1);assert.equal(p.points.at(-1).x,to.x);
  }
 }
});

test('orbit exits on the destination side and eases into seats without a final jump',()=>{
 for(const to of [{x:100,y:100},{x:1100,y:700},{x:600,y:400},{x:300,y:650}]){
  const plan=Anim.plan('orbit',{x:900,y:100},to,5,24);
  const departure=plan.points.find(p=>p.offset===.74);
  assert.ok(departure);
  assert.ok((departure.x-600)*(to.x-600)>=-1e-6);
  assert.ok((departure.y-400)*(to.y-400)>=-1e-6);
  const finish=plan.points.slice(-8).map(p=>Math.hypot(p.x-to.x,p.y-to.y));
  for(let i=1;i<finish.length;i++)assert.ok(finish[i]<=finish[i-1]+1e-6);
  assert.ok(finish.at(-2)<1);assert.equal(finish.at(-1),0);
 }
});

test('Spin Out replaces Dandelion and migrates existing choices',()=>{
 assert.equal(Anim.normalize('dandelion'),'spin-out');assert.ok(Anim.modes.some(([id])=>id==='spin-out'));
 assert.ok(!Anim.modes.some(([id])=>id==='dandelion'));assert.equal(Anim.modes.length,14);
});
test('spinning tops accelerate, become unreadable, and brake without reversing or unwinding',()=>{
 for(const random of [()=>.1,()=>.9]){
  const p=Anim.plan('spin-out',{x:300,y:200},{x:900,y:650},0,24,random);
  assert.equal(p.easing,'linear');const angles=p.points.map(p=>Math.abs(p.rotate||0));
  for(let i=1;i<angles.length;i++)assert.ok(angles[i]>=angles[i-1]);
  assert.ok(angles.at(-1)>=12*360);assert.equal(angles.at(-1)%360,0);
  const middle=p.points[Math.floor(p.points.length/2)];assert.equal(middle.filter,'blur(3.50px)');
  const end=p.points.at(-1);assert.equal(end.filter,'blur(0px)');assert.equal(end.x,900);assert.equal(end.y,650);
  assert.ok(angles.at(-1)-angles.at(-2)<angles[30]-angles[29]);
  assert.ok(p.points.some(point=>Math.abs((point.x-300)/600-(point.y-200)/450)>.1));
 }
 const a=Anim.plan('spin-out',{x:300,y:200},{x:900,y:650},0,24,()=>.1);
 const b=Anim.plan('spin-out',{x:300,y:200},{x:900,y:650},1,24,()=>.9);
 assert.notEqual(a.duration,b.duration);assert.notEqual(a.points[8].rotate,b.points[8].rotate);
});

 test('Serpent forms a circular ring, travels as a delayed chain, then bursts and lands',()=>{
  const plans=Array.from({length:36},(_,i)=>Anim.plan('serpent',{x:100,y:100},{x:900,y:650},i,36,()=>.4));
  for(const p of plans){
   const ring=p.points[1];assert.ok(Math.abs(Math.hypot(ring.x-600,ring.y-400)-220)<1e-8);
   const travel=p.points.filter(p=>p.offset>=.44&&p.offset<=.8);
   assert.ok(Math.max(...travel.map(p=>p.x))-Math.min(...travel.map(p=>p.x))>600);
   assert.ok(Math.max(...travel.map(p=>p.y))-Math.min(...travel.map(p=>p.y))>400);
   assert.equal(p.points.at(-3).offset,.855);assert.equal(p.points.at(-2).x,900);
   assert.equal(p.points.at(-1).rotate,0);
  }
  for(let i=1;i<plans.length;i++){
   const a=plans[i-1].points.find(p=>p.offset>=.6),b=plans[i].points.find(p=>p.offset>=.6);
   assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<55,'neighboring cards stay in a connected chain');
  }
  assert.equal(Anim.normalize('serpent'),'serpent');
 });

test('retired modes fall back to Random and are excluded from its choices',()=>{
 for(const id of ['soap-bubbles','wormholes','shuffle-deck']){
  assert.equal(Anim.normalize(id),'random');assert.ok(!Anim.modes.some(([mode])=>mode===id));
 }
});
test('fireflies mix across the room even when their final seat is unchanged',()=>{
 for(const seed of [.1,.4,.9]){
  const p=Anim.plan('fireflies',{x:150,y:100},{x:150,y:100},0,36,()=>seed);
  const travel=p.points.filter(p=>p.offset>.22&&p.offset<.72);
  assert.ok(Math.max(...travel.map(p=>p.x))-Math.min(...travel.map(p=>p.x))>750);
  assert.ok(Math.max(...travel.map(p=>p.y))-Math.min(...travel.map(p=>p.y))>450);
 }
});
test('constellation anchors vary with randomness instead of lying on a fixed ring',()=>{
 const anchors=[.1,.4,.9].map(seed=>Anim.plan('constellations',{x:100,y:100},{x:900,y:650},0,36,()=>seed).points.find(p=>p.offset===.35));
 assert.equal(new Set(anchors.map(p=>p.x+','+p.y)).size,3);
 const radii=anchors.map(p=>Math.hypot(p.x-600,p.y-400));assert.ok(Math.max(...radii)-Math.min(...radii)>200);
});

test('paper airplanes circle broadly before leveling and unfolding at their seat',()=>{
 const to={x:900,y:650},p=Anim.plan('paper-airplanes',{x:100,y:100},to,5,36,()=>.4);
 const flight=p.points.filter(p=>p.offset>.28&&p.offset<.63);
 assert.ok(Math.max(...flight.map(p=>p.x))-Math.min(...flight.map(p=>p.x))>700);
 assert.ok(Math.max(...flight.map(p=>p.y))-Math.min(...flight.map(p=>p.y))>450);
 for(const point of p.points.filter(p=>p.offset>=.78)){assert.equal(point.x,to.x);assert.equal(point.y,to.y);}
 const level=p.points.find(p=>p.offset===.85);assert.equal(Math.abs(level.rotate%360),0);
 assert.equal(p.points.find(p=>p.offset===.94).opacity,0);
});

test('plane reveal stays level while its crease crossfades away',()=>{
 const p=Anim.plan('paper-airplanes',{x:100,y:100},{x:900,y:650},5,36,()=>.4);
 const reveal=p.points.find(p=>p.offset===.94),last=p.points.at(-1);
 assert.equal(reveal.rotate,last.rotate);assert.equal(reveal.opacity,0);assert.equal(last.opacity,1);
});
