'use strict';
let seatingSaveMode='new',seatingSaveId=null;
function refreshSavedSeating(){
  const select=$('savedSeating'),c=roster(),l=layout(),a=arrangement();
  const current=state.savedSeating.find(s=>s.id===a.savedId&&s.classId===c?.id);
  const exact=SavedSeating.matches(current,c,l,a);
  select.replaceChildren(new Option(current?`${current.name}${exact?' ✓':' (modified)'}`:'Saved seating…',''));
  if(current){select.firstChild.dataset.savedName=current.name;select.firstChild.dataset.modified=String(!exact);}
  const saveOption=new Option('Save current seating…','save');saveOption.disabled=!c||!l||!a.assigned;select.add(saveOption);
  const group=document.createElement('optgroup');group.label='Load arrangement';
  state.savedSeating.filter(s=>s.classId===c?.id).forEach(s=>{
    const room=state.layouts.find(l=>l.id===s.layoutId);
    group.append(new Option(`${s.name} — ${room?.name||'Unavailable layout'}`,`load:${s.id}`));
  });
  if(group.children.length)select.append(group);
  if(current){select.add(new Option('Rename saved arrangement…',`rename:${current.id}`));select.add(new Option('Delete saved arrangement…',`delete:${current.id}`));}
  const defaults=document.createElement('optgroup');defaults.label='Startup layout';
  const setDefault=new Option(l?.id===state.defaultLayout?'Default layout ✓':'Use current layout as default','default');setDefault.disabled=!l;defaults.append(setDefault);select.append(defaults);
  select.disabled=busy||$('mode').value!=='Seating';select.value='';
}
function openSeatingSave(mode='new',id=null){
  seatingSaveMode=mode;seatingSaveId=id;
  const item=state.savedSeating.find(s=>s.id===id);
  $('saveSeatingTitle').textContent=mode==='rename'?'Rename saved arrangement':'Save seating arrangement';
  $('seatingName').value=item?.name||'';$('saveSeatingError').textContent='';
  $('saveSeatingDialog').showModal();$('seatingName').focus();$('seatingName').select();
}
$('savedSeating').onchange=()=>{
  const action=$('savedSeating').value;$('savedSeating').value='';
  if(busy)return;
  if(action==='save')return openSeatingSave();
  if(action==='default'){
    const old=state.defaultLayout;state.defaultLayout=layout().id;
    if(save())notify(`${layout().name} will be selected whenever you open the app.`);else state.defaultLayout=old;
    return refreshSavedSeating();
  }
  const split=action.indexOf(':'),kind=action.slice(0,split),id=action.slice(split+1);
  const item=state.savedSeating.find(s=>s.id===id&&s.classId===roster()?.id);if(!item)return;
  if(kind==='rename')return openSeatingSave('rename',id);
  if(kind==='delete'){
    if(!confirm(`Delete saved arrangement “${item.name}”? Your current seating stays in place.`))return;
    const old=state.savedSeating;state.savedSeating=old.filter(s=>s.id!==id);
    if(!save())state.savedSeating=old;else notify('Saved arrangement deleted.');
    return refreshSavedSeating();
  }
  if(kind==='load'){
    const l=state.layouts.find(l=>l.id===item.layoutId);let restored;
    try{restored=SavedSeating.restore(item,roster(),l);}catch(error){if(error.ruleConflict)seatingProblem(error.message);else notify(error.message);return;}
    $('layoutSelect').value=l.id;arrangements.set(JSON.stringify([roster().id,l.id]),restored);
    $('roomStatus').textContent='';render();notify(`Loaded “${item.name}”.`);
  }
};
$('saveSeatingForm').onsubmit=event=>{
  event.preventDefault();const name=$('seatingName').value.trim();
  if(!name){$('saveSeatingError').textContent='Enter a name for this arrangement.';return;}
  const duplicate=state.savedSeating.find(s=>s.classId===roster().id&&s.name.toLocaleLowerCase()===name.toLocaleLowerCase()&&s.id!==seatingSaveId);
  if(duplicate&&seatingSaveMode==='rename'){$('saveSeatingError').textContent='That name is already used for this class.';return;}
  if(duplicate&&!confirm(`Replace the saved arrangement “${duplicate.name}” with the current seating?`))return;
  const old=state.savedSeating;let item;
  try{
    if(seatingSaveMode==='rename')item={...old.find(s=>s.id===seatingSaveId),name};
    else item=SavedSeating.capture(name,roster(),layout(),arrangement(),duplicate?.id);
    state.savedSeating=[...old.filter(s=>s.id!==item.id),item];SavedSeating.validate(state.savedSeating);
    if(!save())throw Error('Could not save in this browser. Free browser storage and try again.');
  }catch(error){state.savedSeating=old;$('saveSeatingError').textContent=error.message;return;}
  if(seatingSaveMode==='new')arrangement().savedId=item.id;
  $('saveSeatingDialog').close();refreshSavedSeating();notify(`Saved “${name}”.`);
};
$('cancelSeatingSave').onclick=()=>$('saveSeatingDialog').close();
refreshSavedSeating();
