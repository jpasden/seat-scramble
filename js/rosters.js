(function(root){
  const key=name=>name.normalize('NFKC').toLocaleLowerCase().replace(/[\s_\-–—]+/g,'');
  const hasRules=c=>c.keepSeatsWhenGrouping===false||Object.keys(c.distribution||{}).length>0||Object.values(c.avoidance||{}).some(ids=>ids.length)||c.students.some(p=>p.defaultLimbo||p.rules&&(p.rules.front||p.rules.apart||p.rules.together));
  function merge(old,incoming){
    const fresh=structuredClone(incoming);fresh.id=old.id;if(old.distribution)fresh.distribution=structuredClone(old.distribution);if(old.avoidance)fresh.avoidance=structuredClone(old.avoidance);if(old.keepSeatsWhenGrouping!==undefined)fresh.keepSeatsWhenGrouping=old.keepSeatsWhenGrouping;
    for(const p of fresh.students){
      const matches=old.students.filter(s=>s.name===p.name);
      if(matches.length===1&&fresh.students.filter(s=>s.name===p.name).length===1){p.id=matches[0].id;if(matches[0].defaultLimbo!==undefined)p.defaultLimbo=matches[0].defaultLimbo;if(matches[0].rules)p.rules=structuredClone(matches[0].rules);}
      else if(matches.length){
        throw Error(`${old.name}: duplicate student names make updating ambiguous. Give each student a distinct name before reimporting.`);
      }
    }
    return fresh;
  }
  function repair(state){
    const next=structuredClone(state),removed=[];
    for(const old of [...next.classes]){
      if(!old.id.startsWith('bundled:')||hasRules(old))continue;
      const keep=[...next.classes].reverse().find(c=>c.id!==old.id&&key(c.name)===key(old.name)&&hasRules(c));
      if(!keep)continue;
      const related=next.savedSeating.filter(s=>s.classId===old.id),mapping=new Map();
      for(const p of old.students){const matches=keep.students.filter(s=>s.name===p.name);if(matches.length===1&&old.students.filter(s=>s.name===p.name).length===1)mapping.set(p.id,matches[0].id);}
      if(related.length&&mapping.size!==old.students.length)continue;
      for(const snapshot of related){
        snapshot.classId=keep.id;snapshot.studentIds=snapshot.studentIds.map(id=>mapping.get(id));
        snapshot.arrangement.positions=Object.fromEntries(Object.entries(snapshot.arrangement.positions).map(([id,seat])=>[mapping.get(id),seat]));
        snapshot.arrangement.limbo=snapshot.arrangement.limbo.map(id=>mapping.get(id));
        snapshot.arrangement.autoLimbo=snapshot.arrangement.autoLimbo.map(id=>mapping.get(id));
        if(next.savedSeating.some(s=>s!==snapshot&&s.classId===keep.id&&s.name===snapshot.name))snapshot.name=(snapshot.name.slice(0,65)+' (original)');
      }
      next.classes=next.classes.filter(c=>c.id!==old.id);removed.push(old.name);
      if(next.classId===old.id)next.classId=keep.id;
      next.bundledRosterIds=[...new Set([...(next.bundledRosterIds||[]),old.id])];
    }
    return {state:next,removed};
  }
  function freshArrangement(roster){return {positions:{},limbo:(roster?.students||[]).filter(p=>p.defaultLimbo).map(p=>p.id),autoLimbo:[],assigned:false};}
  function applyDefaultLimbo(a,oldRoster,newRoster){
    const enabled=newRoster.students.filter(p=>p.defaultLimbo&&!oldRoster.students.find(old=>old.id===p.id)?.defaultLimbo).map(p=>p.id);
    for(const id of enabled){delete a.positions[id];if(!a.limbo.includes(id))a.limbo.push(id);}
    if(enabled.length)a.autoLimbo=(a.autoLimbo||[]).filter(id=>!enabled.includes(id));
  }
  const api={key,merge,repair,freshArrangement,applyDefaultLimbo};if(typeof module!=='undefined')module.exports=api;else root.RosterData=api;
})(globalThis);
