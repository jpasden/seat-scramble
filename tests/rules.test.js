const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
const Rules=require('../js/rules.js');
const ctx={window:{}};vm.runInNewContext(fs.readFileSync(require.resolve('../data/layouts.js'),'utf8'),ctx);
const layouts=JSON.parse(JSON.stringify(ctx.window.SEAT_LAYOUTS));
const hex=layouts[0],columns=layouts[4];
const person=(id,r={})=>({id,name:id,rules:{front:false,apart:0,together:0,...r}});
test('strict front-half placement and left preference',()=>{
  const people=[person('A',{front:true}),person('B')];
  for(let i=0;i<10;i++){
    const positions=Rules.solve(people,hex),seat=hex.seats.find(s=>s.id===positions.A);
    assert.ok(seat.y<400);assert.ok(seat.x<600);assert.deepEqual(Rules.violations(people,hex,positions),[]);
  }
});
test('matching X groups occupy different tables and re-scramble changes every seat',()=>{
  const people=Array.from({length:24},(_,i)=>person('p'+i,{apart:i<4?1:0,front:i===0}));
  let old={};for(let run=0;run<5;run++){
    const next=Rules.solve(people,hex,old);assert.deepEqual(Rules.violations(people,hex,next),[]);
    assert.equal(new Set(Object.values(next)).size,24);
    for(const p of people)assert.notEqual(next[p.id],old[p.id]);old=next;
  }
});
test('a full valid table layout still changes every seat when search runs out of time',()=>{
  const people=Array.from({length:24},(_,i)=>person('p'+i,{apart:i%6===0?1:i%6===1&&i<19?2:i%6===2&&i<20?3:0}));
  const layout={...hex,distribution:'front',avoidance:['table:3','table:4']};
  const previous=Object.fromEntries(people.map((p,i)=>[p.id,hex.seats[i].id]));
  assert.deepEqual(Rules.violations(people,layout,previous),[]);
  const next=Rules.solve(people,layout,previous,{maxNodes:0});
  assert.deepEqual(Rules.violations(people,layout,next),[]);
  assert.equal(new Set(Object.values(next)).size,24);
  for(const p of people)assert.notEqual(next[p.id],previous[p.id]);
});
test('columns reject horizontal, vertical and diagonal neighbors',()=>{
  const people=[person('A',{apart:1}),person('B',{apart:1})];
  for(const seat of ['r1c2','r2c1','r2c2'])assert.ok(Rules.violations(people,columns,{A:'r1c1',B:seat}).length);
  assert.deepEqual(Rules.violations(people,columns,{A:'r1c1',B:'r3c3'}),[]);
  const next=Rules.solve(people,columns);assert.deepEqual(Rules.violations(people,columns,next),[]);
});
test('hearts prefer same-table adjacent seats and never defeat X or glasses',()=>{
  const people=[person('A',{together:1}),person('B',{together:1})];
  const next=Rules.solve(people,hex),g=Rules.geometry(hex);
  assert.ok(g.together(g.seats.get(next.A),g.seats.get(next.B)));
  assert.ok(g.adjacent(g.seats.get(next.A),g.seats.get(next.B)));
  people.forEach(p=>p.rules.apart=1);people[0].rules.front=true;
  const conflict=Rules.solve(people,hex);assert.deepEqual(Rules.violations(people,hex,conflict),[]);
  assert.ok(!g.together(g.seats.get(conflict.A),g.seats.get(conflict.B)));
});
test('required placement can use preferred vacant hexagon top seats',()=>{
  const small={id:'hex4',desks:[],seats:[{id:'t1s1',x:300,y:100},{id:'t2s1',x:900,y:100},{id:'t3s1',x:300,y:600}]};
  const next=Rules.solve([person('A',{front:true}),person('B',{front:true})],small);
  assert.equal(new Set(Object.values(next)).size,2);assert.deepEqual(Rules.violations([person('A',{front:true}),person('B',{front:true})],small,next),[]);
});
test('impossible front and X requirements fail without changing previous assignments',()=>{
  const people=Array.from({length:13},(_,i)=>person('p'+i,{front:true}));
  assert.throws(()=>Rules.solve(people,hex),/front-half/);
  const old={A:'t1s1'},snapshot=JSON.stringify(old);
  assert.throws(()=>Rules.solve([person('A',{apart:1}),person('B',{apart:1})],{id:'one',desks:[],seats:[{id:'t1s1',x:200,y:100},{id:'t1s2',x:400,y:100}]},old),/cannot all be satisfied/);
  assert.equal(JSON.stringify(old),snapshot);
});
test('rule validator identifies conflicts for automatic assignments',()=>{
  const people=[person('A',{front:true,apart:1}),person('B',{apart:1})];
  assert.ok(Rules.violations(people,hex,{A:'t3s1',B:'t1s1'}).length);
  assert.ok(Rules.violations(people,hex,{A:'t1s1',B:'t1s2'}).length);
  assert.deepEqual(Rules.violations(people,hex,{A:'t1s1'}),[]);
});
test('singleton warnings, blank rules and backup serialization',()=>{
  const people=[person('A',{apart:2,together:4}),person('B',{apart:1}),person('C',{apart:1})];
  assert.deepEqual(Rules.singletonColors(people),[2]);
  assert.deepEqual(Rules.normalize(),{front:false,apart:0,together:0});
  const restored=JSON.parse(JSON.stringify(people));assert.deepEqual(Rules.normalize(restored[0].rules),people[0].rules);
  for(const r of [{front:'yes',apart:0,together:0},{front:false,apart:6,together:0},{front:false,apart:0,together:-1}])assert.throws(()=>Rules.normalize(r),/Invalid/);
});
test('25 students rotate one overflow student every scramble without repeated seats',()=>{
  const people=Array.from({length:25},(_,i)=>person('p'+i));let old={},overflow=[];
  for(let run=0;run<40;run++){
    const next=Rules.solveWithOverflow(people,hex,old,overflow);
    assert.equal(Object.keys(next.positions).length,24);assert.equal(next.overflow.length,1);
    if(overflow.length){assert.notEqual(next.overflow[0],overflow[0]);assert.ok(next.positions[overflow[0]]);}
    assert.equal(new Set([...Object.keys(next.positions),...next.overflow]).size,25);
    for(const [id,seat] of Object.entries(next.positions))assert.notEqual(seat,old[id]);
    old=next.positions;overflow=next.overflow;
  }
  const manuallyExcluded=Object.keys(old)[0],eligible=people.filter(p=>p.id!==manuallyExcluded);
  const next=Rules.solveWithOverflow(eligible,hex,old,overflow);
  assert.deepEqual(next.overflow,[]);assert.ok(next.positions[overflow[0]]);assert.equal(next.positions[manuallyExcluded],undefined);
  const again=Rules.solveWithOverflow(eligible,hex,next.positions,next.overflow);
  assert.equal(again.positions[manuallyExcluded],undefined);
});
test('overflow rotation still enforces teacher rules',()=>{
  const people=Array.from({length:25},(_,i)=>person('p'+i,{front:i<13,apart:[0,1,13,14].includes(i)?1:0}));
  let old={},overflow=[];
  for(let run=0;run<4;run++){
    const next=Rules.solveWithOverflow(people,hex,old,overflow);
    assert.deepEqual(Rules.violations(people,hex,next.positions),[]);
    if(overflow.length)assert.ok(next.positions[overflow[0]]);
    assert.ok(people.find(p=>p.id===next.overflow[0]).rules.front);
    old=next.positions;overflow=next.overflow;
  }
});

test('avoidance is per layout with defaults and explicit opt-out',()=>{
  assert.deepEqual(Rules.avoidanceFor({name:'Class A'},hex),[]);
  assert.deepEqual(Rules.avoidanceFor({name:'Class B'},hex),[]);
  assert.deepEqual(Rules.avoidanceFor({},columns),['row:6','row:5']);
  assert.deepEqual(Rules.avoidanceFor({name:'Class A',avoidance:{hex4:[]}},hex),[]);
  assert.throws(()=>Rules.normalizeAvoidance({hex4:['table:3','table:3']}));
});
test('hexagon table avoidance fills other tables first and retains seat changes',()=>{
  const l={...hex,avoidance:['table:3']},people=Array.from({length:18},(_,i)=>person('a'+i));
  let previous={};
  for(let i=0;i<5;i++){
    const next=Rules.solve(people,l,previous);
    assert.deepEqual(Rules.avoidanceScore(l,next),[0]);
    for(const p of people)assert.notEqual(next[p.id],previous[p.id]);
    previous=next;
  }
  people.push(person('extra'));
  assert.deepEqual(Rules.avoidanceScore(l,Rules.solve(people,l)),[1]);
});
test('ordered row priorities change which rear row is occupied',()=>{
  const people=Array.from({length:27},(_,i)=>person('a'+i));
  for(const order of [['row:6','row:5'],['row:5','row:6']]){
    const l={...columns,avoidance:order};
    assert.deepEqual(Rules.avoidanceScore(l,Rules.solve(people,l)),[0,3]);
  }
});
test('required separation can occupy an avoided table',()=>{
  const l={...hex,avoidance:['table:3']},people=Array.from({length:4},(_,i)=>person('a'+i,{apart:1}));
  const next=Rules.solve(people,l);
  assert.deepEqual(Rules.violations(people,l,next),[]);
  assert.deepEqual(Rules.avoidanceScore(l,next),[1]);
});

test('distribution defaults, explicit overrides and backup validation',()=>{
  assert.equal(Rules.distributionFor({},hex),'even');
  assert.equal(Rules.distributionFor({},columns),'front');
  const settings=Rules.normalizeDistribution(JSON.parse(JSON.stringify({hex4:'front',columns6:'even'})));
  assert.equal(Rules.distributionFor({distribution:settings},hex),'front');
  assert.equal(Rules.distributionFor({distribution:settings},columns),'even');
  assert.throws(()=>Rules.normalizeDistribution({hex4:'invalid'}));
});
test('even distribution balances tables, respecting avoidance and changing seats',()=>{
  const l={...hex,distribution:'even',avoidance:['table:3']};
  const people=Array.from({length:12},(_,i)=>person('d'+i));
  let previous={};
  for(let i=0;i<3;i++){
    const next=Rules.solve(people,l,previous);
    const counts=Rules.areas(l).map(a=>Object.values(next).filter(id=>a.seats.includes(id)).length);
    assert.deepEqual(counts,[4,4,0,4]);
    for(const p of people)assert.notEqual(next[p.id],previous[p.id]);
    previous=next;
  }
});
test('front distribution fills front seats on table and traditional layouts',()=>{
  const people=Array.from({length:8},(_,i)=>person('d'+i));
  for(const base of [hex,columns]){
    const l={...base,distribution:'front'},next=Rules.solve(people,l);
    const actual=Object.values(next).reduce((n,id)=>n+l.seats.find(s=>s.id===id).y,0);
    const expected=[...l.seats].sort((a,b)=>a.y-b.y).slice(0,people.length).reduce((n,s)=>n+s.y,0);
    assert.equal(actual,expected);
  }
});
test('even traditional distribution balances both rows and columns',()=>{
  const l={...columns,distribution:'even'},people=Array.from({length:12},(_,i)=>person('d'+i));
  const next=Rules.solve(people,l);
  for(const axis of ['x','y']){
    const counts=new Map();
    for(const id of Object.values(next)){const value=l.seats.find(s=>s.id===id)[axis];counts.set(value,(counts.get(value)||0)+1);}
    assert.deepEqual([...counts.values()],[2,2,2,2,2,2]);
  }
});
test('required student rules override even distribution',()=>{
  const l={...hex,distribution:'even'},people=Array.from({length:8},(_,i)=>person('d'+i,{front:true}));
  assert.deepEqual(Rules.violations(people,l,Rules.solve(people,l)),[]);
});

test('six-desk groups default to front filling while allowing an explicit even override',()=>{
  const base=layouts.find(l=>l.id==='deskGroups6');
  assert.equal(Rules.distributionFor({},base),'front');
  assert.equal(Rules.distributionFor({distribution:{deskGroups6:'even'}},base),'even');
  const l={...base,distribution:Rules.distributionFor({},base)};
  const students=Array.from({length:12},(_,i)=>person('front'+i));
  const positions=Rules.solve(students,l);
  const ys=Object.values(positions).map(id=>l.seats.find(s=>s.id===id).y).sort((a,b)=>a-b);
  assert.deepEqual(ys,l.seats.map(s=>s.y).sort((a,b)=>a-b).slice(0,12));
});
