const {test}=require('node:test'),assert=require('node:assert/strict');
const Empty=require('../js/empty-seats'),Rules=require('../js/rules'),Activities=require('../js/activities'),Saved=require('../js/saved-seating');
const layout={id:'room',name:'Room',kind:'columns',desks:[],seats:Array.from({length:6},(_,i)=>({id:'s'+i,x:100+i%3*250,y:100+Math.floor(i/3)*400}))};
const students=Array.from({length:6},(_,i)=>({id:'p'+i,name:'Person '+i}));
const base={positions:{p0:'s0',p1:'s1'},limbo:[],autoLimbo:[],assigned:true};
test('multiple Empty reservations swap, release, and never become students',()=>{
  let a=Empty.place(base,layout,'s0');
  assert.deepEqual(a.positions,{p1:'s1'});assert.deepEqual(a.limbo,['p0']);assert.deepEqual(a.blockedSeats,['s0']);
  a=Empty.place(a,layout,'s2');a=Empty.place(a,layout,'s1','s0');
  assert.deepEqual(a.positions,{p1:'s0'});assert.deepEqual(a.blockedSeats,['s2','s1']);
  a=Empty.swapStudent(a,'p1','s2');assert.equal(a.positions.p1,'s2');assert.deepEqual(a.blockedSeats,['s0','s1']);
  a=Empty.release(a,'s1');assert.deepEqual(a.blockedSeats,['s0']);assert.deepEqual(base.positions,{p0:'s0',p1:'s1'});
});
test('Empty reservations and student exchanges keep group designations',()=>{
  const grouped={...base,grouping:{groups:[['p0'],['p1']],size:2}};
  let a=Empty.place(grouped,layout,'s2');
  assert.deepEqual(a.grouping,grouped.grouping);
  a=Empty.swapStudent(a,'p0','s2');
  assert.deepEqual(a.grouping,grouped.grouping);
  a=Empty.release(a,'s0');
  assert.deepEqual(a.grouping,grouped.grouping);
});
test('scrambles and groups never occupy reservations and overflow reflects reduced capacity',()=>{
  const l={...layout,blockedSeats:['s1','s4'],distribution:'front'};
  let previous={},overflow=[];
  for(let i=0;i<4;i++){
    const result=Rules.solveWithOverflow(students,l,previous,overflow);
    assert.equal(result.overflow.length,2);assert.equal(Object.keys(result.positions).length,4);
    assert.ok(Object.values(result.positions).every(id=>!l.blockedSeats.includes(id)));
    for(const [id,s] of Object.entries(result.positions))assert.notEqual(s,previous[id]);
    const grouped=Activities.group(students,l,result.positions,2);
    assert.ok(Object.values(grouped.positions).every(id=>!l.blockedSeats.includes(id)));
    previous=result.positions;overflow=result.overflow;
  }
  const allBlocked={...layout,blockedSeats:layout.seats.map(s=>s.id)};
  const result=Rules.solveWithOverflow(students,allBlocked);
  assert.deepEqual(result.positions,{});assert.equal(result.overflow.length,6);
});
test('reservations override front requirements and keep column geometry intact',()=>{
  const l={...layout,blockedSeats:['s0','s1','s2']};
  assert.throws(()=>Rules.solve([{...students[0],rules:{front:true,apart:0,together:0}}],l),/front-half/);
  assert.ok(Rules.violations(students,l,{p0:'s0'}).length);
  assert.equal(Rules.geometry(l).seats.size,6);
});
test('named seating retains Empty reservations and rejects overlapping or unknown reservations',()=>{
  const roster={id:'class',students:students.slice(0,2)},a={...base,blockedSeats:['s2','s3']};
  const item=Saved.capture('Reserved',roster,layout,a);
  assert.deepEqual(Saved.restore(JSON.parse(JSON.stringify(item)),roster,layout).blockedSeats,['s2','s3']);
  assert.ok(Saved.matches(item,roster,layout,a));assert.equal(Saved.matches(item,roster,layout,{...a,blockedSeats:[]}),false);
  assert.throws(()=>Saved.capture('Bad',roster,layout,{...base,blockedSeats:['s0']}),/Empty/);
  assert.throws(()=>Saved.capture('Bad',roster,layout,{...base,blockedSeats:['missing']}),/Unknown/);
});
