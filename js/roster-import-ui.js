'use strict';
function previewPastedRoster(){
  const preview=SeatLogic.previewRoster($('pasteNames').value);
  $('pastePreview').replaceChildren(...preview.names.slice(0,500).map(name=>{const li=document.createElement('li');li.textContent=name;return li;}));
  $('pasteSummary').textContent=`${preview.names.length} names · ${preview.removedLines} blank lines removed`;
  $('pasteDuplicateLabel').hidden=!preview.duplicates.length;
  $('pasteWarning').textContent=preview.multiColumnLines.length?'Multiple columns detected. Paste only the names column, or combine each student’s name onto one line first.':preview.duplicates.length?`Duplicate names: ${preview.duplicates.join(', ')}. Review them or choose to keep them.`:'';
  $('confirmPasteRoster').disabled=!preview.names.length||preview.names.length>500||preview.names.some(n=>n.length>100)||!!preview.multiColumnLines.length||!!preview.duplicates.length&&!$('pasteKeepDuplicates').checked;
  $('pasteError').textContent=preview.names.length>500?'Maximum 500 names per class.':preview.names.some(n=>n.length>100)?'Each name must be at most 100 characters.':'';
  return preview;
}
function openPasteRoster(){
  if(busy)return;
  $('pasteClassName').value='';$('pasteNames').value='';$('pasteKeepDuplicates').checked=false;
  previewPastedRoster();$('files').open=false;$('pasteRosterDialog').showModal();$('pasteClassName').focus();
}
$('pasteRoster').onclick=openPasteRoster;$('startPasteRoster').onclick=openPasteRoster;
$('pasteNames').oninput=()=>{$('pasteKeepDuplicates').checked=false;previewPastedRoster();};
$('pasteKeepDuplicates').onchange=previewPastedRoster;
for(const id of ['cancelPasteRoster','closePasteRoster'])$(id).onclick=()=>$('pasteRosterDialog').close();
$('pasteRosterForm').onsubmit=event=>{
  event.preventDefault();const preview=previewPastedRoster(),name=SeatLogic.cleanName($('pasteClassName').value);
  if(!name){$('pasteError').textContent='Enter a class name.';$('pasteClassName').focus();return;}
  if(name.length>100){$('pasteError').textContent='Class names must be at most 100 characters.';return;}
  if($('confirmPasteRoster').disabled)return;
  if(state.classes.some(c=>RosterData.key(c.name)===RosterData.key(name))&&!confirm(`Update the existing class “${name}” with this roster? Students missing from the pasted list will be removed from that class.`))return;
  try{
    const incoming=SeatLogic.parseRoster(preview.names.join('\n'),name);
    if(importRosters([incoming]))$('pasteRosterDialog').close();
    else $('pasteError').textContent='Could not save in this browser. Free browser storage and try again.';
  }catch(error){$('pasteError').textContent=error.message;}
};
