(function(root){
  function fingerprint(layout){return JSON.stringify({seats:layout.seats,desks:layout.desks,kind:layout.kind||''});}
  function validate(items){
    if(items===undefined)return [];
    if(!Array.isArray(items)||items.length>200)throw Error('Invalid saved seating list (maximum 200).');
    const ids=new Set();
    for(const item of items){
      if(!item||typeof item.id!=='string'||!item.id||ids.has(item.id)||typeof item.name!=='string'||!item.name.trim()||item.name.length>80||typeof item.classId!=='string'||typeof item.layoutId!=='string'||typeof item.layoutFingerprint!=='string'||!Array.isArray(item.studentIds)||item.studentIds.length>500||!item.studentIds.every(id=>typeof id==='string')||new Set(item.studentIds).size!==item.studentIds.length)throw Error('Invalid saved seating details.');
      ids.add(item.id);
      const a=item.arrangement;
      if(!a||!a.assigned||!a.positions||typeof a.positions!=='object'||Array.isArray(a.positions)||!Array.isArray(a.limbo)||!Array.isArray(a.autoLimbo))throw Error('Invalid saved seating arrangement.');
      const blocked=a.blockedSeats||[];
      if(!Array.isArray(blocked)||blocked.length>500||blocked.some(id=>typeof id!=='string')||new Set(blocked).size!==blocked.length||blocked.some(id=>Object.values(a.positions).includes(id)))throw Error('Invalid reserved Empty seats.');
      const seated=Object.keys(a.positions),all=[...seated,...a.limbo,...a.autoLimbo];
      if(!Object.values(a.positions).every(id=>typeof id==='string')||new Set(Object.values(a.positions)).size!==seated.length||all.length!==item.studentIds.length||new Set(all).size!==all.length||all.some(id=>!item.studentIds.includes(id)))throw Error('Saved seating must place each student exactly once.');
    }
    return structuredClone(items);
  }
  function capture(name,roster,layout,arrangement,id=globalThis.crypto.randomUUID()){
    const item={id,name:name.trim(),classId:roster.id,layoutId:layout.id,layoutFingerprint:fingerprint(layout),studentIds:roster.students.map(p=>p.id),arrangement:{positions:{...arrangement.positions},limbo:[...arrangement.limbo],autoLimbo:[...(arrangement.autoLimbo||[])],assigned:true}};
    if(arrangement.blockedSeats?.length)item.arrangement.blockedSeats=[...arrangement.blockedSeats];
    if((arrangement.blockedSeats||[]).some(id=>!layout.seats.some(s=>s.id===id)))throw Error('Unknown reserved seat.');
    validate([item]);return item;
  }
  function restore(item,roster,layout){
    validate([item]);
    if(!roster||roster.id!==item.classId)throw Error('The saved class is no longer available.');
    if(roster.students.length!==item.studentIds.length||roster.students.some(p=>!item.studentIds.includes(p.id)))throw Error('The class roster has changed since this arrangement was saved. Create a new arrangement for this roster.');
    if(!layout||layout.id!==item.layoutId||fingerprint(layout)!==item.layoutFingerprint)throw Error('The classroom layout has changed since this arrangement was saved. Restore its original layout or create a new arrangement.');
    if((item.arrangement.blockedSeats||[]).some(id=>!layout.seats.some(s=>s.id===id)))throw Error('Unknown reserved seat.');
    return {...structuredClone(item.arrangement),savedId:item.id};
  }
  function matches(item,roster,layout,a){
    if(!item||!layout||!roster||item.classId!==roster.id||item.layoutId!==layout.id||fingerprint(layout)!==item.layoutFingerprint||!a.assigned)return false;
    const equalList=(x,y)=>x.length===y.length&&x.every(id=>y.includes(id));
    return equalList(item.arrangement.blockedSeats||[],a.blockedSeats||[])&&equalList(item.studentIds,roster.students.map(p=>p.id))&&equalList(item.arrangement.limbo,a.limbo)&&equalList(item.arrangement.autoLimbo,a.autoLimbo||[])&&Object.keys(item.arrangement.positions).length===Object.keys(a.positions).length&&Object.entries(item.arrangement.positions).every(([id,seat])=>a.positions[id]===seat);
  }
  const api={validate,capture,restore,matches,fingerprint};
  if(typeof module!=='undefined')module.exports=api;else root.SavedSeating=api;
})(globalThis);
