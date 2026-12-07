(function(root){
  function shuffle(items, random=Math.random){const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
  // Bipartite matching guarantees a new seat for each returning student, even with vacancies.
  function assign(students,seats,previous={},random=Math.random){
    if(students.length>seats.length)throw Error('There are more students than seats.');
    const owner=new Map();
    function match(student,visited){for(const seat of shuffle(seats,random)){if(previous[student]===seat||visited.has(seat))continue;visited.add(seat);if(!owner.has(seat)||match(owner.get(seat),visited)){owner.set(seat,student);return true;}}return false;}
    for(const student of shuffle(students,random))if(!match(student,new Set()))throw Error('No different seat is available. Add another seat or return a student from limbo.');
    return Object.fromEntries([...owner].map(([seat,student])=>[student,seat]));
  }
  function moveToSeat(positions,studentId,seatId){
    if(!Object.hasOwn(positions,studentId))throw Error('Only seated students can be moved.');
    const next={...positions},other=Object.keys(next).find(id=>id!==studentId&&next[id]===seatId);
    if(other)next[other]=positions[studentId];
    next[studentId]=seatId;
    return next;
  }
  function displaySeatNumbers(layout){
    const original=new Map(layout.seats.map((seat,index)=>[seat.id,index+1]));
    if(!layout.desks.length||!layout.desks.every(d=>d.shape==='rectangle'&&d.height>d.width))return original;
    const groups=layout.desks.map((desk,index)=>({desk,index,seats:[]}));
    for(const seat of layout.seats){
      const numbered=/^t(\d+)s/.exec(seat.id),index=numbered&&Number(numbered[1])-1;
      const group=groups[index]||groups.reduce((best,item)=>
        Math.hypot(item.desk.x-seat.x,item.desk.y-seat.y)<Math.hypot(best.desk.x-seat.x,best.desk.y-seat.y)?item:best);
      group.seats.push(seat);
    }
    if(groups.some(({desk,seats})=>{
      const left=seats.filter(s=>s.x<desk.x),right=seats.filter(s=>s.x>desk.x);
      return ![4,6].includes(seats.length)||left.length!==right.length||left.length*2!==seats.length;
    }))return original;
    const numbers=new Map(),ordered=[...groups].sort((a,b)=>a.desk.y-b.desk.y||a.desk.x-b.desk.x);
    for(const {desk,seats} of ordered){
      const byHeight=(a,b)=>a.y-b.y||a.x-b.x;
      for(const seat of [...seats.filter(s=>s.x<desk.x).sort(byHeight),...seats.filter(s=>s.x>desk.x).sort(byHeight)])
        numbers.set(seat.id,numbers.size+1);
    }
    return numbers;
  }
  function assignmentSeats(layout, studentCount){
    const vacantCount=Math.max(0,layout.seats.length-studentCount);
    if(layout.id==='columns6'||layout.kind==='columns'){
      if(studentCount<=0)return [];
      const ordered=[...layout.seats].sort((a,b)=>a.y-b.y);
      const lastRow=ordered[Math.min(studentCount,ordered.length)-1]?.y;
      return layout.seats.filter(s=>s.y<=lastRow).map(s=>s.id);
    }
    const preferred=layout.id==='hex4'?['t1s1','t2s1']:
      layout.id==='rect4'?Array.from({length:4},(_,i)=>[`t${i+1}s1`,`t${i+1}s2`]).flat():[];
    const empty=new Set(preferred.filter(id=>layout.seats.some(s=>s.id===id)).slice(0,vacantCount));
    return layout.seats.filter(s=>!empty.has(s.id)).map(s=>s.id);
  }
  // Preserve meaningful characters (including joiners used in some scripts).
  // Remove copying artifacts, normalize line endings, and collapse spacing.
  function cleanName(name){return name.normalize('NFC').replace(/[\u200B\u2060\uFEFF\u00AD\u200E\u200F\u202A-\u202E\u2066-\u2069]/g,'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,'').replace(/\s+/gu,' ').trim();}
  function previewRoster(text){
    const names=[],multiColumnLines=[];
    const lines=text.split(/\r\n|[\r\n\u2028\u2029]/u);
    lines.forEach((line,i)=>{
      const cells=line.split('\t').map(cleanName).filter(Boolean);
      if(cells.length>1)multiColumnLines.push(i+1);
      const name=cells.join(' ');if(name)names.push(name);
    });
    const counts=new Map();for(const name of names){const key=name.toLocaleLowerCase();counts.set(key,(counts.get(key)||0)+1);}
    const duplicates=[...new Set(names.filter(name=>counts.get(name.toLocaleLowerCase())>1))];
    return {names,duplicates,multiColumnLines,removedLines:lines.length-names.length};
  }
  function parseRoster(text,name){
    const {names}=previewRoster(text);name=cleanName(name);
    if(!names.length)throw Error(`${name}: no names found.`);
    if(names.length>500)throw Error(`${name}: maximum 500 names.`);
    if(names.some(n=>n.length>100))throw Error(`${name}: names must be at most 100 characters.`);
    return {id:globalThis.crypto.randomUUID(),name,students:names.map(name=>({id:globalThis.crypto.randomUUID(),name}))};
  }
  function validateLayouts(data){if(!Array.isArray(data)||!data.length||data.length>50)throw Error('Layouts must be a nonempty JSON array (up to 50 layouts).');const ids=new Set();for(const l of data){if(!l||typeof l.id!=='string'||!l.id||ids.has(l.id)||typeof l.name!=='string'||!l.name||!Array.isArray(l.seats)||!l.seats.length||l.seats.length>500||!Array.isArray(l.desks)||l.desks.length>500)throw Error('Each layout needs a unique id, name, seats and desks.');ids.add(l.id);const seatIds=new Set();for(const s of l.seats){if(!s||typeof s.id!=='string'||!s.id||seatIds.has(s.id)||!Number.isFinite(s.x)||!Number.isFinite(s.y)||s.x<72||s.x>1128||s.y<27||s.y>773)throw Error('Seat IDs must be unique and positions must fit the 1200 × 800 canvas.');seatIds.add(s.id);}for(const d of l.desks){if(!d||!['hexagon','rectangle','trapezoid','semihexagon'].includes(d.shape)||![d.x,d.y,d.width,d.height].every(Number.isFinite)||d.width<=0||d.height<=0||d.x-d.width/2<0||d.x+d.width/2>1200||d.y-d.height/2<0||d.y+d.height/2>800)throw Error('A desk has an invalid shape, size or position.');}}return data;}
  const api={shuffle,assign,moveToSeat,displaySeatNumbers,assignmentSeats,cleanName,previewRoster,parseRoster,validateLayouts};if(typeof module!=='undefined')module.exports=api;else root.SeatLogic=api;
})(globalThis);
