'use strict';
let activeEmptyDrag=null;
function cancelEmptyDrag(){activeEmptyDrag?.();}
function emptyInteractionBlocked(){return busy||$('mode').value==='Order'||document.body.classList.contains('group-clustered')||document.body.classList.contains('spin-running');}
function renderEmptySeats(){
  const l=layout(),a=arrangement(),seatNumbers=l?SeatLogic.displaySeatNumbers(l):null;
  $('emptySupply').disabled=!l||!roster()||busy||$('mode').value==='Order';
  if(!l)return;
  for(const id of a.blockedSeats||[]){
    const seat=l.seats.find(s=>s.id===id);if(!seat)continue;
    const card=document.createElement('button');card.className='empty-card';card.dataset.seat=id;card.textContent='Empty';
    card.setAttribute('aria-label',`Reserved Empty seat ${seatNumbers.get(seat.id)}. Click to release.`);
    card.title='Drag to move or swap with a student. Click to release this seat.';
    position(card,seat);card.onclick=()=>{if(!card.suppressClick)releaseEmptySeat(card,id);};
    bindEmptyDrag(card,id);$('seats').append(card);
  }
}
function bindEmptyDrag(card,source=null){
  // Native text/button dragging must not compete with the pointer-based drag.
  card.draggable=false;card.ondragstart=event=>event.preventDefault();
  card.onpointerdown=event=>{
    if(event.button!==0||event.isPrimary===false||emptyInteractionBlocked()||!layout()||!roster())return;
    cancelEmptyDrag();event.preventDefault();
    const start=card.getBoundingClientRect(),x=event.clientX,y=event.clientY,pointerId=event.pointerId;
    let flight=null,target=null,moved=false,finished=false;
    card.suppressClick=false;
    const clear=()=>{target?.classList.remove('drop-target');target=null;};
    const hit=(x,y)=>document.elementFromPoint(x,y)?.closest('#seats [data-student],#seats [data-seat]');
    const cleanup=()=>{
      if(finished)return;finished=true;
      clear();flight?.remove();card.classList.remove('dragging');card.style.opacity='';
      window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);
      window.removeEventListener('pointercancel',cancelPointer);window.removeEventListener('blur',cancel);
      document.removeEventListener('visibilitychange',visibility);
      card.removeEventListener('lostpointercapture',cancelPointer);
      if(activeEmptyDrag===cancel)activeEmptyDrag=null;
      if(card.hasPointerCapture(pointerId))card.releasePointerCapture(pointerId);
    };
    const cancel=()=>{card.suppressClick=moved;cleanup();};
    const cancelPointer=e=>{if(e.pointerId===pointerId)cancel();};
    const visibility=()=>{if(document.hidden)cancel();};
    const move=e=>{
      if(e.pointerId!==pointerId||finished)return;
      // Recover even if a browser missed the release while outside the window.
      if(e.buttons===0){cancel();return;}
      e.preventDefault();
      if(!moved&&Math.hypot(e.clientX-x,e.clientY-y)<=6)return;
      moved=true;card.classList.add('dragging');
      if(!flight){
        flight=card.cloneNode(true);flight.removeAttribute('id');flight.removeAttribute('data-seat');flight.classList.remove('dragging');flight.classList.add('empty-drag-preview');flight.tabIndex=-1;flight.setAttribute('aria-hidden','true');
        Object.assign(flight.style,{position:'fixed',left:start.left+'px',top:start.top+'px',width:start.width+'px',height:start.height+'px',font:getComputedStyle(card).font,transform:'none',pointerEvents:'none',zIndex:100});
        document.body.append(flight);if(source!==null)card.style.opacity='.25';
      }
      flight.style.translate=`${e.clientX-x}px ${e.clientY-y}px`;clear();target=hit(e.clientX,e.clientY);target?.classList.add('drop-target');
    };
    const up=e=>{
      if(e.pointerId!==pointerId||finished)return;
      try{
        const drop=hit(e.clientX,e.clientY),seatId=drop?.dataset.seat||arrangement().positions[drop?.dataset.student];
        cleanup();card.suppressClick=moved;
        if(!moved||!seatId)return;
        const a=arrangement();Object.assign(a,EmptySeats.place(a,layout(),seatId,source));
        $('roomStatus').textContent='';render();notify('Seat reserved Empty. Drag another Empty from Limbo to reserve more seats.');
      }finally{cleanup();}
    };
    activeEmptyDrag=cancel;
    window.addEventListener('pointermove',move,{passive:false});window.addEventListener('pointerup',up);
    window.addEventListener('pointercancel',cancelPointer);window.addEventListener('blur',cancel);
    document.addEventListener('visibilitychange',visibility);card.addEventListener('lostpointercapture',cancelPointer);
    try{card.setPointerCapture(pointerId);}catch(error){cancel();}
  };
}
async function placeEmptySeat(id){
  const a=arrangement(),l=layout();
  if(emptyInteractionBlocked()||!l||!roster()||!l.seats.some(seat=>seat.id===id)||
    (a.blockedSeats||[]).includes(id)||Object.values(a.positions).includes(id))return;
  const source=$('emptySupply').getBoundingClientRect();
  Object.assign(a,EmptySeats.place(a,l,id));
  busy=true;render();
  const card=[...$('seats').querySelectorAll('.empty-card')].find(el=>el.dataset.seat===id);
  try{
    if(card&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const target=card.getBoundingClientRect();
      if(classroomExpanded){
        await card.animate([{opacity:0,scale:'.65'},{opacity:1,scale:'1'}],{duration:360,easing:'cubic-bezier(.2,.8,.25,1)'}).finished.catch(()=>{});
      }else{
        const flight=card.cloneNode(true);flight.removeAttribute('data-seat');flight.tabIndex=-1;
        flight.setAttribute('aria-hidden','true');
        Object.assign(flight.style,{position:'fixed',left:source.left+'px',top:source.top+'px',width:source.width+'px',height:source.height+'px',transform:'none',pointerEvents:'none',zIndex:100});
        document.body.append(flight);card.style.visibility='hidden';
        try{await flight.animate([{translate:'0 0',opacity:.8},{translate:`${target.left-source.left}px ${target.top-source.top}px`,width:target.width+'px',height:target.height+'px',opacity:1}],{duration:360,easing:'cubic-bezier(.2,.8,.25,1)',fill:'forwards'}).finished.catch(()=>{});}finally{flight.remove();card.style.visibility='';}
      }
    }
  }finally{busy=false;render();const placed=[...$('seats').querySelectorAll('.empty-card')].find(el=>el.dataset.seat===id);placed?.focus({preventScroll:true});notify('Seat reserved Empty. Click it to return Empty to Limbo.');}
}
async function releaseEmptySeat(card,id){
  if(emptyInteractionBlocked())return;
  const from=card.getBoundingClientRect(),to=$('emptySupply').getBoundingClientRect(),flight=card.cloneNode(true);
  Object.assign(arrangement(),EmptySeats.release(arrangement(),id));
  busy=true;render();
  try{
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      flight.removeAttribute('data-seat');flight.tabIndex=-1;flight.setAttribute('aria-hidden','true');
      Object.assign(flight.style,{position:'fixed',left:from.left+'px',top:from.top+'px',width:from.width+'px',height:from.height+'px',transform:'none',pointerEvents:'none',zIndex:100});document.body.append(flight);
      await flight.animate(classroomExpanded?[
        {translate:'0 0',opacity:1},{translate:'0 -24px',opacity:0}
      ]:[{translate:'0 0',opacity:1},{translate:`${to.left-from.left}px ${to.top-from.top}px`,width:to.width+'px',height:to.height+'px',opacity:.3}],{duration:360,easing:'cubic-bezier(.2,.8,.25,1)',fill:'forwards'}).finished.catch(()=>{});
    }
  }finally{flight.remove();busy=false;render();(classroomExpanded?$('assignWrapper'):$('emptySupply')).focus({preventScroll:true});notify('Empty returned to Limbo. The seat is available again.');}
}
bindEmptyDrag($('emptySupply'));
render();
