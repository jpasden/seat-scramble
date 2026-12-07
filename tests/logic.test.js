const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {assign,parseRoster,validateLayouts}=require('../js/logic.js');
test('every student moves, with full rooms and vacancies',()=>{for(let capacity=2;capacity<=40;capacity++){const seats=Array.from({length:capacity},(_,i)=>'seat'+i);for(const count of [1,capacity-1,capacity]){const people=Array.from({length:count},(_,i)=>'person'+i);let old={};for(let n=0;n<20;n++){const next=assign(people,seats,old);assert.equal(Object.keys(next).length,count);assert.equal(new Set(Object.values(next)).size,count);for(const p of people)assert.notEqual(next[p],old[p]);old=next;}}}});
test('impossible assignments give a clear error',()=>{assert.throws(()=>assign(['a','b'],['1']),/more students/);assert.throws(()=>assign(['a'],['1'],{a:'1'}),/No different seat/);});
test('rosters handle BOM, CRLF, Unicode, duplicates and blanks',()=>{const c=parseRoster('\uFEFF张伟\r\n\r\n Alex \r\nAlex\n','Class');assert.deepEqual(c.students.map(s=>s.name),['张伟','Alex','Alex']);assert.equal(new Set(c.students.map(s=>s.id)).size,3);assert.throws(()=>parseRoster(' \n','Empty'),/no names/);});
test('all bundled layouts validate; malformed coordinates are rejected',()=>{const context={window:{}};vm.runInNewContext(fs.readFileSync(require.resolve('../data/layouts.js'),'utf8'),context);const layouts=JSON.parse(JSON.stringify(context.window.SEAT_LAYOUTS));validateLayouts(layouts);assert.deepEqual(layouts.map(l=>l.seats.length),[24,32,36,32,36,36,36]);layouts[0].seats[0].x=-2;assert.throws(()=>validateLayouts(layouts),/positions/);});
test('hexagon vacancies favor table 1 then table 2, without repeat seats',()=>{
  const {assignmentSeats}=require('../js/logic.js');
  const context={window:{}};vm.runInNewContext(fs.readFileSync(require.resolve('../data/layouts.js'),'utf8'),context);
  const hex=context.window.SEAT_LAYOUTS[0];
  for(const count of [24,23,22,21,12,1]){
    const students=Array.from({length:count},(_,i)=>'p'+i);
    const seats=assignmentSeats(hex,count);let previous={};
    for(let run=0;run<30;run++){
      const next=assign(students,seats,previous),occupied=new Set(Object.values(next));
      assert.equal(occupied.size,count);
      if(count<24)assert.ok(!occupied.has('t1s1'));
      if(count<23)assert.ok(!occupied.has('t2s1'));
      if(count===23)assert.ok(occupied.has('t2s1'));
      for(const id of students)assert.notEqual(next[id],previous[id]);
      previous=next;
    }
  }
  const rectangle=context.window.SEAT_LAYOUTS[1];
  assert.equal(assignmentSeats(rectangle,12).length,rectangle.seats.length-8);
});
test('column vacancies leave the furthest rear rows empty',()=>{
  const {assignmentSeats}=require('../js/logic.js'),context={window:{}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../data/layouts.js'),'utf8'),context);
  const layout=context.window.SEAT_LAYOUTS.find(l=>l.id==='columns6');
  for(const count of [1,6,7,12,21,25,35,36]){
    const ids=assignmentSeats(layout,count),allowed=layout.seats.filter(s=>ids.includes(s.id));
    assert.equal(Math.max(...allowed.map(s=>s.y)),65+(Math.ceil(count/6)-1)*130);
    const people=Array.from({length:count},(_,i)=>'p'+i);let old={};
    for(let run=0;run<5;run++){const next=assign(people,ids,old);for(const p of people)assert.notEqual(next[p],old[p]);old=next;}
  }
});
test('rectangle seats sit two per side and front vacancies follow table order',()=>{
  const {assignmentSeats}=require('../js/logic.js'),context={window:{}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../data/layouts.js'),'utf8'),context);
  const layout=context.window.SEAT_LAYOUTS.find(l=>l.id==='rect4');
  for(let i=0;i<4;i++){
    const d=layout.desks[i],seats=layout.seats.slice(i*8,i*8+8);
    assert.equal(seats.filter(s=>s.y<d.y-d.height/2).length,2);
    assert.equal(seats.filter(s=>s.y>d.y+d.height/2).length,2);
    assert.equal(seats.filter(s=>s.x<d.x-d.width/2).length,2);
    assert.equal(seats.filter(s=>s.x>d.x+d.width/2).length,2);
  }
  const order=['t1s1','t1s2','t2s1','t2s2','t3s1','t3s2','t4s1','t4s2'];
  for(let n=1;n<=8;n++){
    const allowed=assignmentSeats(layout,32-n);
    for(const id of order.slice(0,n))assert.ok(!allowed.includes(id));
    for(const id of order.slice(n))assert.ok(allowed.includes(id));
  }
  for(let i=0;i<32;i++)for(let j=i+1;j<32;j++)assert.ok(Math.abs(layout.seats[i].x-layout.seats[j].x)>=144||Math.abs(layout.seats[i].y-layout.seats[j].y)>=54);
});
test('manual move swaps occupied seats or fills empty seats without mutating the original',()=>{
  const {moveToSeat}=require('../js/logic');const before={a:'front',b:'back'};
  assert.deepEqual(moveToSeat(before,'a','back'),{a:'back',b:'front'});
  assert.deepEqual(moveToSeat(before,'a','empty'),{a:'empty',b:'back'});
  assert.deepEqual(moveToSeat(before,'a','front'),before);
  assert.deepEqual(before,{a:'front',b:'back'});
  assert.throws(()=>moveToSeat(before,'missing','empty'),/Only seated/);
});

test('double columns have touching pairs, separate aisles and traditional row behavior',()=>{
  const fs=require('node:fs'),vm=require('node:vm'),ctx={window:{}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../data/layouts.js'),'utf8'),ctx);
  const layouts=JSON.parse(JSON.stringify(ctx.window.SEAT_LAYOUTS));
  const paired=layouts.find(l=>l.id==='doubleColumns3'),original=layouts.find(l=>l.id==='columns6');
  const Logic=require('../js/logic'),Rules=require('../js/rules');
  Logic.validateLayouts([paired]);assert.equal(paired.seats.length,36);assert.equal(paired.desks.length,36);
  assert.deepEqual(paired.seats.map(s=>[s.id,s.y]),original.seats.map(s=>[s.id,s.y]));
  for(let r=0;r<6;r++){
    const row=paired.seats.slice(r*6,r*6+6);
    for(const c of [0,2,4]){
      assert.equal(row[c+1].x-row[c].x,144);
      const a=paired.desks[r*6+c],b=paired.desks[r*6+c+1];
      assert.equal(a.x+a.width/2,b.x-b.width/2);
    }
    for(const c of [1,3])assert.ok(row[c+1].x-row[c].x>144);
  }
  assert.equal(Rules.distributionFor({},paired),'front');
  assert.deepEqual(Rules.avoidanceFor({},paired),['row:6','row:5']);
  assert.equal(Logic.assignmentSeats(paired,12).length,12);
  assert.deepEqual(layouts,JSON.parse(fs.readFileSync(require.resolve('../data/layouts.json'),'utf8')));
});

test('six desk groups use tall rectangles in three columns and two rows with clear seats',()=>{
  const ctx={window:{}};vm.runInNewContext(fs.readFileSync(require.resolve('../data/layouts.js'),'utf8'),ctx);
  const layouts=JSON.parse(JSON.stringify(ctx.window.SEAT_LAYOUTS)),layout=layouts.find(l=>l.id==='deskGroups6');
  assert.ok(!layouts.some(l=>l.id==='trap6'));validateLayouts([layout]);
  assert.equal(layout.desks.length,6);assert.equal(layout.seats.length,36);
  assert.equal(new Set(layout.desks.map(d=>d.x)).size,3);assert.equal(new Set(layout.desks.map(d=>d.y)).size,2);
  layout.desks.forEach((d,i)=>{
    assert.equal(d.shape,'rectangle');assert.ok(d.height>d.width);
    const seats=layout.seats.filter(s=>s.id.startsWith(`t${i+1}s`));
    assert.equal(seats.length,6);assert.equal(seats.filter(s=>s.x===d.x).length,0);
    assert.equal(seats.filter(s=>s.x<d.x).length,3);assert.equal(seats.filter(s=>s.x>d.x).length,3);
  });
  for(let i=0;i<36;i++)for(let j=i+1;j<36;j++)assert.ok(Math.abs(layout.seats[i].x-layout.seats[j].x)>=144||Math.abs(layout.seats[i].y-layout.seats[j].y)>=54);
});
test('Square X12 has nine tall tables with two seats on each side',()=>{
  const ctx={window:{}};vm.runInNewContext(fs.readFileSync(require.resolve('../data/layouts.js'),'utf8'),ctx);
  const layout=JSON.parse(JSON.stringify(ctx.window.SEAT_LAYOUTS.find(l=>l.id==='square12')));
  validateLayouts([layout]);assert.equal(layout.desks.length,9);assert.equal(layout.seats.length,36);
  assert.equal(new Set(layout.desks.map(d=>d.x)).size,3);
  assert.equal(new Set(layout.desks.map(d=>d.y)).size,3);
  layout.desks.forEach((desk,i)=>{
    assert.ok(desk.height>desk.width);
    const seats=layout.seats.filter(s=>s.id.startsWith(`t${i+1}s`));
    assert.equal(seats.length,4);
    assert.equal(seats.filter(s=>s.x<desk.x-desk.width/2).length,2);
    assert.equal(seats.filter(s=>s.x>desk.x+desk.width/2).length,2);
    assert.ok(seats.every(s=>s.y>desk.y-desk.height/2&&s.y<desk.y+desk.height/2));
  });
  for(let i=0;i<36;i++)for(let j=i+1;j<36;j++)
    assert.ok(Math.abs(layout.seats[i].x-layout.seats[j].x)>=144||Math.abs(layout.seats[i].y-layout.seats[j].y)>=54);
});
test('tall table seat numbers run down the left then right side of each group',()=>{
  const {displaySeatNumbers}=require('../js/logic.js'),ctx={window:{}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../data/layouts.js'),'utf8'),ctx);
  const layouts=JSON.parse(JSON.stringify(ctx.window.SEAT_LAYOUTS));
  const six=displaySeatNumbers(layouts.find(l=>l.id==='deskGroups6'));
  assert.deepEqual([...six.entries()].sort((a,b)=>a[1]-b[1]).slice(0,12).map(([id])=>id),
    ['t1s6','t1s5','t1s4','t1s1','t1s2','t1s3','t2s6','t2s5','t2s4','t2s1','t2s2','t2s3']);
  const square=displaySeatNumbers(layouts.find(l=>l.id==='square12'));
  assert.deepEqual([...square.entries()].sort((a,b)=>a[1]-b[1]).slice(0,8).map(([id])=>id),
    ['t1s4','t1s3','t1s1','t1s2','t2s4','t2s3','t2s1','t2s2']);
  assert.equal(square.get('t4s4'),13);
  const hex=layouts.find(l=>l.id==='hex4');
  assert.deepEqual([...displaySeatNumbers(hex)],hex.seats.map((seat,i)=>[seat.id,i+1]));
});
