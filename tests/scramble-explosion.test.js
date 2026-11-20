const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
test('pixel explosion draws game-style bands and cleans up on completion or cancellation',async()=>{
 const frames=new Map(),timers=new Map(),children=new Set(),colors=new Set();let serial=0,painted=0;
 const ctx={clearRect(){},fillRect(){painted++;colors.add(this.fillStyle);},beginPath(){},arc(){},ellipse(){},stroke(){},fill(){}};
 const sandbox={document:{createElement:()=>({setAttribute(){},getContext:()=>ctx,remove(){children.delete(this);}})},performance:{now:()=>0},
  requestAnimationFrame:fn=>{const id=++serial;frames.set(id,fn);return id;},cancelAnimationFrame:id=>frames.delete(id),
  setTimeout:fn=>{const id=++serial;timers.set(id,fn);return id;},clearTimeout:id=>timers.delete(id)};
 vm.runInNewContext(fs.readFileSync(require.resolve('../js/scramble-explosion.js'),'utf8'),sandbox);
 const board={append:node=>children.add(node)},effect=sandbox.ScrambleExplosion.start(board);
 const draw=time=>{const [id,fn]=frames.entries().next().value;frames.delete(id);fn(time);};
 draw(600);assert.ok(painted>0);assert.ok([...colors].some(c=>c.startsWith('rgba(255,170,40,')));
 draw(1800);await effect.finished;assert.equal(children.size,0);assert.equal(frames.size,0);assert.equal(timers.size,0);
 const cancelled=sandbox.ScrambleExplosion.start(board);cancelled.cancel();cancelled.cancel();await cancelled.finished;assert.equal(children.size,0);assert.equal(frames.size,0);
 const hidden=sandbox.ScrambleExplosion.start(board);[...timers.values()][0]();await hidden.finished;assert.equal(children.size,0);assert.equal(frames.size,0);
});
