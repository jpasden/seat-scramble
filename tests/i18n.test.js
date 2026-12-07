const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {translate,messages}=require('../js/i18n');
test('all static interface text and accessibility labels have Chinese translations',()=>{
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 const decode=s=>s.replace(/&amp;/g,'&').replace(/&nbsp;/g,' ');
 const texts=[...html.matchAll(/>([^<>]+)</g)].map(m=>decode(m[1]).trim());
 const attrs=[...html.matchAll(/(?:title|aria-label|placeholder)="([^"]+)"/g)].map(m=>decode(m[1]));
 for(const text of [...texts,...attrs]){
  if(!/[A-Za-z]/.test(text)||text==='English')continue;
  assert.notEqual(translate(text),text,`Missing translation: ${text}`);
 }
});
test('dynamic UI translates without translating names embedded in messages',()=>{
 assert.equal(translate('Selected: Random, Blue'),'已选中：Random, Blue');
 assert.equal(translate('Student name: Blue'),'学生姓名：Blue');
 assert.equal(translate('Blue, seat 12'),'Blue，座位 12');
 assert.equal(translate('Random · 12 students'),'Random · 12 名学生');
 assert.equal(translate('Table 3: avoidance priority'),'第 3 桌：避开优先级');
 assert.equal(translate('3 seated / 20 available places · 4 reserved Empty'),'3 人已入座 / 20 个可用座位 · 4 个保留空位');
 assert.equal(translate('Seating mode'),'座位模式');
 assert.equal(translate('Saved “Random”.'),'已保存“Random”。');
 for(const source of Object.keys(messages))assert.equal(translate(source,'en'),source);
});
test('all linked assets exist and app scripts are outside the root',()=>{
 const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 for(const [,file] of html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g))assert.ok(fs.existsSync(path.join(root,file)),file);
 assert.equal(fs.readdirSync(root).filter(f=>f.endsWith('.js')).length,0);
 for(const mode of ['Seating','Groups','Spinner','Order'])assert.ok(html.includes(`<option value="${mode}">${mode}</option>`));
});
test('literal validation errors have translations',()=>{
 for(const file of ['app','logic','rules','saved-seating','empty-seats','activities','teacher']){
  const code=fs.readFileSync(path.join(__dirname,`../js/${file}.js`),'utf8');
  for(const [,message] of code.matchAll(/throw Error\('([^']+)'\)/g))assert.notEqual(translate(message),message,`${file}: ${message}`);
 }
});
