'use strict';
// Translate presentation without changing model data, option values, or names.
(()=>{
 const key='seat-scramble-language',originals=new WeakMap();
 let language='en';try{if(localStorage.getItem(key)==='zh')language='zh';}catch{}
 const attributes=['title','aria-label','placeholder','label'];
 const ignored='script,style,.student-name,.language-toggle,[data-no-translate]';
 function update(node,key,read,write){
  const value=read();if(!value)return;
  let record=originals.get(node);if(!record){record={};originals.set(node,record);}
  const previous=record[key];
  const source=previous&&value===previous.output?previous.source:value;
  const output=SeatI18n.translate(source,language);
  record[key]={source,output};if(output!==value)write(output);
 }
 function visit(node){
  if(node.nodeType===3){
   const parent=node.parentElement;
   if(!parent||parent.closest(ignored)||parent.matches('#classSelect option[value]:not([value=""])'))return;
   // Saved arrangement names are user data, even if they equal a UI phrase.
   if(parent.matches('#savedSeating option[data-saved-name]')){
    const suffix=parent.dataset.modified==='true'?(language==='zh'?'（已修改）':' (modified)'):' ✓';
    const output=parent.dataset.savedName+suffix;if(node.nodeValue!==output)node.nodeValue=output;return;
   }
   update(node,'text',()=>node.nodeValue,value=>node.nodeValue=value);return;
  }
  if(node.nodeType!==1&&node.nodeType!==9)return;
  if(node.nodeType===1){
   if(node.matches('script,style,[data-no-translate]'))return;
   // Any implicit option value must remain stable across language changes.
   if(node.tagName==='OPTION'&&!node.hasAttribute('value'))node.value=node.textContent;
   for(const attr of attributes)if(node.hasAttribute(attr))update(node,attr,()=>node.getAttribute(attr),value=>node.setAttribute(attr,value));
  }
  for(const child of node.childNodes)visit(child);
 }
 const observer=new MutationObserver(records=>{
  observer.disconnect();
  for(const record of records){
   if(record.type==='childList')record.addedNodes.forEach(visit);else visit(record.target);
  }
  observe();
 });
 function observe(){observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attributes});}
 function apply(){
  observer.disconnect();document.documentElement.lang=language==='zh'?'zh-Hans':'en';visit(document.documentElement);
  document.querySelectorAll('[data-language]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.language===language)));
  observe();
 }
 document.querySelectorAll('[data-language]').forEach(button=>button.addEventListener('click',()=>{
  language=button.dataset.language;try{localStorage.setItem(key,language);}catch{}apply();
 }));
 // Native confirmations are outside the DOM, so translate at their boundary.
 const confirm=window.confirm.bind(window);window.confirm=message=>confirm(SeatI18n.translate(message,language));
 apply();
})();
