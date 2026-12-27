'use strict';
const $=id=>document.getElementById(id), KEY='seat-scramble-v1';
let state={version:1,classes:[],layouts:window.SEAT_LAYOUTS,defaultLayout:'',classId:'',bundledRosterIds:[],savedSeating:[],scrambleMode:'random'};
let arrangements=new Map(),busy=false,selected=null,lastScrambleAnimation=null;
// Exact highlight palette from dvnr/dist/reader.html. Session-only: never saved.
const CARD_COLORS=['#ffd6d6','#ffddb8','#fff3b0','#d6f5d6','#b8e8ff',
  '#d6d6ff','#f5b8ff','#b8ffe8','#ffe8b8','#d6f0ff','#ffd6f0'];
const studentColors=new Map();
function studentColor(classId,studentId){
  const key=JSON.stringify([classId,studentId]);
  if(!studentColors.has(key))studentColors.set(key,CARD_COLORS[Math.floor(Math.random()*CARD_COLORS.length)]);
  return studentColors.get(key);
}
const teacherIssues=new Map();
function seatingProblem(detail){
  if(roster())teacherIssues.set(roster().id,detail);
  $('roomStatus').textContent=detail;
  notify(detail);
}
let classroomExpanded=false;
function fitClassroom(){
  const board=$('board'),stage=document.querySelector('.board-stage');
  board.style.width=classroomExpanded?'100%':'';
  board.style.height=classroomExpanded?'100%':'';
  updatePresentationGeometry();
  fitStudentNames();
}
function displayPoint(point){
  if(!classroomExpanded||layout()?.id!=='hex4'||!point.id)return point;
  const table=Number(/^t(\d+)s/.exec(point.id)?.[1])-1;
  const desk=layout().desks[table];
  return desk?{...point,x:desk.x+(point.x-desk.x)*1.2,y:desk.y+(point.y-desk.y)*1.2}:point;
}
function updatePresentationGeometry(){
  const l=layout();$('board').dataset.layout=l?.id||'';
  if(!l)return;
  const scale=classroomExpanded&&l.id==='hex4'?1.2:1;
  [...$('desks').children].forEach((el,i)=>{
    const d=l.desks[i];if(!d)return;
    el.style.width=d.width*scale/12+'%';el.style.height=d.height*scale/8+'%';
  });
  [...$('seats').querySelectorAll('.seat')].forEach((el,i)=>position(el,l.seats[i]));
  const a=arrangement();
  $('seats').querySelectorAll('.empty-card').forEach(el=>{const seat=l.seats.find(s=>s.id===el.dataset.seat);if(seat)position(el,seat);});
  $('seats').querySelectorAll('.student').forEach(el=>{
    const seat=l.seats.find(s=>s.id===a.positions[el.dataset.student]);if(seat)position(el,seat);
  });
  if(typeof paintOrderCards==='function')paintOrderCards();
  if(typeof paintGroupCards==='function')paintGroupCards();
}
function fitStudentNames(){
  for(const card of $('seats').querySelectorAll('.student')){
    const label=card.querySelector('.student-name');
    if(!label||!card.getClientRects().length)continue;
    card.style.fontSize='';
    const style=getComputedStyle(card);
    const availableHeight=card.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom);
    const availableWidth=card.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
    if(availableHeight<=0||availableWidth<=0)continue;
    // Start big for projection; binary-search down only when the entire name won't fit.
    let low=1,high=classroomExpanded?availableHeight/1.05:parseFloat(style.fontSize);
    const fits=size=>{
      card.style.fontSize=size+'px';
      return label.getBoundingClientRect().height<=availableHeight+.1&&label.scrollWidth<=availableWidth+.5;
    };
    if(fits(high))continue;
    for(let step=0;step<10;step++){
      const middle=(low+high)/2;
      if(fits(middle))low=middle;else high=middle;
    }
    card.style.fontSize=low+'px';
  }
}

function setClassroomExpanded(expanded){
  if(busy||$('teacherDialog').open||$('saveSeatingDialog').open)return;
  classroomExpanded=expanded;
  document.body.classList.toggle('classroom-expanded',expanded);
  $('expandRoom').setAttribute('aria-pressed',String(expanded));
  const label=expanded?'Restore classroom (Esc)':'Expand classroom';
  $('expandRoom').setAttribute('aria-label',label);$('expandRoom').title=label;
  $('expandIcon').setAttribute('d',expanded?'M3 8h5V3 M16 3v5h5 M21 16h-5v5 M8 21v-5H3':'M8 3H3v5 M16 3h5v5 M21 16v5h-5 M3 16v5h5');
  document.querySelectorAll('.menu-shell,.heading,#notice,aside,.keyboard-help,#placeholder').forEach(el=>el.inert=expanded);
  fitClassroom();$('expandRoom').focus();
}
$('expandRoom').onclick=()=>setClassroomExpanded(!classroomExpanded);
$('frontButton').onclick=()=>{
  const button=$('frontButton'),states=['normal','highlighted','muted'];
  const next=states[(states.indexOf(button.dataset.frontState||'normal')+1)%states.length];
  button.dataset.frontState=next;
  button.setAttribute('aria-pressed',next==='highlighted'?'true':next==='muted'?'mixed':'false');
  button.setAttribute('aria-label',next==='highlighted'?'Dim front of classroom':next==='muted'?'Restore front of classroom':'Highlight front of classroom');
};
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&classroomExpanded&&!busy){event.preventDefault();setClassroomExpanded(false);}});
new ResizeObserver(fitClassroom).observe(document.querySelector('.board-stage'));
function notify(message){$('notice').textContent=message;}
function validateBackup(s){
  if(!s||s.version!==1||!Array.isArray(s.classes)||s.classes.length>100)throw Error('Not a valid Seat Scramble backup.');
  SeatLogic.validateLayouts(s.layouts);
  const ids=new Set();for(const c of s.classes){if(!c||typeof c.id!=='string'||ids.has(c.id)||typeof c.name!=='string'||!Array.isArray(c.students)||!c.students.length||c.students.length>500)throw Error('Invalid class in backup.');ids.add(c.id);if(c.keepSeatsWhenGrouping!==undefined&&typeof c.keepSeatsWhenGrouping!=='boolean')throw Error('Invalid group display setting.');c.avoidance=SeatRules.normalizeAvoidance(c.avoidance);c.distribution=SeatRules.normalizeDistribution(c.distribution);const students=new Set();for(const p of c.students){if(!p||typeof p.id!=='string'||students.has(p.id)||typeof p.name!=='string'||!p.name.trim()||p.name.length>100)throw Error('Invalid student in backup.');students.add(p.id);if(p.defaultLimbo!==undefined&&typeof p.defaultLimbo!=='boolean')throw Error('Invalid default Limbo setting.');if(p.rules!==undefined)p.rules=SeatRules.normalize(p.rules);}}
  return {version:1,scrambleMode:ScrambleAnimations.normalize(s.scrambleMode),classes:s.classes,layouts:s.layouts,savedSeating:SavedSeating.validate(s.savedSeating),bundledRosterIds:Array.isArray(s.bundledRosterIds)?s.bundledRosterIds.filter(id=>typeof id==='string'):[],defaultLayout:s.layouts.some(l=>l.id===s.defaultLayout)?s.defaultLayout:'',classId:s.classes.some(c=>c.id===s.classId)?s.classId:''};
}
try{const saved=localStorage.getItem(KEY);if(saved)state=validateBackup(JSON.parse(saved));}catch(e){notify('Saved data could not be loaded. Import your files or restore a backup.');}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));return true;}catch(e){notify('Browser storage is unavailable or full. Export a backup before closing.');return false;}}
// Repair the old bundled duplicate only when the replacement has teacher rules.
// Keep an untouched local recovery copy before changing persisted data.
try{
  const repair=RosterData.repair(state);
  if(repair.removed.length){
    if(!localStorage.getItem('seat-scramble-before-deduplication-v1'))localStorage.setItem('seat-scramble-before-deduplication-v1',JSON.stringify(state));
    localStorage.setItem(KEY,JSON.stringify(repair.state));state=repair.state;
    notify('Removed original duplicate roster; kept the class with teacher settings.');
  }
}catch(error){notify('Duplicate cleanup could not be saved. Your existing classes have been kept.');}
// Seed newly bundled classes once; removing a class remains effective on refresh.
function loadProjectRosters(force=false){
  const warnings=[];
  const seen=new Set(state.bundledRosterIds||[]);
  for(const bundled of window.SEAT_ROSTERS||[]){
    if(!force&&seen.has(bundled.id))continue;
    const existing=state.classes.findIndex(c=>c.id===bundled.id||RosterData.key(c.name)===RosterData.key(bundled.name));
    if(existing<0&&state.classes.length<100)state.classes.push(structuredClone(bundled));
    else if(force&&existing>=0){
      try{state.classes[existing]=RosterData.merge(state.classes[existing],bundled);}
      catch(error){warnings.push(error.message);}
    }
    seen.add(bundled.id);
  }
  state.bundledRosterIds=[...seen];
  if(!state.classes.some(c=>c.id===state.classId))state.classId=state.classes[0]?.id||'';
  return warnings;
}
loadProjectRosters();
// Make the new built-in available to existing browser profiles without replacing
// imported layouts or changing the selected/default layout.
if(!state.layouts.some(l=>l.id==='doubleColumns3')&&state.layouts.length<50)
  state.layouts.push(structuredClone(window.SEAT_LAYOUTS.find(l=>l.id==='doubleColumns3')));
if(!state.layouts.some(l=>l.id==='square12')&&state.layouts.length<50)
  state.layouts.push(structuredClone(window.SEAT_LAYOUTS.find(l=>l.id==='square12')));
// Retire the trapezoid option and make its replacement available to saved profiles.
state.layouts=state.layouts.filter(l=>l.id!=='trap6');
if(!state.layouts.some(l=>l.id==='deskGroups6')&&state.layouts.length<50)
  state.layouts.push(structuredClone(window.SEAT_LAYOUTS.find(l=>l.id==='deskGroups6')));
if(state.defaultLayout==='trap6')state.defaultLayout=state.layouts.some(l=>l.id==='deskGroups6')?'deskGroups6':'';
// Upgrade the original six-desk-group geometry while preserving custom imports.
const savedDeskGroups=state.layouts.find(l=>l.id==='deskGroups6');
if(savedDeskGroups&&savedDeskGroups.desks.length===6&&savedDeskGroups.seats.length===36&&
  savedDeskGroups.desks.every((d,i)=>d.x===200+(i%3)*400&&d.y===200+Math.floor(i/3)*400&&d.width===88&&d.height===200&&d.shape==='rectangle')&&
  savedDeskGroups.seats.every((s,i)=>{
    const table=Math.floor(i/6),[dx,dy]=[[0,-134],[120,-52],[120,52],[0,134],[-120,52],[-120,-52]][i%6];
    return s.id===`t${table+1}s${i%6+1}`&&s.x===200+(table%3)*400+dx&&s.y===200+Math.floor(table/3)*400+dy;
  }))state.layouts[state.layouts.indexOf(savedDeskGroups)]=structuredClone(window.SEAT_LAYOUTS.find(l=>l.id==='deskGroups6'));
// Upgrade only the original built-in hexagon geometry, preserving custom layouts.
const savedHex=state.layouts.find(l=>l.id==='hex4');
if(savedHex&&savedHex.seats.length===24&&savedHex.desks.length===4&&
  savedHex.seats.every((s,i)=>{
    const table=Math.floor(i/6),j=i%6;
    return s.id===`t${table+1}s${j+1}`&&s.x===(table%2+.5)*600+(j%3-1)*150&&
      s.y===(Math.floor(table/2)+.5)*400+(j<3?-102:102);
  }))state.layouts[state.layouts.indexOf(savedHex)]=structuredClone(window.SEAT_LAYOUTS.find(l=>l.id==='hex4'));
// Update only untouched original Rectangle X4 coordinates in saved browser data.
const savedRect=state.layouts.find(l=>l.id==='rect4');
if(savedRect&&savedRect.seats.length===32&&savedRect.desks.length===4&&
  savedRect.seats.every((seat,i)=>{
    const table=Math.floor(i/8),j=i%8;
    return seat.id===`t${table+1}s${j+1}`&&seat.x===(table%2+.5)*600+(j%4-1.5)*150&&
      seat.y===(Math.floor(table/2)+.5)*400+(j<4?-102:102);
  }))state.layouts[state.layouts.indexOf(savedRect)]=structuredClone(window.SEAT_LAYOUTS.find(l=>l.id==='rect4'));
save();
function roster(){return state.classes.find(c=>c.id===$('classSelect').value);}
function layout(){const l=state.layouts.find(l=>l.id===$('layoutSelect').value);return l?{...l,avoidance:SeatRules.avoidanceFor(roster(),l),distribution:SeatRules.distributionFor(roster(),l),blockedSeats:arrangements.get(JSON.stringify([roster()?.id,l.id]))?.blockedSeats||[]}:l;}
function arrangement(){const key=JSON.stringify([roster()?.id,layout()?.id]);if(!arrangements.has(key))arrangements.set(key,RosterData.freshArrangement(roster()));return arrangements.get(key);}
function allLimbo(a){return [...a.limbo,...(a.autoLimbo||[])];}
function options(){$('scrambleMode').value=ScrambleAnimations.normalize(state.scrambleMode);const c=$('classSelect'),l=$('layoutSelect');c.replaceChildren(new Option('Choose a class',''));state.classes.forEach(v=>c.add(new Option(v.name,v.id)));c.value=state.classId;l.replaceChildren(new Option('Choose a layout',''));state.layouts.forEach(v=>l.add(new Option(`${v.name} · ${v.seats.length} seats`,v.id)));l.value=state.defaultLayout;}
function position(el,p){const point=displayPoint(p);el.style.left=point.x/12+'%';el.style.top=point.y/8+'%';}
function render(){
  if(typeof cancelEmptyDrag==='function')cancelEmptyDrag();
  const c=roster(),l=layout(),a=arrangement(),limboIds=allLimbo(a),seatNumbers=l?SeatLogic.displaySeatNumbers(l):null,seating=$('mode').value==='Seating';selected=null;
  $('seating').hidden=false;$('placeholder').hidden=true;
  document.querySelector('.action').hidden=false;
  $('classInfo').textContent=c?`${c.name} · ${c.students.length} students`:'A fresh perspective for every class.';
  let reason=!c&&!l?'Import a class and choose a layout.':!c?'Import or select a class.':!l?'Choose a classroom layout.':!c.students.some(p=>!a.limbo.includes(p.id))?'All students are in limbo. Click a name to bring them back.':busy?'Finding a fresh place for everyone…':'';
  $('assign').textContent=a.assigned?'Scramble! 🤪':'↗  Assign Seats';
  $('assign').disabled=!!reason;$('assignWrapper').title=reason||'Randomly assign every active student to a different seat.';$('reason').textContent=reason||'A new seat. Every single time.';$('assignWrapper').setAttribute('aria-label',reason||'Assign seats');
  $('teacherSettings').disabled=!c||busy;
  $('expandRoom').disabled=busy;
  if(typeof refreshSavedSeating==='function')refreshSavedSeating();
  $('empty').hidden=!!l;$('board').classList.toggle('board-unconfigured',!l);$('desks').replaceChildren();$('groupPanels').replaceChildren();$('seats').replaceChildren();$('limbo').replaceChildren();
  if(l){for(const d of l.desks){const el=document.createElement('div');el.className='desk '+d.shape;el.textContent=d.label||'';position(el,d);el.style.width=d.width/12+'%';el.style.height=d.height/8+'%';$('desks').append(el);}l.seats.forEach((s,i)=>{const el=document.createElement('button');el.type='button';el.className='seat';el.dataset.seat=s.id;el.textContent=seatNumbers.get(s.id);el.setAttribute('aria-label',`Seat ${seatNumbers.get(s.id)}. Click to reserve Empty.`);el.title='Click to reserve this seat Empty';el.disabled=!c||Object.values(a.positions).includes(s.id)||(a.blockedSeats||[]).includes(s.id);el.onclick=()=>{if(typeof placeEmptySeat==='function')placeEmptySeat(s.id);};position(el,s);$('seats').append(el);});}
  if(c&&l&&(a.assigned||limboIds.length||Object.keys(a.positions).length)){for(const p of c.students){const limbo=limboIds.includes(p.id),temporary=(a.autoLimbo||[]).includes(p.id),s=l.seats.find(s=>s.id===a.positions[p.id]);if(!limbo&&!s)continue;const el=document.createElement('button');el.className='student';el.style.setProperty('--card-color',studentColor(c.id,p.id));el.dataset.student=p.id;const label=document.createElement('span');label.className='student-name';label.textContent=p.name;el.append(label);el.title=limbo?(temporary?'Temporary overflow: rotates on the next scramble. Click to return if a seat is free.':'Manually set aside: stays in Limbo until you return them. Click to return to a free seat.'):'Click to move to limbo; drag onto another name to swap';el.setAttribute('aria-label',`${p.name}, ${limbo?'in limbo':`seat ${seatNumbers.get(s.id)}`}`);if(s)position(el,s);el.onclick=()=>{if(!busy)toggleLimbo(p.id);};el.onkeydown=e=>{if(e.code==='Space'&&!limbo){e.preventDefault();if(busy)return;if(selected&&selected!==p.id){swap(selected,p.id);}else{selected=selected===p.id?null:p.id;document.querySelectorAll('.student').forEach(n=>n.classList.toggle('selected',n.dataset.student===selected));}}};if(!limbo)drag(el,p.id);(limbo?$('limbo'):$('seats')).append(el);
      if(temporary){
        const pin=document.createElement('button');pin.className='pin-limbo';pin.textContent='Keep in Limbo';
        pin.setAttribute('aria-label',`Keep ${p.name} in Limbo during scrambles`);pin.disabled=busy;
        pin.onclick=()=>{if(busy)return;a.autoLimbo=a.autoLimbo.filter(id=>id!==p.id);a.limbo.push(p.id);render();};
        const entry=document.createElement('div');entry.className='limbo-entry';entry.append(el,pin);$('limbo').append(entry);
      }
    }}
  if(typeof renderEmptySeats==='function')renderEmptySeats();
  updatePresentationGeometry();fitStudentNames();
  $('limboCount').textContent=limboIds.length;$('seatCount').textContent=l?`${Object.keys(a.positions).length} seated / ${l.seats.length-(a.blockedSeats||[]).length} available places${a.blockedSeats?.length?' · '+a.blockedSeats.length+' reserved Empty':''}`:'Your classroom, ready when you are.';
  if(typeof syncActivities==='function')syncActivities();
}
function focusStudent(id){
  const student=document.querySelector(`[data-student="${CSS.escape(id)}"]`);
  if(student?.getClientRects().length)student.focus({preventScroll:true});
  else $('assignWrapper').focus({preventScroll:true});
}
async function toggleLimbo(id){
  if(busy)return;
  const a=arrangement(),source=document.querySelector(`[data-student="${CSS.escape(id)}"]`);
  const from=source.getBoundingClientRect(),sourceStyle=getComputedStyle(source);
  const flight=source.cloneNode(true);
  // Render the destination immediately, then fly a viewport-positioned copy to it.
  // This works in both directions despite the room and limbo having different sizing.
  const appearance={font:sourceStyle.font,color:sourceStyle.color,background:sourceStyle.backgroundColor,
    border:sourceStyle.border,boxShadow:sourceStyle.boxShadow};
  if(allLimbo(a).includes(id)){
    const used=new Set(Object.values(a.positions));
    const preferred=new Set(SeatLogic.assignmentSeats(layout(),used.size+1));
    const free=layout().seats.filter(s=>!used.has(s.id)&&!(a.blockedSeats||[]).includes(s.id));
    if(!free.length)return notify('No free seats. Move someone to limbo first.');
    // Manual returns may override teacher rules; prefer a compatible seat when available.
    const valid=[...free];
    valid.sort((x,y)=>SeatRules.score(roster().students,layout(),{...a.positions,[id]:x.id})-SeatRules.score(roster().students,layout(),{...a.positions,[id]:y.id})||Number(preferred.has(y.id))-Number(preferred.has(x.id)));
    const seat=valid[0];

    a.limbo=a.limbo.filter(p=>p!==id);a.autoLimbo=(a.autoLimbo||[]).filter(p=>p!==id);a.positions[id]=seat.id;
    a.grouping=GroupState.addReturning(a.grouping,id,a.positions,layout());
  }else{a.limbo.push(id);delete a.positions[id];}
  $('roomStatus').textContent='';
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){render();focusStudent(id);return;}
  busy=true;render();document.body.classList.add('busy');
  const controls=[...document.querySelectorAll('.menu-shell input,.menu-shell select,.menu-shell button')];
  const disabled=controls.map(el=>el.disabled);controls.forEach(el=>el.disabled=true);
  const target=document.querySelector(`[data-student="${CSS.escape(id)}"]`);
  const hiddenDestination=classroomExpanded&&allLimbo(a).includes(id);
  const to=hiddenDestination?from:target.getBoundingClientRect(),targetStyle=getComputedStyle(target);
  const targetColor=targetStyle.color,targetBackground=targetStyle.backgroundColor;
  target.style.visibility='hidden';
  flight.removeAttribute('data-student');flight.removeAttribute('id');
  flight.setAttribute('aria-hidden','true');flight.tabIndex=-1;
  Object.assign(flight.style,appearance,{position:'fixed',left:'0',top:'0',margin:'0',
    width:from.width+'px',height:from.height+'px',transform:'none',translate:'none',
    pointerEvents:'none',zIndex:'100',minHeight:'0'});
  document.body.append(flight);
  const dx=to.left-from.left,dy=to.top-from.top;
  const distance=Math.hypot(dx,dy)||1;
  const bounce=Math.min(9,distance*.035);
  const frame=(x,y,width,height)=>({transform:`translate(${x}px, ${y}px)`,width:width+'px',height:height+'px'});
  try{
    if(hiddenDestination){
      // Limbo stays completely hidden in presentation mode: dismiss in place.
      await flight.animate([
        {transform:`translate(${from.left}px, ${from.top}px) scale(1)`,opacity:1,offset:0},
        {transform:`translate(${from.left}px, ${from.top-5}px) scale(1.04)`,opacity:1,offset:.25},
        {transform:`translate(${from.left}px, ${from.top-22}px) scale(.8)`,opacity:0,offset:1}
      ],{duration:260,easing:'ease-in-out',fill:'forwards'}).finished;
    }else await flight.animate([
      {...frame(from.left,from.top,from.width,from.height),offset:0,easing:'cubic-bezier(.22,.65,.3,1)',color:appearance.color,backgroundColor:appearance.background},
      {...frame(to.left+dx/distance*bounce,to.top+dy/distance*bounce,to.width,to.height),offset:.78,easing:'ease-in-out',color:targetColor,backgroundColor:targetBackground},
      {...frame(to.left-dx/distance*2,to.top-dy/distance*2,to.width,to.height),offset:.92,easing:'ease-out'},
      {...frame(to.left,to.top,to.width,to.height),offset:1}
    ],{duration:360,fill:'forwards'}).finished;
  }catch(error){if(error.name!=='AbortError')notify('Movement finished without animation.');}
  finally{
    flight.remove();target.style.visibility='';busy=false;document.body.classList.remove('busy');
    controls.forEach((el,i)=>el.disabled=disabled[i]);render();focusStudent(id);
  }
}
function swap(first,second){
  if($('mode').value==='Order'&&typeof swapOrder==='function')return swapOrder(first,second);
  const a=arrangement();if(!a.positions[first]||!a.positions[second])return;
  return moveStudent(first,a.positions[second]);
}
async function moveStudent(id,seatId,origins=null){
  if(busy||!layout().seats.some(s=>s.id===seatId))return;
  const a=arrangement();
  if((a.blockedSeats||[]).includes(seatId)){Object.assign(a,EmptySeats.swapStudent(a,id,seatId));render();focusStudent(id);return;}
  const before={...a.positions};
  const next=SeatLogic.moveToSeat(before,id,seatId);
  const other=Object.keys(before).find(other=>other!==id&&before[other]===seatId),swapped=!!other;
  const starts=origins||new Map([...$('seats').querySelectorAll('.student')].map(el=>[el.dataset.student,el.getBoundingClientRect()]));
  a.positions=next;if(other)a.grouping=GroupState.exchange(a.grouping,id,other);
  busy=true;document.body.classList.add('busy');render();
  document.querySelectorAll('.menu-shell input,.menu-shell select,.menu-shell button').forEach(el=>el.disabled=true);
  try{
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      await Promise.all([...$('seats').querySelectorAll('.student')].map(el=>{
        const from=starts.get(el.dataset.student),to=el.getBoundingClientRect();if(!from)return;
        const dx=from.left-to.left,dy=from.top-to.top;if(Math.hypot(dx,dy)<1)return;
        el.style.zIndex='5';
        return el.animate([
          {translate:`${dx}px ${dy}px`,offset:0,easing:'cubic-bezier(.2,.7,.25,1)'},
          {translate:`${-dx*.025}px ${-dy*.025}px`,offset:.82,easing:'ease-out'},
          {translate:'0 0',offset:1}
        ],{duration:340}).finished.catch(()=>{});
      }));
    }
  }finally{
    busy=false;document.body.classList.remove('busy');
    document.querySelectorAll('.menu-shell input,.menu-shell select,.menu-shell button').forEach(el=>el.disabled=false);
    $('roomStatus').textContent='';render();focusStudent(id);
  }
  if(before[id]!==seatId)notify(swapped?'Seats swapped.':'Moved to the empty seat.');
}
function drag(el,id){
  el.onpointerdown=e=>{
    if(busy||e.button!==0||document.body.classList.contains('spin-running'))return;
    const x=e.clientX,y=e.clientY;let moved=false,highlight=null;
    el.setPointerCapture(e.pointerId);
    const clearHighlight=()=>{highlight?.classList.remove('drop-target');highlight=null;};
    const targetAt=(x,y)=>{
      el.style.pointerEvents='none';
      const target=document.elementFromPoint(x,y)?.closest('#seats [data-student], #seats [data-seat]');
      el.style.pointerEvents='';return target;
    };
    el.onpointermove=ev=>{
      if(Math.hypot(ev.clientX-x,ev.clientY-y)>6)moved=true;
      if(moved){
        el.classList.add('dragging');el.style.translate=`${ev.clientX-x}px ${ev.clientY-y}px`;
        clearHighlight();highlight=targetAt(ev.clientX,ev.clientY);highlight?.classList.add('drop-target');
      }
    };
    el.onpointerup=ev=>{
      el.onpointermove=null;el.onpointerup=null;clearHighlight();
      if(!moved)return;
      el.onclick=null;
      const target=targetAt(ev.clientX,ev.clientY);
      if($('mode').value==='Order'){
        const origins=new Map([...$('seats').querySelectorAll('.student')].map(card=>[card.dataset.student,card.getBoundingClientRect()]));
        el.classList.remove('dragging');el.style.translate='';
        return swapOrder(id,target?.dataset.student,origins);
      }
      const seatId=target?.dataset.seat||arrangement().positions[target?.dataset.student]||arrangement().positions[id];
      const origins=new Map([...$('seats').querySelectorAll('.student')].map(card=>[card.dataset.student,card.getBoundingClientRect()]));
      el.classList.remove('dragging');el.style.translate='';
      moveStudent(id,seatId,origins);
    };
    el.onpointercancel=()=>{clearHighlight();render();};
  };
}

$('assign').onclick=async()=>{
  if($('mode').value!=='Seating')return runActivity();
  if(busy||!roster()||!layout())return;const a=arrangement(),l=layout(),c=roster();
  busy=true;document.body.classList.add('busy');render();document.querySelectorAll('.menu-shell input,.menu-shell select,.menu-shell button').forEach(el=>el.disabled=true);
  try{
    // Paint the disabled state before the seating search can occupy the main thread.
    await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
    let next,overflow;
    try{const result=SeatRules.solveWithOverflow(c.students.filter(p=>!a.limbo.includes(p.id)),l,a.positions,a.autoLimbo||[]);next=result.positions;overflow=result.overflow;$('roomStatus').textContent='';teacherIssues.delete(c.id);}catch(e){seatingProblem(e.message);return;}
    const previous={...a.positions};a.positions=next;a.autoLimbo=overflow;a.assigned=true;delete a.grouping;render();
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const animation=ScrambleAnimations.choose(state.scrambleMode,lastScrambleAnimation);lastScrambleAnimation=animation;
      const box=$('board').getBoundingClientRect(),cards=SeatLogic.shuffle([...$('seats').querySelectorAll('.student')]);
      const motions=cards.map((el,index)=>{
        const id=el.dataset.student,target=displayPoint(l.seats.find(s=>s.id===next[id]));
        const from=displayPoint(l.seats.find(s=>s.id===previous[id])||{x:600,y:400});
        return {el,from,target,plan:ScrambleAnimations.plan(animation,from,target,index,cards.length)};
      });
      const effect=!cards.length?null:animation==='explosion'?ScrambleExplosion.start($('board')):
        animation==='teleport'?ScrambleTeleport.start($('board'),motions):
        ScrambleFantasy.modes.includes(animation)?ScrambleFantasy.start($('board'),motions,animation):null;
      try{
      await Promise.all(motions.map(({el,target,plan})=>
        el.animate(ScrambleAnimations.keyframes(plan.points,target,box),{duration:plan.duration,easing:plan.easing}).finished.catch(()=>{})
      ));
      await effect?.finished;
      }finally{effect?.cancel();}
    }
    notify(overflow.length?`${overflow.length} temporarily in Limbo; they rotate back on the next scramble.`:'Drag names to swap, or click to set aside.');}finally{busy=false;document.body.classList.remove('busy');document.querySelectorAll('.menu-shell input,.menu-shell select,.menu-shell button').forEach(el=>el.disabled=false);render();}
};
$('scrambleMode').onchange=()=>{state.scrambleMode=ScrambleAnimations.normalize($('scrambleMode').value);save();};
$('classSelect').onchange=()=>{state.classId=$('classSelect').value;$('mode').value='Seating';$('roomStatus').textContent='';save();render();};$('layoutSelect').onchange=render;$('mode').onchange=render;$('back').onclick=()=>{$('mode').value='Seating';render();};

async function readFile(file){if(file.size>2*1024*1024)throw Error('Please use files smaller than 2 MB.');return file.text();}
function importRosters(imported){
  const updated=structuredClone(state.classes);let selectedId=state.classId;
  for(const incoming of imported){
    const matches=updated.filter(c=>RosterData.key(c.name)===RosterData.key(incoming.name));
    if(matches.length>1)throw Error(`More than one existing class matches ${incoming.name}. Remove the unwanted class before reimporting.`);
    if(matches.length){const i=updated.indexOf(matches[0]);updated[i]=RosterData.merge(matches[0],incoming);selectedId=updated[i].id;}
    else{updated.push(incoming);selectedId=incoming.id;}
  }
  if(updated.length>100)throw Error('Maximum 100 classes. Remove a class before importing.');
  const before=state;state={...state,classes:updated,classId:selectedId};
  if(!save()){state=before;return false;}
  arrangements.clear();const lid=$('layoutSelect').value;options();$('layoutSelect').value=lid;render();
  notify('Rosters imported. Matching classes updated; existing student IDs and teacher rules preserved.');return true;
}
$('rosterInput').onchange=async e=>{
  try{
    if(!e.target.files.length)return;
    const imported=await Promise.all([...e.target.files].map(async f=>SeatLogic.parseRoster(await readFile(f),f.name.replace(/\.txt$/i,''))));
    importRosters(imported);
  }catch(error){notify(error.message);}finally{e.target.value='';}
};
$('layoutInput').onchange=async e=>{try{if(!e.target.files.length)return;const imported=SeatLogic.validateLayouts(JSON.parse(await readFile(e.target.files[0])));const merged=new Map(state.layouts.map(l=>[l.id,l]));imported.forEach(l=>merged.set(l.id,l));const layouts=SeatLogic.validateLayouts([...merged.values()]);state.layouts=layouts;arrangements.clear();options();$('layoutSelect').value=imported[0].id;render();if(save())notify('Layouts imported. Matching layout IDs were updated.');}catch(e){notify(e.message);}finally{e.target.value='';}};
$('export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='seat-scramble-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);notify('Backup exported, including private teacher settings.');};
$('backupInput').onchange=async e=>{try{if(!e.target.files.length)return;const restored=validateBackup(JSON.parse(await readFile(e.target.files[0])));if(!confirm('Replace saved classes and layouts with this backup?'))return;state=restored;arrangements.clear();options();render();if(save())notify('Backup restored.');}catch(e){notify(e.message);}finally{e.target.value='';}};
function demo(){let c=state.classes.find(c=>c.name==='Sample class');if(!c){c=SeatLogic.parseRoster('Alex\nAmelia\nArjun\nAvery\nBen\nChloe\nDaniel\nElla\nEthan\nFatima\nGrace\nHana\nIsaac\nJasmine\nKai\nLeo\nMaya\nNoah\nOliver\nPriya\nRuby\nSam\nSofia\nZoe','Sample class');state.classes.push(c);}state.classId=c.id;options();$('layoutSelect').value=state.defaultLayout||'hex4';render();save();$('files').open=false;}
$('demo').onclick=demo;$('startDemo').onclick=demo;
$('remove').onclick=()=>{const c=roster();if(!c)return notify('Select a class first.');if(!confirm(`Remove ${c.name} and its saved seating arrangements from this browser?`))return;state.classes=state.classes.filter(p=>p.id!==c.id);state.savedSeating=state.savedSeating.filter(s=>s.classId!==c.id);state.classId='';arrangements.clear();const lid=$('layoutSelect').value;options();$('layoutSelect').value=lid;render();save();};
options();render();
