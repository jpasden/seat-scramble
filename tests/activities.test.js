const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const Activities=require('../js/activities'),Rules=require('../js/rules'),Logic=require('../js/logic');
const context={window:{}};vm.runInNewContext(fs.readFileSync(require.resolve('../data/layouts.js'),'utf8'),context);
const layouts=JSON.parse(JSON.stringify(context.window.SEAT_LAYOUTS));
const people=n=>Array.from({length:n},(_,i)=>({id:'p'+i,name:'Person '+i}));
test('spinner covers all seated names in shuffled passes and ends on a selected student',()=>{
  for(const n of [1,2,12,24,36])for(const count of [1,Math.min(n,10)]){
    const ids=people(n).map(p=>p.id),plan=Activities.spinPlan(ids,count);
    assert.equal(plan.duration,3000);assert.equal(plan.frames.at(-1).at,3000);
    assert.equal(new Set(plan.winners).size,count);assert.ok(plan.winners.includes(plan.frames.at(-1).id));
    for(let i=0;i<plan.frames.length;i+=n)assert.deepEqual(plan.frames.slice(i,i+n).map(f=>f.id).sort(),[...ids].sort());
    const intervals=plan.frames.slice(1).map((f,i)=>f.at-plan.frames[i].at);
    for(let i=1;i<intervals.length;i++)assert.ok(intervals[i]>=intervals[i-1]-.00001);
  }
  assert.throws(()=>Activities.spinPlan(['a'],2),/selection count/);
});
test('groups have requested sizes plus one remainder and exclude unseated students',()=>{
  for(const size of [2,3,5,12]){
    const roster=people(25),layout=layouts[0],positions=Logic.assign(roster.slice(0,23).map(p=>p.id),layout.seats.map(s=>s.id));
    const result=Activities.group(roster,layout,positions,size);
    assert.equal(result.groups.length,Math.ceil(23/size));
    result.groups.slice(0,-1).forEach(g=>assert.equal(g.length,size));
    assert.equal(result.groups.at(-1).length,23%size||size);
    assert.deepEqual(result.groups.flat().sort(),Object.keys(positions).sort());
    assert.equal(new Set(Object.values(result.positions)).size,23);
    assert.deepEqual(Rules.violations(roster,layout,result.positions),[]);
    assert.equal(result.positions.p24,undefined);
  }
});
test('grouping honors front-half and keep-apart requirements even when moving students',()=>{
  const roster=people(24);roster.forEach((p,i)=>p.rules={front:i<6,apart:[0,6,12,18].includes(i)?1:0,together:0});
  for(const layout of [layouts[0],layouts[4]]){
    const positions=Rules.solve(roster,layout),result=Activities.group(roster,layout,positions,5);
    assert.deepEqual(Rules.violations(roster,layout,result.positions),[]);
    assert.equal(result.groups.flat().length,24);
  }
});
test('grouping moves separated students closer when free seats allow it',()=>{
  const layout=layouts[4],roster=people(2),positions={p0:'r1c1',p1:'r6c6'};
  const result=Activities.group(roster,layout,positions,2),g=Rules.geometry(layout);
  const a=g.seats.get(result.positions.p0),b=g.seats.get(result.positions.p1);
  assert.ok(g.adjacent(a,b));assert.deepEqual(positions,{p0:'r1c1',p1:'r6c6'});
  assert.throws(()=>Activities.group(roster,layout,{},2),/Assign seats/);
});
test('full hexagons form three perimeter-adjacent pairs per table, never across the tabletop',()=>{
  const layout=layouts[0],roster=people(24);
  for(let run=0;run<40;run++){
    const positions=Logic.assign(roster.map(p=>p.id),layout.seats.map(s=>s.id));
    const result=Activities.group(roster,layout,positions,2);
    const counts={};
    for(const members of result.groups){
      const [a,b]=members.map(id=>/^t(\d+)s(\d+)$/.exec(result.positions[id]));
      assert.equal(a[1],b[1],'Pair must remain at one table');
      const gap=Math.abs(Number(a[2])-Number(b[2]));
      assert.ok(gap===1||gap===5,`Non-neighboring hexagon seats: ${a[0]}, ${b[0]}`);
      counts[a[1]]=(counts[a[1]]||0)+1;
    }
    assert.deepEqual(Object.values(counts),[3,3,3,3]);
  }
});

const canonical=groups=>JSON.stringify(groups.map(g=>[...g].sort()).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))));
const partnerMap=groups=>new Map(groups.filter(g=>g.length===2).flatMap(([a,b])=>[[a,b],[b,a]]));
test('repeated pairing alternates both hexagon matchings without moving any student',()=>{
  const layout=layouts[0],roster=people(24),positions=Object.fromEntries(roster.map((p,i)=>[p.id,layout.seats[i].id]));
  let result=Activities.group(roster,layout,positions,2),first=canonical(result.groups),seated={...result.positions};
  for(let click=1;click<=6;click++){
    const oldPartners=partnerMap(result.groups);
    result=Activities.group(roster,layout,seated,2,{previousGroups:result.groups});
    assert.deepEqual(result.positions,seated);assert.equal(result.changed,true);
    for(const [id,partner] of partnerMap(result.groups))assert.notEqual(partner,oldPartners.get(id));
    assert.equal(canonical(result.groups)===first,click%2===0);
    for(const [a,b] of result.groups){
      const sa=/t(\d+)s(\d+)/.exec(seated[a]),sb=/t(\d+)s(\d+)/.exec(seated[b]);
      assert.equal(sa[1],sb[1]);assert.ok([1,5].includes(Math.abs(Number(sa[2])-Number(sb[2]))));
    }
  }
});
test('mixed full and partial hexagons flip full tables and retain every student',()=>{
  const layout=layouts[0],roster=people(17),positions=Object.fromEntries(roster.map((p,i)=>[p.id,layout.seats[i].id]));
  // A valid existing grouping with two full tables plus a partial third table.
  const groups=Array.from({length:9},(_,i)=>roster.slice(i*2,i*2+2).map(p=>p.id));
  const result=Activities.group(roster,layout,positions,2,{previousGroups:groups});
  assert.deepEqual(result.positions,positions);assert.deepEqual(result.groups.flat().sort(),roster.map(p=>p.id).sort());
  assert.equal(result.groups.at(-1).length,1);
  const old=partnerMap(groups),next=partnerMap(result.groups);
  roster.slice(0,12).forEach(p=>assert.notEqual(next.get(p.id),old.get(p.id)));
});
test('other layouts and group sizes regroup in place with valid sizes',()=>{
  for(const layout of layouts)for(const size of [2,3,4,5]){
    const roster=people(13),positions=Object.fromEntries(roster.map((p,i)=>[p.id,layout.seats[i].id]));
    const first=Activities.group(roster,layout,positions,size);
    const next=Activities.group(roster,layout,first.positions,size,{previousGroups:first.groups});
    assert.equal(next.regrouped,true);assert.deepEqual(next.positions,first.positions);
    assert.deepEqual(next.groups.flat().sort(),roster.map(p=>p.id).sort());
    next.groups.slice(0,-1).forEach(g=>assert.equal(g.length,size));
    assert.equal(next.groups.at(-1).length,13%size||size);
  }
});
test('only one group reports no alternative; changed requirements reconcile seating',()=>{
  const layout=layouts[4],roster=people(2),positions={p0:'r6c1',p1:'r6c2'},groups=[['p0','p1']];
  const next=Activities.group(roster,layout,positions,2,{previousGroups:groups});
  assert.equal(next.changed,false);assert.deepEqual(next.positions,positions);
  roster[0].rules={front:true,apart:0,together:0};
  const repaired=Activities.group(roster,layout,positions,2,{previousGroups:groups});
  assert.deepEqual(Rules.violations(roster,layout,repaired.positions),[]);
  assert.notEqual(repaired.regrouped,true);
});
test('grouping uses normally vacant seats to bring a trio onto one table',()=>{
  const layout={...layouts[0],distribution:'even'},roster=people(3);
  const positions={p0:'t1s2',p1:'t1s3',p2:'t2s2'};
  const result=Activities.group(roster,layout,positions,3);
  assert.equal(result.groups.length,1);
  assert.equal(new Set(Object.values(result.positions).map(id=>id.match(/^t\d+/)[0])).size,1);
  assert.deepEqual(Rules.violations(roster,layout,result.positions),[]);
});
test('a trio can use a front-facing rectangle seat left empty by normal filling',()=>{
  const base=layouts.find(l=>l.id==='rect4'),allowed=new Set(['t1s1','t1s3','t1s4','t2s3']);
  const layout={...base,distribution:'even',blockedSeats:base.seats.map(s=>s.id).filter(id=>!allowed.has(id))};
  const roster=people(3),positions={p0:'t1s3',p1:'t1s4',p2:'t2s3'};
  const result=Activities.group(roster,layout,positions,3);
  assert.equal(result.positions.p2,'t1s1');
  assert.deepEqual(Rules.violations(roster,layout,result.positions),[]);
});
test('Order swaps list positions and reconciles Limbo without changing seats',()=>{
  const positions={a:'t1s1',b:'t1s2',c:'t2s1'};
  const order=['b','c','a'];
  assert.deepEqual(Activities.exchangeOrder(order,'b','a'),['a','c','b']);
  assert.deepEqual(order,['b','c','a']);
  assert.deepEqual(Activities.reconcileOrder(order,['a','c']),['c','a']);
  assert.deepEqual(Activities.reconcileOrder(['c','a'],['a','c','b']),['c','a','b']);
  assert.deepEqual(positions,{a:'t1s1',b:'t1s2',c:'t2s1'});
});
test('Order fills each display column from top to bottom',()=>{
  const points=Array.from({length:25},(_,i)=>Activities.orderPoint(i,25));
  assert.ok(points.slice(0,7).every(p=>p.x===166));
  assert.ok(points.slice(7,14).every(p=>p.x===466));
  assert.ok(points.slice(14,21).every(p=>p.x===766));
  assert.ok(points.slice(21).every(p=>p.x===1066));
  assert.ok(points.slice(0,7).every((p,i)=>i===0||p.y>points[i-1].y));
  assert.equal(points[7].y,points[0].y);
});

test('hexagon trios cycle through three splits while a three-student table stays together',()=>{
  const layout=layouts[0],roster=people(21);
  for(let run=0;run<5;run++){
    const ids=Logic.shuffle(roster.map(p=>p.id));
    const positions=Object.fromEntries(ids.map((id,i)=>[id,layout.seats[i].id]));
    let result=Activities.group(roster,layout,positions,3);
    const seated={...result.positions};
    const table=id=>seated[id].match(/^t(\d+)/)[1];
    const partial=Object.keys(seated).filter(id=>table(id)==='4').sort();
    assert.equal(partial.length,3);
    const history=[];
    for(let click=0;click<7;click++){
      assert.deepEqual(result.positions,seated);
      assert.deepEqual(result.groups.flat().sort(),roster.map(p=>p.id).sort());
      assert.ok(result.groups.some(group=>canonical([group])===canonical([partial])));
      const snapshot=[];
      for(const t of ['1','2','3']){
        const groups=result.groups.filter(group=>group.every(id=>table(id)===t));
        assert.equal(groups.length,2);
        for(const group of groups){
          const indices=group.map(id=>Number(seated[id].match(/s(\d+)$/)[1])-1);
          assert.ok(indices.some(start=>[0,1,2].every(offset=>indices.includes((start+offset)%6))), 'Each trio must be contiguous');
        }
        snapshot.push(canonical(groups));
      }
      history.push(snapshot);
      if(click>=3)assert.deepEqual(snapshot,history[click-3]);
      if(click===2)for(let t=0;t<3;t++)assert.equal(new Set(history.map(h=>h[t])).size,3);
      result=Activities.group(roster,layout,seated,3,{previousGroups:result.groups});
    }
  }
});
