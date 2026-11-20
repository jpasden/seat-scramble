(function(root){
  function place(a,layout,target,source=null){
    if(!layout.seats.some(s=>s.id===target))throw Error('Unknown seat.');
    const next=structuredClone(a),blocked=new Set(next.blockedSeats||[]);
    if(source!==null&&!blocked.has(source))throw Error('Empty card no longer exists.');
    if(blocked.has(target))return next;
    const student=Object.keys(next.positions).find(id=>next.positions[id]===target);
    if(student){
      if(source!==null)next.positions[student]=source;
      else{delete next.positions[student];next.limbo.push(student);next.autoLimbo=(next.autoLimbo||[]).filter(id=>id!==student);}
    }
    if(source!==null)blocked.delete(source);blocked.add(target);
    next.blockedSeats=[...blocked];delete next.grouping;return next;
  }
  function release(a,seat){const next=structuredClone(a);next.blockedSeats=(next.blockedSeats||[]).filter(id=>id!==seat);delete next.grouping;return next;}
  function swapStudent(a,id,target){
    const next=structuredClone(a),source=next.positions[id];
    if(!source||!(next.blockedSeats||[]).includes(target))throw Error('Cannot swap student with Empty.');
    next.positions[id]=target;next.blockedSeats=next.blockedSeats.map(s=>s===target?source:s);delete next.grouping;return next;
  }
  const api={place,release,swapStudent};if(typeof module!=='undefined')module.exports=api;else root.EmptySeats=api;
})(globalThis);
