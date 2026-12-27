const {test}=require('node:test'),assert=require('node:assert/strict');
const Group=require('../js/group-state');
const layout={seats:[{id:'a',x:100,y:100},{id:'b',x:200,y:100},{id:'c',x:800,y:100},{id:'d',x:900,y:100},{id:'e',x:250,y:200}]};
const original={groups:[['Alex','Bea'],['Chen','Dia']],size:2};

test('cross-group seat swaps exchange group membership and preserve numbers and sizes',()=>{
  const next=Group.exchange(original,'Alex','Chen');
  assert.deepEqual(next.groups,[['Chen','Bea'],['Alex','Dia']]);
  assert.deepEqual(original.groups,[['Alex','Bea'],['Chen','Dia']]);
  assert.equal(Group.exchange(next,'Chen','Bea'),next);
  assert.equal(Group.reusable(next,{Alex:'c',Bea:'b',Chen:'a',Dia:'d'},2),true);
});
test('a returning ungrouped student joins the smallest nearby group',()=>{
  const next=Group.addReturning(original,'Eli',{Alex:'a',Bea:'b',Chen:'c',Dia:'d',Eli:'e'},layout);
  assert.deepEqual(next.groups,[['Alex','Bea','Eli'],['Chen','Dia']]);
  assert.equal(Group.addReturning(next,'Eli',{Eli:'e'},layout),next);
  assert.equal(Group.reusable(next,{Alex:'a',Bea:'b',Chen:'c',Dia:'d',Eli:'e'},2),false);
});
test('group display points stay inside the room for many and large groups',()=>{
  for(const count of [1,2,3,6,12])for(let group=0;group<count;group++)for(let member=0;member<12;member++){
    const point=Group.point(group,member,count,12);
    assert.ok(point.x>0&&point.x<1200&&point.y>0&&point.y<800);
  }
});
