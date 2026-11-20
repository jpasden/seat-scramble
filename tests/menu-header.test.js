const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function setup(scrollY=0){
  const classes=new Set(),bodyClasses=new Set(),listeners={},frames=[];
  const classList=set=>({contains:c=>set.has(c),add:c=>set.add(c),remove:c=>set.delete(c)});
  const headerListeners={},details=[{open:true},{open:true}];
  const header={classList:classList(classes),addEventListener:(name,fn)=>headerListeners[name]=fn,querySelectorAll:()=>details.filter(d=>d.open)},body={classList:classList(bodyClasses)};
  let changed;
  const window={scrollY,addEventListener:(name,fn)=>listeners[name]=fn};
  vm.runInNewContext(fs.readFileSync(require.resolve('../js/menu-header.js'),'utf8'),{
    window,document:{body,querySelector:()=>header},requestAnimationFrame:fn=>frames.push(fn),
    MutationObserver:class{constructor(fn){changed=fn;}observe(){}}
  });
  return {headerListeners,details,window,classes,bodyClasses,listeners,frames,changed,scroll(y){window.scrollY=y;listeners.scroll();while(frames.length)frames.shift()();}};
}
test('header shrinks on scroll, stays stable near threshold and expands at top',()=>{
  const h=setup();assert.equal(h.classes.has('menu-compact'),false);
  h.scroll(100);assert.ok(h.classes.has('menu-compact'));
  h.scroll(40);assert.ok(h.classes.has('menu-compact'));
  h.scroll(0);assert.equal(h.classes.has('menu-compact'),false);
});
test('restored scroll position and leaving maximized view synchronize header size',()=>{
  const h=setup(200);assert.ok(h.classes.has('menu-compact'));
  h.bodyClasses.add('classroom-expanded');h.scroll(0);assert.ok(h.classes.has('menu-compact'));
  h.bodyClasses.delete('classroom-expanded');h.changed();assert.equal(h.classes.has('menu-compact'),false);
  h.window.scrollY=200;h.listeners.pageshow();assert.ok(h.classes.has('menu-compact'));
});
test('rapid scroll events schedule just one frame',()=>{
  const h=setup();h.window.scrollY=100;
  for(let i=0;i<10;i++)h.listeners.scroll();
  assert.equal(h.frames.length,1);h.frames.shift()();assert.ok(h.classes.has('menu-compact'));
});

test('leaving the header closes Files & data and nested options without affecting touch',()=>{
 const h=setup();h.headerListeners.pointerleave({pointerType:'touch'});assert.ok(h.details.every(d=>d.open));
 h.headerListeners.pointerleave({pointerType:'mouse'});assert.ok(h.details.every(d=>!d.open));
});
