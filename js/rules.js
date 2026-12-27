(function(root){
  const empty=()=>({front:false,apart:0,together:0});
  function normalize(value){
    if(value==null)return empty();
    if(typeof value!=='object'||Array.isArray(value)||typeof value.front!=='boolean'||
      !Number.isInteger(value.apart)||value.apart<0||value.apart>5||
      !Number.isInteger(value.together)||value.together<0||value.together>5)throw Error('Invalid teacher seating settings in backup.');
    return {front:value.front,apart:value.apart,together:value.together};
  }
  function geometry(layout){
    const seats=new Map(layout.seats.map(s=>[s.id,s]));
    const columns=layout.id==='columns6'||layout.kind==='columns';
    const xs=[...new Set(layout.seats.map(s=>s.x))].sort((a,b)=>a-b);
    const ys=[...new Set(layout.seats.map(s=>s.y))].sort((a,b)=>a-b);
    const table=s=>s.tableId??(/^t(\d+)s/.exec(s.id)?.[1])??layout.desks.reduce((best,d,i)=>Math.hypot(d.x-s.x,d.y-s.y)<best.distance?{id:i+1,distance:Math.hypot(d.x-s.x,d.y-s.y)}:best,{id:s.id,distance:Infinity}).id;
    const together=(a,b)=>columns?Math.abs(xs.indexOf(a.x)-xs.indexOf(b.x))<=1&&Math.abs(ys.indexOf(a.y)-ys.indexOf(b.y))<=1:table(a)===table(b);
    const adjacent=(a,b)=>{
      if(columns)return together(a,b);
      if(!together(a,b))return false;
      // Closest neighboring cards at the same table, including the hexagon corners.
      const peers=layout.seats.filter(s=>s.id!==a.id&&table(s)===table(a));
      const distances=peers.map(s=>Math.hypot(s.x-a.x,s.y-a.y)).sort((a,b)=>a-b);
      return Math.hypot(a.x-b.x,a.y-b.y)<=(distances[Math.min(1,distances.length-1)]||0)+.01;
    };
    return {seats,together,adjacent,table,columns};
  }
  function areas(layout){
    const g=geometry(layout);
    if(g.columns)return [...new Set(layout.seats.map(s=>s.y))].sort((a,b)=>a-b).map((y,i)=>({id:`row:${i+1}`,name:`Row ${i+1}`,seats:layout.seats.filter(s=>s.y===y).map(s=>s.id)}));
    return [...new Set(layout.seats.map(g.table))].map(id=>({id:`table:${id}`,name:`Table ${id}`,seats:layout.seats.filter(s=>g.table(s)===id).map(s=>s.id)}));
  }
  function normalizeAvoidance(value={}){
    if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length>100)throw Error('Invalid placement preferences.');
    for(const ids of Object.values(value))if(!Array.isArray(ids)||ids.length>500||new Set(ids).size!==ids.length||ids.some(id=>typeof id!=='string'||id.length>100))throw Error('Invalid placement preferences.');
    return structuredClone(value);
  }
  function normalizeDistribution(value={}){
    if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length>100||Object.values(value).some(v=>!['even','front'].includes(v)))throw Error('Invalid student distribution settings.');
    return structuredClone(value);
  }
  function distributionFor(roster,layout){
    return roster?.distribution?.[layout.id]||(geometry(layout).columns||layout.id==='deskGroups6'?'front':'even');
  }
  // Precompute group membership once per search; even distribution minimizes
  // squared group sizes, balancing tables or both row and column populations.
  function distributionScorer(layout){
    const g=geometry(layout),groups=new Map(layout.seats.map(s=>[s.id,g.columns?[`row:${s.y}`,`column:${s.x}`]:[`table:${g.table(s)}`]]));
    return positions=>{
      if(layout.distribution==='front')return Object.values(positions).reduce((n,id)=>n+(g.seats.get(id)?.y||0),0);
      if(layout.distribution!=='even')return 0;
      const counts=new Map();
      for(const id of Object.values(positions))for(const group of groups.get(id)||[])counts.set(group,(counts.get(group)||0)+1);
      return [...counts.values()].reduce((n,count)=>n+count*count,0);
    };
  }
  function avoidanceFor(roster,layout){
    if(roster?.avoidance&&Object.hasOwn(roster.avoidance,layout.id))return roster.avoidance[layout.id];
    if(geometry(layout).columns)return ['row:6','row:5'].filter(id=>areas(layout).some(a=>a.id===id));
    return [];
  }
  function avoidanceScore(layout,positions){
    const choices=areas(layout),occupied=new Set(Object.values(positions));
    return (layout.avoidance||[]).map(id=>choices.find(a=>a.id===id)?.seats.filter(s=>occupied.has(s)).length||0);
  }
  function compare(a,b){for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i];return 0;}
  function preferredSeats(layout,count){
    const logic=typeof module!=='undefined'?require('./logic.js'):root.SeatLogic;
    if(layout.distribution)return layout.seats.map(s=>s.id);
    if(!layout.avoidance?.length)return logic.assignmentSeats(layout,count);
    const defaults=new Set(logic.assignmentSeats(layout,count));
    const rank=s=>[...avoidanceScore(layout,{student:s.id}),defaults.has(s.id)?0:1];
    const ordered=[...layout.seats].sort((a,b)=>compare(rank(a),rank(b)));
    if(!count)return [];
    const cutoff=rank(ordered[Math.min(count,ordered.length)-1]);
    return ordered.filter(s=>compare(rank(s),cutoff)<=0).map(s=>s.id);
  }
  function violations(students,layout,positions){
    const g=geometry(layout),people=new Map(students.map(p=>[p.id,p]));
    const assigned=Object.entries(positions),issues=[],used=new Set();
    for(const [id,seatId] of assigned){
      const p=people.get(id),s=g.seats.get(seatId);if(!p||!s){issues.push('An assignment references an unknown student or seat.');continue;}
      if((layout.blockedSeats||[]).includes(seatId))issues.push('A reserved Empty seat is occupied.');
      if(used.has(seatId))issues.push('Two students share a seat.');used.add(seatId);
      if(normalize(p.rules).front&&s.y>=400)issues.push(`${p.name} requires a seat in the front half.`);
    }
    for(let i=0;i<assigned.length;i++)for(let j=i+1;j<assigned.length;j++){
      const [a,sa]=assigned[i],[b,sb]=assigned[j],pa=people.get(a),pb=people.get(b);
      if(!pa||!pb||!g.seats.has(sa)||!g.seats.has(sb))continue;
      const color=normalize(pa.rules).apart;
      if(color&&color===normalize(pb.rules).apart&&g.together(g.seats.get(sa),g.seats.get(sb)))issues.push(`${pa.name} and ${pb.name} must be kept apart.`);
    }
    return issues;
  }
  function score(students,layout,positions){
    const g=geometry(layout);let right=0,hearts=0;
    for(const p of students){const s=g.seats.get(positions[p.id]);if(s&&normalize(p.rules).front&&s.x>=600)right++;}
    for(let i=0;i<students.length;i++)for(let j=i+1;j<students.length;j++){
      const a=students[i],b=students[j],r=normalize(a.rules),sa=g.seats.get(positions[a.id]),sb=g.seats.get(positions[b.id]);
      if(r.together&&r.together===normalize(b.rules).together&&sa&&sb)hearts+=g.together(sa,sb)?(g.adjacent(sa,sb)?0:1):10;
    }
    return right*100000+hearts;
  }
  function shuffleWithinTables(students,layout,previous,available,g,logic){
    if(g.columns||students.some(p=>!previous[p.id]))return null;
    const allowed=new Set(available.map(s=>s.id)),occupied=new Set(students.map(p=>previous[p.id]));
    if(occupied.size!==students.length||[...occupied].some(id=>!allowed.has(id))||violations(students,layout,previous).length)return null;
    const groups=new Map();
    for(const p of students){
      const seat=g.seats.get(previous[p.id]),key=`${g.table(seat)}:${seat.y<400}`;
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(p.id);
    }
    if([...groups.values()].some(ids=>ids.length<2))return null;
    for(let attempt=0;attempt<20;attempt++){
      const next={};
      for(const ids of groups.values()){
        const seats=ids.map(id=>previous[id]);
        let shuffled=logic.shuffle(seats);
        if(shuffled.some((seat,i)=>seat===seats[i])){
          const shift=1+Math.floor(Math.random()*(seats.length-1));
          shuffled=seats.map((_,i)=>seats[(i+shift)%seats.length]);
        }
        ids.forEach((id,i)=>next[id]=shuffled[i]);
      }
      if(!violations(students,layout,next).length)return next;
    }
    return null;
  }
  function solve(students,layout,previous={},options={}){
    const logic=typeof module!=='undefined'?require('./logic.js'):root.SeatLogic;
    const available=layout.seats.filter(s=>!(layout.blockedSeats||[]).includes(s.id));
    if(!students.length)return {};
    if(students.length>available.length)throw Error('There are more active students than seats.');
    if(!layout.blockedSeats?.length&&!layout.distribution&&!layout.avoidance?.length&&!students.some(p=>{const r=normalize(p.rules);return r.front||r.apart||r.together;})){
      return logic.assign(students.map(p=>p.id),preferredSeats(layout,students.length),previous);
    }
    const distributionCost=distributionScorer(layout);
    const defaultSeats=new Set(logic.assignmentSeats(layout,students.length));
    const vacancyCost=positions=>layout.distribution?Object.values(positions).filter(id=>!defaultSeats.has(id)).length:0;
    const g=geometry(layout),rules=new Map(students.map(p=>[p.id,normalize(p.rules)]));
    const apartSizes=new Map();
    for(const p of students){const color=rules.get(p.id).apart;if(color)apartSizes.set(color,(apartSizes.get(color)||0)+1);}
    const constraintPriority=p=>{const rule=rules.get(p.id);return (rule.front?100:0)+(rule.apart?10*apartSizes.get(rule.apart):0);};
    const frontCount=students.filter(p=>rules.get(p.id).front).length;
    if(frontCount>available.filter(s=>s.y<400).length)throw Error(`${frontCount} students need front-half seats, but this layout has only ${available.filter(s=>s.y<400).length}.`);
    if(!g.columns)for(let color=1;color<=5;color++){
      const group=students.filter(p=>rules.get(p.id).apart===color);
      const frontGroup=group.filter(p=>rules.get(p.id).front);
      const tables=new Set(available.map(g.table)).size;
      const frontTables=new Set(available.filter(s=>s.y<400).map(g.table)).size;
      if(group.length>tables||frontGroup.length>frontTables)throw Error(`The required rules cannot all be satisfied: X group ${color} needs more separate ${frontGroup.length>frontTables?'front-half ':''}tables than this layout provides.`);
    }
    const deadline=Date.now()+(options.timeLimit??700),maxNodes=options.maxNodes??120000;
    let nodes=0,limited=false,best=null,searchDeadline=deadline;
    function search(allowed){
      if(frontCount>allowed.filter(s=>s.y<400).length)return null;
      const positions={},used=new Set();
      const valid=(p,seat)=>{
        const r=rules.get(p.id);if(used.has(seat.id)||previous[p.id]===seat.id||(r.front&&seat.y>=400))return false;
        if(r.apart)for(const [other,sid] of Object.entries(positions))if(rules.get(other).apart===r.apart&&g.together(seat,g.seats.get(sid)))return false;
        return true;
      };
      function visit(remaining){
        if(!remaining.length)return {...positions};
        if(++nodes>maxNodes||Date.now()>searchDeadline){limited=true;return null;}
        let person,candidates;
        for(const p of logic.shuffle(remaining)){
          const choices=allowed.filter(s=>valid(p,s));if(!choices.length)return null;
          if(!candidates||choices.length<candidates.length||(choices.length===candidates.length&&constraintPriority(p)>constraintPriority(person))){person=p;candidates=choices;}
        }
        const r=rules.get(person.id);
        const cost=s=>{
          let n=r.front&&s.x>=600?100000:0;
          if(r.together)for(const [id,sid] of Object.entries(positions))if(rules.get(id).together===r.together)n+=g.together(s,g.seats.get(sid))?(g.adjacent(s,g.seats.get(sid))?0:1):10;
          return n;
        };
        candidates=logic.shuffle(candidates).sort((a,b)=>compare(avoidanceScore(layout,{s:a.id}),avoidanceScore(layout,{s:b.id}))||distributionCost({...positions,[person.id]:a.id})-distributionCost({...positions,[person.id]:b.id})||vacancyCost({s:a.id})-vacancyCost({s:b.id})||cost(a)-cost(b));
        for(const seat of candidates){
          positions[person.id]=seat.id;used.add(seat.id);
          const found=visit(remaining.filter(p=>p.id!==person.id));if(found)return found;
          used.delete(seat.id);delete positions[person.id];if(limited)return null;
        }
        return null;
      }
      return visit(students);
    }
    // Vacancy placement is a preference: required rules take precedence.
    const preferred=new Set(preferredSeats(layout,students.length).filter(id=>available.some(s=>s.id===id)));
    if(preferred.size!==available.length)searchDeadline=Math.min(deadline,Date.now()+200);
    best=search(available.filter(s=>preferred.has(s.id)));
    if(!best&&preferred.size!==available.length){
      limited=false;nodes=0;searchDeadline=deadline;best=search(available);
    }
    if(!best&&limited)best=shuffleWithinTables(students,layout,previous,available,g,logic);
    if(!best)throw Error(limited?'A seating solution was not found within the search limit. Try again or simplify the rules.':'The seating rules and requirement to change every seat cannot all be satisfied. Adjust the rules or choose another layout.');
    // Improve soft preferences through valid swaps and moves into empty seats.
    let bestScore=[...avoidanceScore(layout,best),distributionCost(best),vacancyCost(best),score(students,layout,best)];
    for(let i=0;i<500&&bestScore.some(n=>n>0)&&Date.now()<deadline;i++){
      const person=students[Math.floor(Math.random()*students.length)],seat=available[Math.floor(Math.random()*available.length)];
      // Preserve preferred vacancies if the initial solution was able to use them.
      if([...Object.values(best)].every(s=>preferred.has(s))&&!preferred.has(seat.id))continue;
      const other=students.find(p=>best[p.id]===seat.id),next={...best,[person.id]:seat.id};
      if(other)next[other.id]=best[person.id];
      if(Object.entries(next).some(([id,s])=>previous[id]===s)||violations(students,layout,next).length)continue;
      const nextScore=[...avoidanceScore(layout,next),distributionCost(next),vacancyCost(next),score(students,layout,next)];if(compare(nextScore,bestScore)<0){best=next;bestScore=nextScore;}
    }
    // A random pass can miss an obvious empty seat in an underfilled row or
    // column. Sweep all moves for small traditional classes to finish balancing.
    if(g.columns&&layout.distribution==='even'&&students.length<=16){
      const balanceDeadline=Date.now()+100;
      let improved=true;
      while(improved&&Date.now()<balanceDeadline){
        improved=false;
        for(const person of students){
          for(const seat of available){
            if(seat.id===best[person.id]||Date.now()>=balanceDeadline)continue;
            const other=students.find(p=>best[p.id]===seat.id);
            const next={...best,[person.id]:seat.id};
            if(other)next[other.id]=best[person.id];
            if(Object.entries(next).some(([id,s])=>previous[id]===s)||violations(students,layout,next).length)continue;
            const nextScore=[...avoidanceScore(layout,next),distributionCost(next),vacancyCost(next),score(students,layout,next)];
            if(compare(nextScore,bestScore)<0){best=next;bestScore=nextScore;improved=true;}
          }
        }
      }
    }
    return best;
  }
  function solveWithOverflow(students,layout,previous={},previousOverflow=[],options={}){
    const excess=Math.max(0,students.length-layout.seats.filter(s=>!(layout.blockedSeats||[]).includes(s.id)).length);
    if(!excess)return {positions:solve(students,layout,previous,options),overflow:[]};
    const logic=typeof module!=='undefined'?require('./logic.js'):root.SeatLogic;
    // Bring the previous overflow back before choosing a new random group to sit out.
    const returning=new Set(previousOverflow);
    const fresh=logic.shuffle(students.filter(p=>!returning.has(p.id)));
    const recycled=logic.shuffle(students.filter(p=>returning.has(p.id)));
    const pool=fresh.length>=excess?fresh:[...fresh,...recycled];
    const candidates=excess===1?pool.map(p=>[p.id]):Array.from({length:30},()=>{
      const chosen=logic.shuffle(fresh).slice(0,excess);
      if(chosen.length<excess)chosen.push(...logic.shuffle(recycled).slice(0,excess-chosen.length));
      return chosen.map(p=>p.id);
    });
    const deadline=Date.now()+(options.timeLimit??1000);let lastError;
    for(const overflow of candidates){
      if(Date.now()>=deadline)break;
      const omitted=new Set(overflow);
      try{return {positions:solve(students.filter(p=>!omitted.has(p.id)),layout,previous,{...options,timeLimit:Math.min(150,deadline-Date.now())}),overflow};}
      catch(error){lastError=error;}
    }
    throw Error('Could not rotate the temporary overflow while preserving the required rules. '+(lastError?.message||'Try again or review the seating settings.'));
  }
  function singletonColors(students){return [1,2,3,4,5].filter(color=>students.filter(p=>normalize(p.rules).apart===color).length===1);}
  const api={normalizeDistribution,distributionFor,distributionScorer,areas,normalizeAvoidance,avoidanceFor,avoidanceScore,compare,preferredSeats,normalize,geometry,violations,score,solve,solveWithOverflow,singletonColors};
  if(typeof module!=='undefined')module.exports=api;else root.SeatRules=api;
})(globalThis);
