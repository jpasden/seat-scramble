'use strict';
// Keep the page's top padding constant so shrinking the fixed header cannot
// shift scroll position and repeatedly trigger expansion/collapse.
(()=>{
  const header=document.querySelector('.menu-shell');
  const toggle=document.getElementById('menuSettings');
  let pinned=false;
  function setOpen(open){header.classList.toggle('menu-open',open);toggle?.setAttribute('aria-expanded',String(open));}
  toggle?.addEventListener('click',()=>{
    const closing=pinned;
    pinned=!closing;
    header.classList.toggle('menu-dismissed',closing);
    setOpen(!closing);
    if(closing)toggle.blur();
  });
  header.querySelector('.menu-hint').addEventListener('pointerenter',event=>{
    if(event.pointerType==='mouse'&&toggle&&!header.classList.contains('menu-dismissed'))setOpen(true);
  });
  // The dropdown is a descendant of the header, so moving into it does
  // not count as leaving. Close nested options too when exiting the menu.
  header.addEventListener('pointerleave',event=>{
    if(event.pointerType==='touch')return;
    pinned=false;header.classList.remove('menu-dismissed');setOpen(false);
    header.querySelectorAll('details[open]').forEach(details=>{details.open=false;});
  });
  let scheduled=false;
  function update(){
    scheduled=false;
    if(document.body.classList.contains('classroom-expanded'))return;
    const compact=header.classList.contains('menu-compact');
    if(window.scrollY>64)header.classList.add('menu-compact');
    else if(window.scrollY<=4&&compact)header.classList.remove('menu-compact');
  }
  window.addEventListener('scroll',()=>{
    if(!scheduled){scheduled=true;requestAnimationFrame(update);}
  },{passive:true});
  window.addEventListener('pageshow',update);
  new MutationObserver(update).observe(document.body,{attributes:true,attributeFilter:['class']});
  update();
})();
