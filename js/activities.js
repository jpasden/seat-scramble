(function(root){
  const logic=typeof module!=='undefined'?require('./logic.js'):root.SeatLogic;
  const rules=typeof module!=='undefined'?require('./rules.js'):root.SeatRules;
  function spinPlan(ids,count,random=Math.random){
    if(!ids.length||!Number.isInteger(count)||count<1||count>10||count>ids.length)throw Error('Choose a selection count no larger than the seated class.');
    const winners=logic.shuffle(ids,random).slice(0,count),sequence=[];
    const passes=Math.max(1,Math.ceil(36/ids.length));
    for(let pass=0;pass<passes;pass++){
      const bag=logic.shuffle(ids,random);
      if(pass===passes-1){const winner=winners[0];bag.splice(bag.indexOf(winner),1);bag.push(winner);}
      if(ids.length>2&&bag[0]===sequence.at(-1))[bag[0],bag[1]]=[bag[1],bag[0]];
      sequence.push(...bag);
    }
    const frames=sequence.map((id,i)=>{const x=sequence.length===1?1:i/(sequence.length-1);return {id,at:3000*(.35*x+.65*x*x)};});
    return {winners,frames,duration:3000};
  }
  function reconcileOrder(previous,seated){
    const active=new Set(seated),retained=previous.filter(id=>active.has(id));
    return [...retained,...seated.filter(id=>!retained.includes(id))];
  }
  function orderPoint(index,total){
    const rows=Math.ceil(total/4),column=Math.floor(index/rows),row=index%rows;
    return {x:166+column*300,y:(row+.5)*800/rows};
  }
  function exchangeOrder(order,first,second){
    const result=[...order],a=result.indexOf(first),b=result.indexOf(second);
    if(a>=0&&b>=0)[result[a],result[b]]=[result[b],result[a]];
    return result;
  }
  const groupKey=groups=>JSON.stringify(groups.map(g=>[...g].sort()).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))));
  function regroup(active,positions,size,previous,rings,distance,seat,timeLimit=450){
    const deadline=Date.now()+timeLimit;
    const former=new Map(previous.flatMap((group,i)=>group.map(id=>[id,i])));
    const repeats=groups=>groups.reduce((n,group)=>n+group.reduce((sum,id,i)=>sum+group.slice(i+1).filter(other=>former.get(id)===former.get(other)).length,0),0);
    const cost=groups=>groups.reduce((n,group)=>n+group.reduce((sum,id,i)=>sum+group.slice(i+1).reduce((total,other)=>total+distance(seat(positions[id]),seat(positions[other])),0),0),0);
    const remaining=new Set(active.map(p=>p.id)),fixed=[];
    // Rotate contiguous partitions, rather than minimizing only the last
    // grouping's repeated partners (which can bounce between two choices).
    if(size===2||size===3)for(const ring of new Set(rings.values())){
      if(ring.length!==6)continue;
      const occupants=ring.map(s=>active.find(p=>positions[p.id]===s.id)?.id);
      const seated=occupants.filter(id=>id!==undefined);
      if(seated.length===size){
        fixed.push(seated);seated.forEach(id=>remaining.delete(id));continue;
      }
      if(seated.length!==6)continue;
      const choices=Array.from({length:size},(_,offset)=>
        Array.from({length:6/size},(_,group)=>
          Array.from({length:size},(_,i)=>occupants[(group*size+i+offset)%6])));
      const atTable=previous.filter(group=>group.every(id=>seated.includes(id)));
      const current=choices.findIndex(groups=>groupKey(groups)===groupKey(atTable));
      fixed.push(...choices[(current+1)%choices.length]);
      seated.forEach(id=>remaining.delete(id));
    }
    const ordered=[...remaining].sort((a,b)=>seat(positions[a]).y-seat(positions[b]).y||seat(positions[a]).x-seat(positions[b]).x);
    const candidates=[];
    // Try different starting seats; prefer new partners within nearby groupings.
    for(let offset=0;offset<Math.min(ordered.length,64)&&(offset===0||Date.now()<deadline);offset++){
      const pool=new Set([...ordered.slice(offset),...ordered.slice(0,offset)]),groups=[];
      while(pool.size){
        const members=[pool.values().next().value];pool.delete(members[0]);
        while(members.length<size&&pool.size){
          const candidate=[...pool].sort((a,b)=>{
            const rank=id=>members.reduce((n,other)=>n+distance(seat(positions[id]),seat(positions[other]))+(former.get(id)===former.get(other)?1000:0),0);
            return rank(a)-rank(b);
          })[0];
          members.push(candidate);pool.delete(candidate);
        }
        groups.push(members);
      }
      candidates.push(groups);
    }
    if(!ordered.length)candidates.push([]);
    const minimum=Math.min(...candidates.map(cost));
    const nearby=candidates.filter(groups=>cost(groups)<=minimum+ordered.length*500);
    nearby.sort((a,b)=>repeats(a)-repeats(b)||cost(a)-cost(b));
    const groups=[...fixed,...nearby[0]];
    return {groups,positions:{...positions},regrouped:true,changed:groupKey(groups)!==groupKey(previous)};
  }
  function group(students,layout,positions,size,options={}){
    if(!Number.isInteger(size)||size<2||size>12)throw Error('Choose 2–12 students per group.');
    const active=students.filter(p=>Object.hasOwn(positions,p.id));
    if(!active.length)throw Error('Assign seats in Seating mode first.');
    const previous=options.previousGroups;
    const previousIds=Array.isArray(previous)&&previous.every(g=>Array.isArray(g))?previous.flat():[];
    const repeat=previousIds.length===active.length&&new Set(previousIds).size===active.length&&active.every(p=>previousIds.includes(p.id))&&previous.every((g,i)=>g.length===(i===previous.length-1?(active.length%size||size):size))&&previous.length===Math.ceil(active.length/size)&&!rules.violations(active,layout,positions).length;
    // Grouping is automatic: reconcile any deliberate manual overrides first.
    if(rules.violations(active,layout,positions).length)positions=rules.solve(active,layout,{});
    const geometry=rules.geometry(layout),seat=id=>geometry.seats.get(id);
    // Distance across a tabletop is not walking distance around its edge.
    // Build each hexagon's perimeter in angular order and strongly favor neighbors.
    const rings=new Map();
    for(const desk of layout.desks.filter(d=>d.shape==='hexagon')){
      const nearby=layout.seats.filter(s=>layout.desks.reduce((best,d)=>
        Math.hypot(s.x-d.x,s.y-d.y)<Math.hypot(s.x-best.x,s.y-best.y)?d:best,layout.desks[0])===desk);
      nearby.sort((a,b)=>Math.atan2(a.y-desk.y,a.x-desk.x)-Math.atan2(b.y-desk.y,b.x-desk.x));
      for(const s of nearby)rings.set(s.id,nearby);
    }
    const distance=(a,b)=>{
      const ring=rings.get(a.id);
      if(ring&&ring===rings.get(b.id)){
        const gap=Math.abs(ring.indexOf(a)-ring.indexOf(b)),hops=Math.min(gap,ring.length-gap);
        return Math.hypot(a.x-b.x,a.y-b.y)+(hops>1?10000*hops:0);
      }
      return Math.hypot(a.x-b.x,a.y-b.y)+(geometry.together(a,b)?0:(ring||rings.has(b.id)?100000:350));
    };
    if(repeat)return regroup(active,positions,size,previous,rings,distance,seat,options.timeLimit);
    const remaining=new Set(active.map(p=>p.id)),groups=[],next={...positions};
    while(remaining.size){
      // Start at an outer seat, then grow a compact neighborhood around it.
      const ordered=[...remaining].sort((a,b)=>seat(next[a]).y-seat(next[b]).y||seat(next[a]).x-seat(next[b]).x);
      const members=[ordered[0]];remaining.delete(members[0]);
      while(members.length<size&&remaining.size){
        const candidate=[...remaining].sort((a,b)=>members.reduce((n,id)=>n+distance(seat(next[a]),seat(next[id])),0)-members.reduce((n,id)=>n+distance(seat(next[b]),seat(next[id])),0))[0];
        members.push(candidate);remaining.delete(candidate);
      }
      groups.push(members);
    }
    const cost=(members,assignment)=>{
      let total=0;for(let i=0;i<members.length;i++)for(let j=i+1;j<members.length;j++)total+=distance(seat(assignment[members[i]]),seat(assignment[members[j]]));return total;
    };
    const membership=new Map(groups.flatMap((members,i)=>members.map(id=>[id,i])));
    const deadline=Date.now()+(options.timeLimit??450);
    // Move into vacancies or swap across groups only when proximity improves.
    // Teacher requirements are checked before accepting every move.
    for(let pass=0;pass<4&&Date.now()<deadline;pass++){
      let improved=false;
      for(const person of logic.shuffle(active)){
        if(Date.now()>=deadline)break;
        const own=membership.get(person.id);
        for(const target of logic.shuffle(layout.seats.filter(s=>!(layout.blockedSeats||[]).includes(s.id)))){
          if(Date.now()>=deadline)break;
          const other=active.find(p=>next[p.id]===target.id);
          if(other&&membership.get(other.id)===own)continue;
          const affected=other?[own,membership.get(other.id)]:[own];
          const proposal={...next,[person.id]:target.id};if(other)proposal[other.id]=next[person.id];
          if(affected.reduce((n,i)=>n+cost(groups[i],proposal)-cost(groups[i],next),0)>=-.01)continue;
          if(rules.violations(active,layout,proposal).length)continue;
          Object.assign(next,proposal);improved=true;break;
        }
      }
      if(!improved)break;
    }
    return {groups,positions:next};
  }
  const api={spinPlan,group,reconcileOrder,exchangeOrder,orderPoint};if(typeof module!=='undefined')module.exports=api;else root.SeatActivities=api;
})(globalThis);
