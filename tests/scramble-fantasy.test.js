const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const Anim=require('../js/scramble-animations');
function setup(){
 const frames=new Map(),timers=new Map(),children=new Set();let serial=0,draws=0;const fills=[],lines=[];
 const ctx=new Proxy({},{get:(_,key)=>(...args)=>{draws++;if(key==='lineTo')lines.push(args);},set:(_,key,value)=>{if(key==='fillStyle')fills.push(value);return true;}});
 const sandbox={getComputedStyle:el=>({backgroundColor:el.color}),document:{createElement:()=>({setAttribute(){},getContext:()=>ctx,remove(){children.delete(this);}})},performance:{now:()=>0},requestAnimationFrame:fn=>{const id=++serial;frames.set(id,fn);return id;},cancelAnimationFrame:id=>frames.delete(id),setTimeout:fn=>{const id=++serial;timers.set(id,fn);return id;},clearTimeout:id=>timers.delete(id)};
 vm.runInNewContext(fs.readFileSync(require.resolve('../js/scramble-fantasy.js'),'utf8'),sandbox);
 return {api:sandbox.ScrambleFantasy,frames,timers,children,board:{append:el=>children.add(el)},draws:()=>draws,fills,lines};
}
test('three fantasy effects render for a full class and clean up on completion, cancellation, and timeout',async()=>{
 for(const mode of setup().api.modes){
  const env=setup(),motions=Array.from({length:36},(_,i)=>{
   const from={x:100+i%6*190,y:50+Math.floor(i/6)*130},target={x:1100-i%6*190,y:720-Math.floor(i/6)*130};
   return {from,target,plan:Anim.plan(mode,from,target,i,36,()=>.4)};
  });
  for(const finish of ['complete','cancel','timeout']){
   const effect=env.api.start(env.board,motions,mode);
   for(const time of [200,700,1400,2300]){const [id,fn]=env.frames.entries().next().value;env.frames.delete(id);fn(time);}
   assert.ok(env.draws()>100);
   if(finish==='cancel'){effect.cancel();effect.cancel();}
   else if(finish==='timeout')[...env.timers.values()][0]();
   else{const [id,fn]=env.frames.entries().next().value;env.frames.delete(id);fn(5000);}
   await effect.finished;assert.equal(env.children.size,0);assert.equal(env.frames.size,0);assert.equal(env.timers.size,0);
  }
 }
});
test('decorations sample exact path endpoints and interpolate hidden travel',()=>{
 const {api}=setup();
 for(const mode of api.modes){
  const from={x:100,y:100},to={x:900,y:650},p=Anim.plan(mode,from,to,5,36,()=>.4);
  assert.equal(api.sample(p.points,0).x,from.x);assert.equal(api.sample(p.points,1).x,to.x);
  assert.equal(api.sample(p.points,1).opacity,1);
  for(let t=0;t<=1;t+=.01){const s=api.sample(p.points,t);assert.ok(Number.isFinite(s.x)&&Number.isFinite(s.y));assert.ok(s.opacity>=0&&s.opacity<=1);}
  assert.ok(p.points.some(p=>p.opacity===0));
 }
});

test('paper folds change geometry while retaining the source card color',()=>{
 const env=setup(),from={x:100,y:100},target={x:900,y:650};
 const motion={el:{color:'rgb(240, 160, 180)'},from,target,plan:Anim.plan('paper-airplanes',from,target)};
 const effect=env.api.start(env.board,[motion],'paper-airplanes');
 const shapes=[];
 for(const time of [100,300,550,1400,3850]){
  env.lines.length=0;env.fills.length=0;
  const [id,fn]=env.frames.entries().next().value;env.frames.delete(id);fn(time);
  assert.ok(env.fills.includes(motion.el.color));shapes.push(JSON.stringify(env.lines));
 }
 assert.equal(new Set(shapes).size,5);effect.cancel();
});
