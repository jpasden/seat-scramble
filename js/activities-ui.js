'use strict';
const activityCounts={Groups:2,Spinner:1};
let spinner=null,spinnerTimer=null,activityContext='';
let orderedIds=null,orderContext='';
const spinEffects=new Set();
function positionSignature(){return JSON.stringify(Object.entries(arrangement().positions).sort(([a],[b])=>a.localeCompare(b)));}
function modeContext(){return JSON.stringify([$('mode').value,roster()?.id,layout()?.id,positionSignature()]);}
function orderScope(){return JSON.stringify([roster()?.id,layout()?.id]);}
const orderPoint=SeatActivities.orderPoint;
function paintOrderCards(){
  if($('mode').value!=='Order'||!orderedIds||orderContext!==orderScope())return;
  const rows=Math.ceil(orderedIds.length/4);
  $('seats').querySelectorAll('.order-number').forEach(node=>node.remove());
  orderedIds.forEach((id,index)=>{
    const card=[...$('seats').querySelectorAll('.student')].find(el=>el.dataset.student===id);if(!card)return;
    position(card,orderPoint(index,orderedIds.length));card.style.height=Math.min(6.7,90/rows)+'%';
    card.classList.add('order-card');
    const badge=document.createElement('span');badge.className='order-number';badge.textContent=String(index+1);
    badge.setAttribute('aria-hidden','true');position(badge,{x:orderPoint(index,orderedIds.length).x-156,y:orderPoint(index,orderedIds.length).y});
    card.setAttribute('aria-label',`${index+1}. ${roster().students.find(p=>p.id===id)?.name||''}`);
    $('seats').append(card,badge);
  });
}
function stopSpin(){
  if(spinnerTimer!==null)clearTimeout(spinnerTimer);spinnerTimer=null;spinner=null;
  document.body.classList.remove('spin-running','spin-reveal');
  for(const effect of spinEffects){effect.animation.cancel();effect.node.remove();}spinEffects.clear();
  $('board').querySelectorAll('.spin-burst').forEach(node=>node.remove());
}
function groupColor(index){
  // DVNR pastels for the first eleven groups; distinct numbers remain the primary key.
  return CARD_COLORS[index]||`hsl(${(index*137.508)%360} 65% 80%)`;
}
function paintGroupCards(){
  const a=arrangement(),grouping=$('mode').value==='Groups'?a.grouping:null;
  const clustered=!!grouping&&roster()?.keepSeatsWhenGrouping===false;
  document.body.classList.toggle('group-clustered',clustered);
  $('seats').querySelectorAll('.seat,.empty-card').forEach(el=>el.inert=clustered);
  const panels=$('groupPanels');panels.replaceChildren();
  if(!clustered){$('board').style.minHeight='';return;}
  const count=grouping.groups.length,mobile=matchMedia('(max-width:650px)').matches;
  const columns=mobile?(count===1?1:2):count===1?1:count<=2?2:count<=6?3:4,rows=Math.ceil(count/columns);
  $('board').style.minHeight=mobile?`${rows*260}px`:'';
  grouping.groups.forEach((group,i)=>{
    const members=group.filter(id=>a.positions[id]);
    const panel=document.createElement('div');panel.className='group-panel';
    panel.style.left=(i%columns*100/columns+.6)+'%';panel.style.top=(Math.floor(i/columns)*100/rows+1)+'%';
    panel.style.width=(100/columns-1.2)+'%';panel.style.height=(100/rows-2)+'%';
    panel.style.setProperty('--group-color',groupColor(i));
    const title=document.createElement('div');title.className='group-title';
    const label=document.createElement('strong');label.textContent=`Group ${i+1}`;
    title.append(label,` (${members.length})`);panel.append(title);panels.append(panel);
    members.forEach((id,index)=>{
      const card=[...$('seats').querySelectorAll('.student')].find(el=>el.dataset.student===id);
      if(!card)return;
      position(card,GroupState.point(i,index,count,members.length,columns));card.classList.add('group-card');
      card.title='Drag onto another name to exchange groups; click to move to Limbo';
    });
  });
}
function paintActivityCards(){
  const a=arrangement(),mode=$('mode').value;
  const grouping=mode==='Groups'?a.grouping:null;
  const clustered=!!grouping&&roster()?.keepSeatsWhenGrouping===false;
  const membership=GroupState.membership(grouping);
  $('seats').querySelectorAll('.student').forEach(card=>{
    const id=card.dataset.student;card.dataset.baseAriaLabel ||= card.getAttribute('aria-label');card.setAttribute('aria-label',card.dataset.baseAriaLabel);card.classList.remove('spin-dim','spin-lit','spin-winner','spin-trail-near','spin-trail-far','grouped');
    card.querySelector('.group-number,.order-number')?.remove();
    card.style.setProperty('--card-color',studentColor(roster().id,id));
    if(membership.has(id)){
      const index=membership.get(id),label=clustered?roster().students.find(p=>p.id===id)?.name:card.dataset.baseAriaLabel;
      card.setAttribute('aria-label',`${label}, group ${index+1}`);card.classList.add('grouped');card.style.setProperty('--card-color',groupColor(index));
      const badge=document.createElement('span');badge.className='group-number';badge.textContent=index+1;badge.setAttribute('aria-label',`Group ${index+1}`);card.append(badge);
    }
    if(mode==='Spinner'&&spinner){
      card.classList.add('spin-dim');
      if(spinner.running&&spinner.lit===id)card.classList.add('spin-lit');
      else if(spinner.running&&spinner.trail[0]===id)card.classList.add('spin-trail-near');
      else if(spinner.running&&spinner.trail[1]===id)card.classList.add('spin-trail-far');
      if(!spinner.running&&spinner.winners.includes(id)){card.classList.add('spin-winner');card.setAttribute('aria-label',`${card.dataset.baseAriaLabel}, selected`);}
    }
  });
  const legend=$('groupLegend');legend.replaceChildren();legend.hidden=!grouping;
  if(grouping)grouping.groups.forEach((members,i)=>{
    const item=document.createElement('span');item.style.setProperty('--group-color',groupColor(i));
    const label=document.createElement('strong');label.textContent=`Group ${i+1}`;
    item.append(label,` (${members.filter(id=>a.positions[id]).length})`);legend.append(item);
  });
  paintOrderCards();
  paintGroupCards();
}
function syncActivities(){
  const context=modeContext();
  if(context!==activityContext){stopSpin();activityContext=context;}
  if(orderContext!==orderScope())orderedIds=null;
  else if(orderedIds)orderedIds=SeatActivities.reconcileOrder(orderedIds,Object.keys(arrangement().positions));
  const mode=$('mode').value,a=arrangement(),count=Object.keys(a.positions).length;
  document.body.dataset.mode=mode;
  document.querySelectorAll('[data-mode-tab]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.modeTab===mode)));
  document.body.classList.toggle('order-ready',mode==='Order'&&!!orderedIds);
  $('activityCountLabel').hidden=mode==='Seating'||mode==='Order';
  if(mode!=='Seating'){
    const select=$('activityCount');select.replaceChildren();
    if(mode!=='Order')for(let i=mode==='Groups'?2:1;i<=(mode==='Groups'?12:10);i++){
      const option=new Option(String(i),String(i));if(mode==='Spinner'&&i>count)option.disabled=true;select.add(option);
    }
    select.value=String(activityCounts[mode]||'');select.disabled=busy||!!spinner?.running;
    const caption=mode==='Groups'?'Students per group':'Students to select';
    $('activityCountCaption').textContent=caption;select.setAttribute('aria-label',caption);
    $('assign').textContent=mode==='Groups'?'Group!':mode==='Spinner'?'Spin!':'Order!';
    const reason=!a.assigned||!count?'Assign seats in Seating mode first.':mode==='Spinner'&&activityCounts.Spinner>count?`Only ${count} students are seated. Choose a smaller number.`:busy?'Arranging groups…':'';
    $('assign').disabled=!!reason;$('reason').textContent=reason||(mode==='Groups'?'Nearby seats. Matching colors.':mode==='Spinner'?'A three-second spin. Who will it be?':'Shuffle names into a numbered list.');
    $('assignWrapper').title=reason||$('reason').textContent;$('assignWrapper').setAttribute('aria-label',reason||$('assign').textContent);
  }
  paintActivityCards();fitStudentNames();
}
$('activityCount').onchange=()=>{
  activityCounts[$('mode').value]=Number($('activityCount').value);syncActivities();
};
$('mode').onchange=()=>{stopSpin();orderedIds=null;orderContext='';document.body.classList.remove('order-ready','order-running');$('roomStatus').textContent='';render();};
document.querySelectorAll('[data-mode-tab]').forEach(button=>button.onclick=()=>{
  if(busy||$('mode').value===button.dataset.modeTab)return;
  $('mode').value=button.dataset.modeTab;
  $('mode').dispatchEvent(new Event('change',{bubbles:true}));
});
function setGroupBusy(value){
  busy=value;document.body.classList.toggle('busy',value);
  document.querySelectorAll('.menu-shell input,.menu-shell select,.menu-shell button').forEach(el=>el.disabled=value);
  render();
}
async function runActivity(){
  if(busy||!arrangement().assigned||!Object.keys(arrangement().positions).length)return;
  if($('mode').value==='Spinner')return runSpin();
  if($('mode').value==='Order')return runOrder();
  if($('mode').value!=='Groups')return;
  stopSpin();const a=arrangement(),l=layout(),c=roster(),before={...a.positions};
  setGroupBusy(true);
  try{
    // Let the button state paint before the bounded grouping search.
    await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
    const previous=GroupState.reusable(a.grouping,before,activityCounts.Groups)?a.grouping.groups:undefined;
    const result=SeatActivities.group(c.students,l,before,activityCounts.Groups,{previousGroups:previous});
    a.positions=result.positions;a.grouping={groups:result.groups,size:activityCounts.Groups};render();
    if(!result.regrouped&&c.keepSeatsWhenGrouping!==false&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const box=$('board').getBoundingClientRect();
      await Promise.all([...$('seats').querySelectorAll('.student')].map(card=>{
        const id=card.dataset.student,from=displayPoint(l.seats.find(s=>s.id===before[id])),to=displayPoint(l.seats.find(s=>s.id===a.positions[id]));
        return card.animate([{translate:`${(from.x-to.x)/1200*box.width}px ${(from.y-to.y)/800*box.height}px`},{translate:'0 0'}],{duration:380,easing:'cubic-bezier(.2,.8,.25,1)'}).finished;
      }));
    }
    const sizes=result.groups.map(g=>g.length).join(', ');
    $('roomStatus').textContent=`${result.groups.length} groups · sizes: ${sizes}${result.regrouped?(result.changed?' · New groups; seats unchanged.':' · No different nearby grouping found; seats unchanged.'):''}`;
  }catch(error){seatingProblem(error.message);}finally{setGroupBusy(false);}
}
async function runOrder(){
  const ids=Object.keys(arrangement().positions),previous=orderedIds,previousContext=orderContext;
  let next=SeatLogic.shuffle(ids);
  if(ids.length>1&&previous&&next.every((id,i)=>id===previous[i]))next=[...next.slice(1),next[0]];
  const starts=new Map(ids.map(id=>[id,previous&&previousContext===orderScope()?orderPoint(previous.indexOf(id),ids.length):displayPoint(layout().seats.find(s=>s.id===arrangement().positions[id]))]));
  orderedIds=null;orderContext='';document.body.classList.remove('order-ready');document.body.classList.add('order-running','busy');
  $('seats').querySelectorAll('.order-number').forEach(node=>node.remove());
  busy=true;$('assign').disabled=true;document.querySelectorAll('.menu-shell input,.menu-shell select,.menu-shell button').forEach(el=>el.disabled=true);
  try{
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const animation=ScrambleAnimations.choose(state.scrambleMode,lastScrambleAnimation);lastScrambleAnimation=animation;
      const box=$('board').getBoundingClientRect(),cards=SeatLogic.shuffle([...$('seats').querySelectorAll('.student')]);
      const motions=cards.map((el,index)=>{
        const target=orderPoint(next.indexOf(el.dataset.student),ids.length),from=starts.get(el.dataset.student);
        el.style.left=target.x/12+'%';el.style.top=target.y/8+'%';el.style.height=Math.min(6.7,90/Math.ceil(ids.length/4))+'%';el.classList.add('order-card');
        return {el,from,target,plan:ScrambleAnimations.plan(animation,from,target,index,cards.length)};
      });
      const effect=animation==='explosion'?ScrambleExplosion.start($('board')):
        animation==='teleport'?ScrambleTeleport.start($('board'),motions):
        ScrambleFantasy.modes.includes(animation)?ScrambleFantasy.start($('board'),motions,animation):null;
      try{
        await Promise.all(motions.map(({el,target,plan})=>
          el.animate(ScrambleAnimations.keyframes(plan.points,target,box),{duration:plan.duration,easing:plan.easing}).finished.catch(()=>{})));
        await effect?.finished;
      }finally{effect?.cancel();}
    }
    orderedIds=next;orderContext=orderScope();$('roomStatus').textContent=`${next.length} students in random order.`;
  }finally{
    busy=false;document.body.classList.remove('busy','order-running');
    document.querySelectorAll('.menu-shell input,.menu-shell select,.menu-shell button').forEach(el=>el.disabled=false);render();
  }
}
async function swapOrder(first,second,origins=null){
  if(busy||!orderedIds||orderContext!==orderScope())return;
  if(!second||first===second){render();return;}
  if(!orderedIds.includes(first)||!orderedIds.includes(second))return;
  const starts=origins||new Map([...$('seats').querySelectorAll('.student')].map(el=>[el.dataset.student,el.getBoundingClientRect()]));
  orderedIds=SeatActivities.exchangeOrder(orderedIds,first,second);
  busy=true;document.body.classList.add('busy');render();
  const controls=[...document.querySelectorAll('.menu-shell input,.menu-shell select,.menu-shell button')];
  controls.forEach(el=>el.disabled=true);
  try{
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      await Promise.all([...$('seats').querySelectorAll('.student')].map(el=>{
        const from=starts.get(el.dataset.student),to=el.getBoundingClientRect();if(!from)return;
        const dx=from.left-to.left,dy=from.top-to.top;if(Math.hypot(dx,dy)<1)return;
        return el.animate([{translate:`${dx}px ${dy}px`},{translate:'0 0'}],{duration:300,easing:'cubic-bezier(.2,.8,.25,1)'}).finished.catch(()=>{});
      }));
    }
  }finally{
    busy=false;document.body.classList.remove('busy');controls.forEach(el=>el.disabled=false);
    render();focusStudent(first);
  }
}
function celebrateWinners(ids){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const board=$('board'),bounds=board.getBoundingClientRect();
  for(const id of ids){
    const card=board.querySelector(`[data-student="${CSS.escape(id)}"]`);if(!card)continue;
    const rect=card.getBoundingClientRect();
    const x=(rect.left+rect.width/2-bounds.left)/bounds.width*100;
    const y=(rect.top+rect.height/2-bounds.top)/bounds.height*100;
    for(let i=0;i<14;i++){
      const particle=document.createElement('span');particle.className='spin-burst';particle.setAttribute('aria-hidden','true');
      particle.style.left=x+'%';particle.style.top=y+'%';particle.style.background=['#f6ba33','#e75a87','#4f9de8','#52bd9c','#a47ce8'][i%5];
      const angle=2*Math.PI*i/14,reach=45+Math.random()*65;
      board.append(particle);
      const animation=particle.animate([
        {transform:'translate(-50%, -50%) scale(.2)',opacity:0},
        {transform:`translate(calc(-50% + ${Math.cos(angle)*reach*.65}px), calc(-50% + ${Math.sin(angle)*reach*.65}px)) rotate(${i*35}deg) scale(1)`,opacity:1,offset:.25},
        {transform:`translate(calc(-50% + ${Math.cos(angle)*reach}px), calc(-50% + ${Math.sin(angle)*reach+35}px)) rotate(${i*70}deg) scale(.5)`,opacity:0}
      ],{duration:800+Math.random()*350,easing:'cubic-bezier(.15,.6,.3,1)'});
      const effect={node:particle,animation};spinEffects.add(effect);
      animation.finished.catch(()=>{}).finally(()=>{particle.remove();spinEffects.delete(effect);});
    }
  }
}
function runSpin(){
  stopSpin();const ids=Object.keys(arrangement().positions);let plan;
  try{plan=SeatActivities.spinPlan(ids,activityCounts.Spinner);}catch(error){$('roomStatus').textContent=error.message;return;}
  const context=modeContext();activityContext=context;
  spinner={running:true,lit:null,trail:[],winners:plan.winners};
  const thisSpin=spinner;$('activityCount').disabled=true;document.body.classList.add('spin-running');$('roomStatus').textContent='Spinning…';paintActivityCards();
  function finish(){
    if(spinner!==thisSpin)return;
    spinner.running=false;spinner.lit=null;spinnerTimer=null;$('activityCount').disabled=false;document.body.classList.remove('spin-running');document.body.classList.add('spin-reveal');paintActivityCards();celebrateWinners(plan.winners);
    const people=new Map(roster().students.map(p=>[p.id,p.name]));$('roomStatus').textContent=`Selected: ${plan.winners.map(id=>people.get(id)).join(', ')}`;
  }
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){finish();return;}
  const start=performance.now();let index=0;
  function tick(){
    if(spinner!==thisSpin||modeContext()!==context){stopSpin();return;}
    const frame=plan.frames[index++];if(spinner.lit)spinner.trail=[spinner.lit,...spinner.trail].slice(0,2);spinner.lit=frame.id;paintActivityCards();
    if(index===plan.frames.length){finish();return;}
    spinnerTimer=setTimeout(tick,Math.max(0,plan.frames[index].at-(performance.now()-start)));
  }
  tick();
}
syncActivities();
