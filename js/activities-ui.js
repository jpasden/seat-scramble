'use strict';
const activityCounts={Groups:2,Spinner:1};
let spinner=null,spinnerTimer=null,activityContext='';
const spinEffects=new Set();
function positionSignature(){return JSON.stringify(Object.entries(arrangement().positions).sort(([a],[b])=>a.localeCompare(b)));}
function modeContext(){return JSON.stringify([$('mode').value,roster()?.id,layout()?.id,positionSignature()]);}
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
function paintActivityCards(){
  const a=arrangement(),mode=$('mode').value;
  const grouping=mode==='Groups'&&a.grouping?.signature===positionSignature()?a.grouping:null;
  const membership=new Map((grouping?.groups||[]).flatMap((members,i)=>members.map(id=>[id,i])));
  $('seats').querySelectorAll('.student').forEach(card=>{
    const id=card.dataset.student;card.dataset.baseAriaLabel ||= card.getAttribute('aria-label');card.setAttribute('aria-label',card.dataset.baseAriaLabel);card.classList.remove('spin-dim','spin-lit','spin-winner','spin-trail-near','spin-trail-far','grouped');
    card.querySelector('.group-number')?.remove();
    card.style.setProperty('--card-color',studentColor(roster().id,id));
    if(membership.has(id)){
      const index=membership.get(id);card.setAttribute('aria-label',`${card.dataset.baseAriaLabel}, group ${index+1}`);card.classList.add('grouped');card.style.setProperty('--card-color',groupColor(index));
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
    const item=document.createElement('span');item.style.setProperty('--group-color',groupColor(i));item.textContent=`Group ${i+1}: ${members.length}`;legend.append(item);
  });
}
function syncActivities(){
  const context=modeContext();
  if(context!==activityContext){stopSpin();activityContext=context;}
  const mode=$('mode').value,a=arrangement(),count=Object.keys(a.positions).length;
  document.body.dataset.mode=mode;
  $('activityCountLabel').hidden=mode==='Seating';
  if(mode!=='Seating'){
    const select=$('activityCount');select.replaceChildren();
    for(let i=mode==='Groups'?2:1;i<=(mode==='Groups'?12:10);i++){
      const option=new Option(String(i),String(i));if(mode==='Spinner'&&i>count)option.disabled=true;select.add(option);
    }
    select.value=String(activityCounts[mode]);select.disabled=busy||!!spinner?.running;
    const caption=mode==='Groups'?'Students per group':'Students to select';
    $('activityCountCaption').textContent=caption;select.setAttribute('aria-label',caption);
    $('assign').textContent=mode==='Groups'?'Group!':'Spin!';
    const reason=!a.assigned||!count?'Assign seats in Seating mode first.':mode==='Spinner'&&activityCounts.Spinner>count?`Only ${count} students are seated. Choose a smaller number.`:busy?'Arranging groups…':'';
    $('assign').disabled=!!reason;$('reason').textContent=reason||(mode==='Groups'?'Nearby seats. Matching colors.':'A three-second spin. Who will it be?');
    $('assignWrapper').title=reason||$('reason').textContent;$('assignWrapper').setAttribute('aria-label',reason||$('assign').textContent);
  }
  paintActivityCards();fitStudentNames();
}
$('activityCount').onchange=()=>{
  activityCounts[$('mode').value]=Number($('activityCount').value);syncActivities();
};
$('mode').onchange=()=>{stopSpin();$('roomStatus').textContent='';render();};
function setGroupBusy(value){
  busy=value;document.body.classList.toggle('busy',value);
  document.querySelectorAll('nav input,nav select,nav button').forEach(el=>el.disabled=value);
  render();
}
async function runActivity(){
  if(busy||!arrangement().assigned||!Object.keys(arrangement().positions).length)return;
  if($('mode').value==='Spinner')return runSpin();
  if($('mode').value!=='Groups')return;
  stopSpin();const a=arrangement(),l=layout(),c=roster(),before={...a.positions};
  setGroupBusy(true);
  try{
    // Let the button state paint before the bounded grouping search.
    await new Promise(resolve=>requestAnimationFrame(resolve));
    const previous=a.grouping?.signature===positionSignature()&&a.grouping.size===activityCounts.Groups?a.grouping.groups:undefined;
    const result=SeatActivities.group(c.students,l,before,activityCounts.Groups,{previousGroups:previous});
    a.positions=result.positions;a.grouping={groups:result.groups,size:activityCounts.Groups,signature:positionSignature()};render();
    if(!result.regrouped&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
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
