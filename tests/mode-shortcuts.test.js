const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function setup(){
  let handler,blocked=false,reduced=false,changes=0,focused=0;
  const animations=[],mode={value:'Seating',disabled:false,options:['Seating','Groups','Spinner','Order'].map(value=>({value,textContent:value}))};
  Object.defineProperty(mode,'selectedOptions',{get:()=>mode.options.filter(o=>o.value===mode.value)});
  const nodes={mode,assign:{textContent:'Assign Seats'},modeAnnouncement:{textContent:''},assignWrapper:{focus:()=>focused++,animate:(frames,options)=>{const animation={frames,options,cancelled:false,cancel(){this.cancelled=true;}};animations.push(animation);return animation;}}};
  mode.dispatchEvent=event=>{assert.equal(event.type,'change');changes++;nodes.assign.textContent={Seating:'Assign Seats',Groups:'Group!',Spinner:'Spin!',Order:'Order!'}[mode.value];};
  const context={busy:false,$:id=>nodes[id],Event:class{constructor(type){this.type=type;}},matchMedia:()=>({matches:reduced}),document:{addEventListener:(name,callback)=>{assert.equal(name,'keydown');handler=callback;},querySelector:()=>blocked}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../js/mode-shortcuts.js'),'utf8'),context);
  return {context,nodes,animations,setBlocked:value=>blocked=value,setReduced:value=>reduced=value,get changes(){return changes;},get focused(){return focused;},press(key,extra={}){const event={key,target:{closest:()=>null},preventDefault(){this.prevented=true;},...extra};handler(event);return event;}};
}
test('both arrows wrap and repeatedly update the button through the change handler',()=>{
  const app=setup();
  for(const [key,expected,label] of [['ArrowLeft','Order','Order!'],['ArrowRight','Seating','Assign Seats'],['ArrowRight','Groups','Group!'],['ArrowRight','Spinner','Spin!'],['ArrowRight','Order','Order!'],['ArrowRight','Seating','Assign Seats']]){
    assert.equal(app.press(key).prevented,true);assert.equal(app.nodes.mode.value,expected);assert.equal(app.nodes.assign.textContent,label);
  }
  assert.equal(app.changes,6);assert.ok(app.animations.slice(0,-1).every(a=>a.cancelled));
  assert.equal(app.animations[0].frames[0].translate,'-24px 0');
  assert.equal(app.animations[1].frames[0].translate,'24px 0');
});
test('editing, dialogs, dragging, busy state and modified keys keep normal behavior',()=>{
  const app=setup();
  for(const extra of [{ctrlKey:true},{metaKey:true},{altKey:true},{shiftKey:true},{isComposing:true},{defaultPrevented:true},{target:{isContentEditable:true}},{target:{closest:()=>({})}}])assert.equal(app.press('ArrowRight',extra).prevented,undefined);
  app.setBlocked(true);assert.equal(app.press('ArrowRight').prevented,undefined);app.setBlocked(false);
  app.context.busy=true;assert.equal(app.press('ArrowRight').prevented,undefined);app.context.busy=false;
  app.nodes.mode.disabled=true;assert.equal(app.press('ArrowRight').prevented,undefined);
  assert.equal(app.changes,0);
});
test('reduced motion still switches and announces modes without animation',()=>{
  const app=setup();app.setReduced(true);app.press('ArrowRight');
  assert.equal(app.nodes.mode.value,'Groups');assert.equal(app.nodes.modeAnnouncement.textContent,'Groups mode');assert.equal(app.animations.length,0);
});
test('disabled modes are skipped and replaced student focus stays in classroom',()=>{
  const app=setup();app.nodes.mode.options[1].disabled=true;
  app.press('ArrowRight',{repeat:true,target:{closest:selector=>selector==='.student'?{}:null}});
  assert.equal(app.nodes.mode.value,'Spinner');assert.equal(app.focused,1);
});
