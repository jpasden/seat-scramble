'use strict';
const RULE_COLORS=[{name:'Red',hex:'#b32742'},{name:'Blue',hex:'#1d62b7'},{name:'Green',hex:'#137950'},{name:'Orange',hex:'#a55700'},{name:'Purple',hex:'#813dc0'}];
let teacherDraft=null,teacherClassId=null,teacherSaving=false;
function drawTeacherRows(){
  $('teacherRows').replaceChildren();
  for(const p of teacherDraft.students){
    const row=document.createElement('tr'),name=document.createElement('th');name.scope='row';const input=document.createElement('input');input.type='text';input.className='student-name';input.value=p.name;input.maxLength=100;input.required=true;input.setAttribute('aria-label',`Student name: ${p.name}`);input.oninput=()=>{p.name=input.value;};name.append(input);row.append(name);
    const front=document.createElement('td'),check=document.createElement('input');check.type='checkbox';check.checked=p.rules.front;check.setAttribute('aria-label',`${p.name}: front-half seating`);check.onchange=()=>{p.rules.front=check.checked;$('singletonWarning').hidden=true;};front.append(check);row.append(front);
    for(const field of ['apart','together']){
      const cell=document.createElement('td'),button=document.createElement('button');button.className='rule-cycle';
      function paint(){
        const value=p.rules[field],color=RULE_COLORS[value-1];button.replaceChildren();
        button.setAttribute('aria-label',`${p.name}: ${field==='apart'?'keep apart':'keep together'}, ${color?color.name+' group '+value:'no group'}. Click to cycle.`);
        button.title=color?`${color.name} (${value}); click for next color`:'No group; click to add';
        button.style.color=color?.hex||'#8193a0';
        if(color){
          const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
          const path=document.createElementNS(svg.namespaceURI,'path');
          if(field==='apart'){path.setAttribute('d','M5 5l14 14M19 5L5 19');path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','4');path.setAttribute('stroke-linecap','round');}
          else{path.setAttribute('d','M12 21 3 12C-3 5 6-2 12 5c6-7 15 0 9 7Z');path.setAttribute('fill','currentColor');}
          svg.append(path);const number=document.createElement('small');number.textContent=value;button.append(svg,number);
        }
      }
      button.onclick=()=>{p.rules[field]=(p.rules[field]+1)%6;$('singletonWarning').hidden=true;paint();};paint();cell.append(button);row.append(cell);
    }
    const limboCell=document.createElement('td'),limboCheck=document.createElement('input');
    limboCheck.type='checkbox';limboCheck.checked=!!p.defaultLimbo;limboCheck.setAttribute('aria-label',`${p.name}: Limbo by default`);
    limboCheck.onchange=()=>{p.defaultLimbo=limboCheck.checked;};limboCell.append(limboCheck);row.append(limboCell);
    $('teacherRows').append(row);
  }
}
function drawAvoidanceRows(){
  const l=layout(),body=$('avoidanceRows');body.replaceChildren();
  $('avoidanceLayout').textContent=l?l.name:'Choose a classroom layout to set placement preferences.';
  $('studentDistribution').disabled=!l;
  $('studentDistribution').value=l?SeatRules.distributionFor(teacherDraft,l):'even';
  if(!l)return;
  const selected=SeatRules.avoidanceFor(teacherDraft,l);
  const choices=SeatRules.areas(l).sort((a,b)=>{
    const ai=selected.indexOf(a.id),bi=selected.indexOf(b.id);
    return (ai<0?Infinity:ai)-(bi<0?Infinity:bi);
  });
  for(const area of choices){
    const row=document.createElement('tr'),label=document.createElement('th'),cell=document.createElement('td'),priority=document.createElement('select');
    label.scope='row';label.textContent=area.name;priority.setAttribute('aria-label',`${area.name}: avoidance priority`);
    priority.add(new Option('No preference',''));
    for(let i=1;i<=choices.length;i++)priority.add(new Option(`${i}${i===1?' (highest)':''}`,String(i)));
    priority.value=selected.includes(area.id)?String(selected.indexOf(area.id)+1):'';
    priority.onchange=()=>{
      const next=selected.filter(id=>id!==area.id);
      if(priority.value)next.splice(Number(priority.value)-1,0,area.id);
      teacherDraft.avoidance={...teacherDraft.avoidance,[l.id]:next};drawAvoidanceRows();
    };
    cell.append(priority);row.append(label,cell);body.append(row);
  }
}
$('studentDistribution').onchange=()=>{
  const l=layout();if(!teacherDraft||!l)return;
  teacherDraft.distribution={...teacherDraft.distribution,[l.id]:$('studentDistribution').value};
};
$('teacherSettings').onclick=()=>{
  if(!roster()||busy||classroomExpanded)return;
  teacherClassId=roster().id;teacherDraft=structuredClone(roster());
  $('keepGroupSeats').checked=teacherDraft.keepSeatsWhenGrouping!==false;
  teacherDraft.students.forEach(p=>p.rules=SeatRules.normalize(p.rules));
  $('teacherClass').textContent=`${teacherDraft.name} · ${teacherDraft.students.length} students`;
  $('singletonWarning').hidden=true;
  const issue=teacherIssues.get(teacherClassId);$('teacherIssue').textContent=issue||'';$('teacherIssue').hidden=!issue;
  drawTeacherRows();drawAvoidanceRows();$('teacherDialog').showModal();
};
async function saveTeacherSettings(force=false){
  if(!teacherDraft||teacherSaving)return;
  if(teacherDraft.students.some(p=>!p.name.trim()||p.name.trim().length>100)){
    $('teacherIssue').textContent='Every student needs a name of 1–100 characters.';$('teacherIssue').hidden=false;return;
  }
  const singleton=SeatRules.singletonColors(teacherDraft.students);
  if(singleton.length&&!force){
    $('singletonText').textContent=`These X colors have only one student: ${singleton.map(n=>RULE_COLORS[n-1].name).join(', ')}. They will have no effect until another student shares the color. Save anyway?`;
    $('singletonWarning').hidden=false;$('warningBack').focus();return;
  }
  const c=state.classes.find(c=>c.id===teacherClassId),old=structuredClone(c);
  c.students.forEach((p,i)=>{p.name=teacherDraft.students[i].name.trim();p.rules=structuredClone(teacherDraft.students[i].rules);p.defaultLimbo=!!teacherDraft.students[i].defaultLimbo;});
  c.avoidance=SeatRules.normalizeAvoidance(teacherDraft.avoidance);
  c.distribution=SeatRules.normalizeDistribution(teacherDraft.distribution);
  c.keepSeatsWhenGrouping=$('keepGroupSeats').checked;
  if(!save()){
    Object.assign(c,old);if(old.avoidance===undefined)delete c.avoidance;if(old.distribution===undefined)delete c.distribution;if(old.keepSeatsWhenGrouping===undefined)delete c.keepSeatsWhenGrouping;
    $('teacherIssue').textContent='Settings could not be saved in this browser. Free browser storage and try again; this draft is still open.';$('teacherIssue').hidden=false;return;
  }
  for(const [key,a] of arrangements)if(JSON.parse(key)[0]===teacherClassId)RosterData.applyDefaultLimbo(a,old,c);
  teacherIssues.delete(teacherClassId);$('roomStatus').textContent='';
  $('teacherDialog').close();teacherDraft=null;render();notify('Names and settings saved in this browser. Export a backup to keep a portable copy.');

}
$('saveRules').onclick=()=>saveTeacherSettings();$('teacherClose').onclick=()=>saveTeacherSettings();
$('teacherDialog').addEventListener('cancel',event=>{event.preventDefault();saveTeacherSettings();});
$('saveAnyway').onclick=()=>saveTeacherSettings(true);
$('warningBack').onclick=()=>{$('singletonWarning').hidden=true;$('saveRules').focus();};
$('discardRules').onclick=()=>{$('teacherDialog').close();teacherDraft=null;};
$('clearRules').onclick=()=>{
  if(!confirm('Clear all student rules and placement preferences for this class? Save & close to apply.'))return;
  teacherDraft.distribution={};
  teacherDraft.avoidance=Object.fromEntries(state.layouts.map(l=>[l.id,[]]));
  teacherDraft.students.forEach(p=>{p.rules=SeatRules.normalize();p.defaultLimbo=false;});drawTeacherRows();drawAvoidanceRows();$('singletonWarning').hidden=true;
};

// Tooltips live outside the scrolling table so they are never clipped by it.
const TEACHER_HELP={
  front:'Some students may have trouble seeing the screen from the back of the room. Checking this box ensures that these students will always be seated in the front half of the classroom.',
  apart:'Give several students the same color X to ensure that those students are not seated together when seats are scrambled.',
  together:'Sometimes you want to keep two students together. Give several students the same color heart to ensure that those students are seated together when seats are scrambled.',
  limbo:'Check a box below to make a student appear in Limbo by default. Use this for students that almost never come to class.'
};
let helpAnchor=null;
function hideTeacherHelp(){
  helpAnchor?.removeAttribute('aria-describedby');helpAnchor=null;$('teacherTooltip').hidden=true;
}
function showTeacherHelp(button){
  hideTeacherHelp();helpAnchor=button;
  const tip=$('teacherTooltip');tip.textContent=TEACHER_HELP[button.dataset.help];tip.hidden=false;button.setAttribute('aria-describedby','teacherTooltip');
  const rect=button.getBoundingClientRect(),box=tip.getBoundingClientRect();
  tip.style.left=Math.max(8,Math.min(rect.left+rect.width/2-box.width/2,innerWidth-box.width-8))+'px';
  tip.style.top=Math.max(8,rect.bottom+box.height+10<=innerHeight?rect.bottom+8:rect.top-box.height-8)+'px';
}
for(const button of document.querySelectorAll('.teacher-info')){
  button.addEventListener('mouseenter',()=>showTeacherHelp(button));button.addEventListener('mouseleave',()=>{if(document.activeElement!==button)hideTeacherHelp();});
  button.addEventListener('focus',()=>showTeacherHelp(button));button.addEventListener('blur',hideTeacherHelp);
  button.addEventListener('click',()=>showTeacherHelp(button));
  button.addEventListener('keydown',event=>{if(event.key==='Escape'&&!$('teacherTooltip').hidden){event.preventDefault();event.stopPropagation();hideTeacherHelp();}});
}
$('teacherDialog').addEventListener('close',hideTeacherHelp);
$('teacherDialog').addEventListener('scroll',hideTeacherHelp,true);
window.addEventListener('resize',hideTeacherHelp);
