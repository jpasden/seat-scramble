const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const EmptySeats=require('../js/empty-seats');
function setup(){
  class Target{
    constructor(){this.listeners=new Map();this.style={};this.dataset={};this.classes=new Set();this.classList={add:c=>this.classes.add(c),remove:c=>this.classes.delete(c),contains:c=>this.classes.has(c)};}
    addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,new Set());this.listeners.get(type).add(fn);}
    removeEventListener(type,fn){this.listeners.get(type)?.delete(fn);}
    fire(type,extra={}){const e={pointerId:1,button:0,buttons:1,clientX:50,clientY:50,preventDefault(){this.prevented=true;},...extra};for(const fn of [...(this.listeners.get(type)||[])])fn(e);return e;}
    getBoundingClientRect(){return {left:10,top:10,width:100,height:40};}
    cloneNode(){return new Target();}
    removeAttribute(){} setAttribute(){}
    setPointerCapture(id){this.capture=id;} hasPointerCapture(id){return this.capture===id;}
    releasePointerCapture(id){this.capture=null;this.fire('lostpointercapture',{pointerId:id});}
    remove(){previews.delete(this);}
    closest(){return this;}
  }
  const previews=new Set(),window=new Target(),document=new Target(),supply=new Target(),status={textContent:''};
  document.body=new Target();document.body.append=el=>previews.add(el);
  let target=null,a={positions:{p:'s39'},limbo:[],autoLimbo:[],blockedSeats:[]};
  document.elementFromPoint=()=>target;
  const layout={seats:Array.from({length:40},(_,i)=>({id:'s'+i}))};
  const context={window,document,EmptySeats,busy:false,$:id=>id==='emptySupply'?supply:status,layout:()=>layout,roster:()=>({}),arrangement:()=>a,getComputedStyle:()=>({font:'16px sans-serif'}),render:()=>{},notify:()=>{}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../js/empty-seats-ui.js'),'utf8'),context);
  const begin=(card=supply)=>{const event={pointerId:1,isPrimary:true,button:0,clientX:10,clientY:10,preventDefault(){this.prevented=true;}};card.onpointerdown(event);assert.equal(event.prevented,true);window.fire('pointermove');};
  const aim=id=>{target=new Target();target.dataset.seat=id;};
  const card=id=>{const el=new Target();context.bindEmptyDrag(el,id);return el;};
  return {context,window,document,supply,previews,begin,aim,card,get a(){return a;},assertClean(){assert.equal(previews.size,0);assert.equal(supply.classes.has('dragging'),false);for(const callbacks of window.listeners.values())assert.equal(callbacks.size,0);}};
}
test('ten reservations can be repeatedly dragged and swapped without stuck previews',()=>{
  const h=setup();
  for(let i=0;i<10;i++){h.aim('s'+i);h.begin();h.window.fire('pointerup');h.assertClean();}
  assert.equal(h.a.blockedSeats.length,10);
  for(let round=0;round<3;round++)for(let i=0;i<10;i++){
    const source=h.a.blockedSeats[i],target='s'+((round%2?0:10)+i),card=h.card(source);
    h.aim(target);h.begin(card);h.window.fire('pointerup');h.assertClean();assert.equal(card.style.opacity,'');
  }
  const source=h.a.blockedSeats[0];h.aim('s39');h.begin(h.card(source));h.window.fire('pointerup');
  assert.equal(h.a.positions.p,source);assert.equal(h.a.blockedSeats.length,10);h.assertClean();
});
test('capture loss, outside release, cancellation, blur and redraw clean interrupted drags',()=>{
  for(const interrupt of [
    h=>h.supply.fire('lostpointercapture'),h=>h.window.fire('pointercancel'),
    h=>h.window.fire('blur'),h=>{h.document.hidden=true;h.document.fire('visibilitychange');},
    h=>h.window.fire('pointermove',{buttons:0}),h=>h.context.cancelEmptyDrag(),h=>h.window.fire('pointerup')
  ]){
    const h=setup();h.begin();assert.equal(h.previews.size,1);interrupt(h);h.assertClean();
    assert.equal(h.a.blockedSeats.length,0);
    h.document.hidden=false;h.aim('s0');h.begin();h.window.fire('pointerup');h.assertClean();assert.deepEqual(h.a.blockedSeats,['s0']);
  }
});
test('a new drag cancels an unfinished one and ignores unrelated pointers',()=>{
  const h=setup();h.aim('s0');h.begin();h.window.fire('pointerup',{pointerId:2});assert.equal(h.previews.size,1);
  h.begin();assert.equal(h.previews.size,1);h.window.fire('pointerup');h.assertClean();assert.deepEqual(h.a.blockedSeats,['s0']);
});
