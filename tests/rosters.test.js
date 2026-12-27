const {test}=require('node:test'),assert=require('node:assert/strict'),R=require('../js/rosters');
const old={id:'bundled:Class-A',name:'Class-A',students:[{id:'old-a',name:'Alex'}]};
const newer={id:'new',name:'Class A',students:[{id:'new-a',name:'Alex',rules:{front:true,apart:2,together:0}}]};
test('repairs bundled duplicate while retaining newer rules and remapping saves',()=>{
 const input={classes:[old,newer],classId:old.id,bundledRosterIds:[],savedSeating:[{name:'Monday',classId:old.id,studentIds:['old-a'],arrangement:{positions:{'old-a':'seat1'},limbo:[],autoLimbo:[]}}]};
 const repaired=R.repair(input);
 assert.deepEqual(repaired.state.classes,[newer]);assert.equal(repaired.state.classId,'new');
 assert.equal(repaired.state.savedSeating[0].arrangement.positions['new-a'],'seat1');
 assert.equal(input.classes.length,2);assert.deepEqual(R.repair(repaired.state).removed,[]);
});
test('normalized reimports preserve student IDs and rules without duplicating class',()=>{
 assert.equal(R.key('Class-A'),R.key(' class A '));
 const source={...newer,distribution:{hex4:'front'}};
 const merged=R.merge(source,{...old,students:[{id:'random',name:'Alex'},{id:'another',name:'Ben'}]});
 assert.deepEqual(merged.distribution,{hex4:'front'});assert.equal(merged.id,'new');assert.deepEqual(merged.students[0],newer.students[0]);assert.equal(merged.students.length,2);
});
test('group display preference survives a roster update',()=>{
 const old={...newer,keepSeatsWhenGrouping:false};
 assert.equal(R.merge(old,{...newer,students:[...newer.students]}).keepSeatsWhenGrouping,false);
});
test('never auto-removes an original class with teacher rules',()=>{
 const original=structuredClone(old);original.students[0].rules={front:true,apart:0,together:0};
 assert.equal(R.repair({classes:[original,newer],savedSeating:[]}).removed.length,0);
 assert.throws(()=>R.merge(newer,{...old,students:[{id:'1',name:'Alex'},{id:'2',name:'Alex'}]}),/ambiguous/);
});

test('default Limbo initializes fresh arrangements and survives reimports',()=>{
 const c={id:'class',students:[{id:'a',name:'Alex',defaultLimbo:true},{id:'b',name:'Ben',defaultLimbo:false},{id:'c',name:'Chris'}]};
 const fresh=R.freshArrangement(c);
 assert.deepEqual(fresh,{positions:{},limbo:['a'],autoLimbo:[],assigned:false});
 fresh.limbo=[];fresh.positions.a='seat';
 assert.deepEqual(R.freshArrangement(c).limbo,['a']);
 const merged=R.merge(c,{id:'import',students:c.students.map((p,i)=>({id:'new'+i,name:p.name}))});
 assert.equal(merged.students[0].id,'a');assert.equal(merged.students[0].defaultLimbo,true);
 assert.equal(merged.students[1].defaultLimbo,false);
 assert.deepEqual(R.freshArrangement(JSON.parse(JSON.stringify(merged))).limbo,['a']);
 assert.deepEqual(R.freshArrangement().limbo,[]);
});
test('new Limbo defaults apply once, preserve reservations, and allow manual overrides',()=>{
 const before={students:[{id:'a'},{id:'b'},{id:'c',defaultLimbo:true}]};
 const after={students:[{id:'a',defaultLimbo:true},{id:'b',defaultLimbo:true},{id:'c',defaultLimbo:true}]};
 const a={positions:{a:'s1',c:'s3'},limbo:[],autoLimbo:['b'],blockedSeats:['s2'],grouping:{groups:[]}};
 R.applyDefaultLimbo(a,before,after);
 assert.deepEqual(a.positions,{c:'s3'});assert.deepEqual(a.limbo,['a','b']);assert.deepEqual(a.autoLimbo,[]);
 assert.deepEqual(a.blockedSeats,['s2']);assert.deepEqual(a.grouping,{groups:[]});
 a.limbo=['b'];a.positions.a='s1';
 R.applyDefaultLimbo(a,after,after);assert.equal(a.positions.a,'s1');
 R.applyDefaultLimbo(a,after,{students:[{id:'a'},{id:'b'},{id:'c'}]});assert.deepEqual(a.limbo,['b']);
});
test('duplicate cleanup respects default Limbo metadata',()=>{
 const original={...old,students:[{...old.students[0],defaultLimbo:true}]};
 assert.equal(R.repair({classes:[original,newer],savedSeating:[]}).removed.length,0);
});
