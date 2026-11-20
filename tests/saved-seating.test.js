const {test}=require('node:test');
const assert=require('node:assert/strict');
const Saved=require('../js/saved-seating.js');
const layout={id:'room',name:'Room',desks:[],seats:[{id:'a',x:100,y:100},{id:'b',x:400,y:600}]};
const roster={id:'class',name:'Class',students:[{id:'A',name:'Alex'},{id:'B',name:'Ben'},{id:'C',name:'Chris'}]};
const seating={assigned:true,positions:{A:'a'},limbo:['B'],autoLimbo:['C']};
test('named seating persists exact seats and both kinds of limbo through JSON',()=>{
  const item=Saved.capture('  Monday  ',roster,layout,seating,'save1');
  const persisted=Saved.validate(JSON.parse(JSON.stringify([item])))[0];
  assert.equal(persisted.name,'Monday');
  assert.deepEqual(Saved.restore(persisted,roster,layout),{...seating,savedId:'save1'});
  assert.ok(Saved.matches(persisted,roster,layout,seating));
});
test('later scrambles and limbo edits do not overwrite the saved snapshot',()=>{
  const current=structuredClone(seating),item=Saved.capture('Snapshot',roster,layout,current);
  current.positions.A='b';current.limbo=[];current.autoLimbo=['B','C'];
  assert.deepEqual(item.arrangement,seating);assert.equal(Saved.matches(item,roster,layout,current),false);
  const restored=Saved.restore(item,roster,layout);restored.positions.A='b';assert.equal(item.arrangement.positions.A,'a');
});
test('restoring checks roster and geometry while preserving deliberate teacher overrides',()=>{
  const item=Saved.capture('Snapshot',roster,layout,seating);
  assert.throws(()=>Saved.restore(item,{...roster,students:roster.students.slice(0,2)},layout),/roster has changed/);
  const changed=structuredClone(layout);changed.seats[0].x=200;
  assert.throws(()=>Saved.restore(item,roster,changed),/layout has changed/);
  const back=Saved.capture('Back',roster,layout,{...seating,positions:{A:'b'}});
  const restricted=structuredClone(roster);restricted.students[0].rules={front:true,apart:0,together:0};
  assert.equal(Saved.restore(back,restricted,layout).positions.A,'b');
});
test('legacy backups and malformed saved seating are handled',()=>{
  assert.deepEqual(Saved.validate(undefined),[]);
  const item=Saved.capture('Snapshot',roster,layout,seating);
  const missing=structuredClone(item);missing.arrangement.autoLimbo=[];
  assert.throws(()=>Saved.validate([missing]),/exactly once/);
  const duplicate=structuredClone(item);duplicate.arrangement.positions.B='a';duplicate.arrangement.limbo=[];
  assert.throws(()=>Saved.validate([duplicate]),/exactly once/);
  assert.throws(()=>Saved.validate([item,item]),/Invalid/);
  assert.throws(()=>Saved.capture(' ',roster,layout,seating),/Invalid/);
});
