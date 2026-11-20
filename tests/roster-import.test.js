const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {previewRoster,parseRoster}=require('../js/logic');
test('pasted lists clean whitespace and copying artifacts without damaging names',()=>{
 const result=previewRoster('\uFEFF  Alex\u00a0  W.\r\n\t\t\rAmélie\u200B\n\n 李　 小明 \u2028O’Connor-Smith\u2029می\u200cنا\nJose\u0301');
 assert.deepEqual(result.names,['Alex W.','Amélie','李 小明','O’Connor-Smith','می\u200cنا','José']);
 assert.deepEqual(result.multiColumnLines,[]);assert.ok(result.removedLines>=2);
});
test('duplicates stay in the preview and create separate students',()=>{
 const p=previewRoster(' Alex\nAlex\nALEX\nBlue');assert.equal(p.names.length,4);assert.deepEqual(p.duplicates,['Alex','ALEX']);
 const c=parseRoster('Alex\nAlex','Test');assert.equal(c.students.length,2);assert.notEqual(c.students[0].id,c.students[1].id);
});
test('multiple populated spreadsheet columns are flagged; headings and numbers are not guessed away',()=>{
 const p=previewRoster('Name\n1. Alex\nJane\tSmith\n\tSam\t');
 assert.deepEqual(p.multiColumnLines,[3]);assert.deepEqual(p.names,['Name','1. Alex','Jane Smith','Sam']);
 assert.deepEqual(previewRoster(' \u200b\n\t').names,[]);
 assert.throws(()=>parseRoster('a'.repeat(101),'Test'),/100 characters/);
 assert.throws(()=>parseRoster(Array(501).fill('a').join('\n'),'Test'),/500 names/);
});
function teacherHarness(saveWorks){
 const elements=new Map();const node=id=>{if(!elements.has(id))elements.set(id,{hidden:true,textContent:'',onclick:null,addEventListener(){},close(){this.closed=true;}});return elements.get(id);};
 const original={id:'test',name:'Test',students:[{id:'s1',name:'Original',rules:{front:false,apart:0,together:0}}]};
 let saved;
 const ctx={$:node,state:{classes:[original],layouts:[]},arrangements:new Map(),teacherIssues:new Map(),structuredClone,SeatRules:{singletonColors:()=>[],normalizeAvoidance:x=>x,normalizeDistribution:x=>x},RosterData:{applyDefaultLimbo(){}},document:{querySelectorAll:()=>[]},window:{addEventListener(){}},save:()=>{if(saveWorks)saved=structuredClone(original);return saveWorks;},render(){},notify(){},fetch(){throw Error('Must not write a file');}};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync(require.resolve('../js/teacher'),'utf8'),ctx);
 vm.runInContext("teacherClassId='test';teacherDraft=structuredClone(state.classes[0]);teacherDraft.students[0].name='Edited';",ctx);
 return {ctx,node,original,getSaved:()=>saved};
}
test('name edits save in the browser, retain IDs, and close without file APIs',async()=>{
 const h=teacherHarness(true);await vm.runInContext('saveTeacherSettings()',h.ctx);
 assert.equal(h.getSaved().students[0].name,'Edited');assert.equal(h.original.students[0].id,'s1');assert.ok(h.node('teacherDialog').closed);
 assert.doesNotMatch(fs.readFileSync(require.resolve('../js/teacher'),'utf8'),/fetch\(|showSaveFilePicker|writeRosterBundle/);
});
test('failed browser saving preserves the old names and leaves the draft open',async()=>{
 const h=teacherHarness(false);await vm.runInContext('saveTeacherSettings()',h.ctx);
 assert.equal(h.original.students[0].name,'Original');assert.ok(!h.node('teacherDialog').closed);assert.equal(h.node('teacherIssue').hidden,false);
 assert.equal(vm.runInContext('teacherDraft.students[0].name',h.ctx),'Edited');
});
