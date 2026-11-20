const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const Anim=require('../js/scramble-animations');
test('teleport glow and beams render and release their canvas and timers',async()=>{
 const frames=new Map(),timers=new Map(),children=new Set();let serial=0,balls=0,beams=0;
 const ctx={clearRect(){},save(){},restore(){},createRadialGradient(){return {addColorStop(){}};},beginPath(){},arc(){balls++;},fill(){},fillRect(){beams++;}};
 const sandbox={ScrambleAnimations:Anim,document:{createElement:()=>({setAttribute(){},getContext:()=>ctx,remove(){children.delete(this);}})},performance:{now:()=>0},requestAnimationFrame:fn=>{const id=++serial;frames.set(id,fn);return id;},cancelAnimationFrame:id=>frames.delete(id),setTimeout:fn=>{const id=++serial;timers.set(id,fn);return id;},clearTimeout:id=>timers.delete(id)};
 vm.runInNewContext(fs.readFileSync(require.resolve('../js/scramble-teleport.js'),'utf8'),sandbox);
 const board={append:el=>children.add(el)},motions=[{from:{x:100,y:200},target:{x:800,y:600}}];
 const effect=sandbox.ScrambleTeleport.start(board,motions);
 function draw(time){const [id,fn]=frames.entries().next().value;frames.delete(id);fn(time);}
 draw(100);assert.ok(balls>0);draw(220);assert.ok(beams>0);draw(1000);draw(1800);await effect.finished;
 assert.equal(children.size,0);assert.equal(frames.size,0);assert.equal(timers.size,0);
 const cancelled=sandbox.ScrambleTeleport.start(board,motions);cancelled.cancel();cancelled.cancel();await cancelled.finished;assert.equal(children.size,0);assert.equal(frames.size,0);
 const hidden=sandbox.ScrambleTeleport.start(board,motions);[...timers.values()][0]();await hidden.finished;assert.equal(children.size,0);assert.equal(frames.size,0);
});
