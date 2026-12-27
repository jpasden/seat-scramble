'use strict';
// Use the existing mode-change path so switching also clears spinner effects.
let modeSwipe=null;
document.addEventListener('keydown',event=>{
  if(!['ArrowLeft','ArrowRight'].includes(event.key)||event.defaultPrevented||event.isComposing||
    event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||busy)return;
  const target=event.target;
  if(target?.isContentEditable||target?.closest?.('input,textarea,select,[role="textbox"],[role="slider"],[role="spinbutton"],[role="combobox"]')||
    document.querySelector('dialog[open],details[open],.dragging'))return;
  const select=$('mode'),modes=[...select.options].filter(option=>!option.disabled);
  if(select.disabled||modes.length<2)return;
  event.preventDefault();
  const direction=event.key==='ArrowRight'?1:-1;
  const index=modes.findIndex(option=>option.value===select.value);
  select.value=modes[(index+direction+modes.length)%modes.length].value;
  const restoreFocus=target?.closest?.('.student');
  modeSwipe?.cancel();modeSwipe=null;
  select.dispatchEvent(new Event('change',{bubbles:true}));
  // Rendering replaces student cards. Keep keyboard focus in the classroom.
  if(restoreFocus)$('assignWrapper').focus({preventScroll:true});
  $('modeAnnouncement').textContent=`${select.value} mode`;
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    modeSwipe=$('assignWrapper').animate([
      // Enter from the opposite side so the visible motion follows the key.
      {translate:`${-direction*24}px 0`,opacity:.25},
      {translate:'0 0',opacity:1}
    ],{duration:200,easing:'cubic-bezier(.2,.8,.25,1)'});
  }
});
