(function(root){
  function membership(grouping){
    return new Map((grouping?.groups||[]).flatMap((group,i)=>group.map(id=>[id,i])));
  }
  function exchange(grouping,first,second){
    if(!grouping||first===second)return grouping;
    const index=membership(grouping),a=index.get(first),b=index.get(second);
    if(a===undefined||b===undefined||a===b)return grouping;
    const groups=grouping.groups.map(group=>[...group]);
    groups[a][groups[a].indexOf(first)]=second;
    groups[b][groups[b].indexOf(second)]=first;
    return {...grouping,groups};
  }
  function addReturning(grouping,id,positions,layout){
    if(!grouping||membership(grouping).has(id)||!grouping.groups.length)return grouping;
    const seat=layout.seats.find(s=>s.id===positions[id]);
    if(!seat)return grouping;
    const groups=grouping.groups.map(group=>[...group]);
    const sizes=groups.map(group=>group.filter(member=>positions[member]).length);
    const minimum=Math.min(...sizes);
    const candidates=groups.map((group,i)=>({i,group})).filter(({i})=>sizes[i]===minimum);
    const distance=({group})=>Math.min(...group.map(member=>{
      const other=layout.seats.find(s=>s.id===positions[member]);
      return other?Math.hypot(seat.x-other.x,seat.y-other.y):Infinity;
    }));
    candidates.sort((a,b)=>distance(a)-distance(b)||a.i-b.i);
    groups[candidates[0].i].push(id);
    return {...grouping,groups};
  }
  function reusable(grouping,positions,size){
    if(!grouping||grouping.size!==size)return false;
    const ids=grouping.groups.flat(),active=Object.keys(positions);
    return ids.length===active.length&&new Set(ids).size===ids.length&&active.every(id=>ids.includes(id))&&
      grouping.groups.length===Math.ceil(active.length/size)&&
      grouping.groups.every((group,i)=>group.length===(i===grouping.groups.length-1?(active.length%size||size):size));
  }
  function point(groupIndex,memberIndex,groupCount,memberCount,columns=groupCount===1?1:groupCount<=2?2:groupCount<=6?3:4){
    const rows=Math.ceil(groupCount/columns);
    const width=1200/columns,height=800/rows;
    return {x:(groupIndex%columns+.5)*width,y:(Math.floor(groupIndex/columns)+(memberIndex+1.55)/(memberCount+1.9))*height};
  }
  const api={membership,exchange,addReturning,reusable,point};
  if(typeof module!=='undefined')module.exports=api;else root.GroupState=api;
})(globalThis);
