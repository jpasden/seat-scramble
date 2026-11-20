const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..');
test('stock bundle and roster folder contain no personal classes',()=>{
 const context={window:{}};
 vm.runInNewContext(fs.readFileSync(path.join(root,'data/rosters.js'),'utf8'),context);
 assert.equal(context.window.SEAT_ROSTERS.length,0);
 assert.deepEqual(fs.readdirSync(path.join(root,'rosters')).sort(),['Sample.txt']);
});
test('fresh startup seeding leaves the class list empty',()=>{
 const source=fs.readFileSync(path.join(root,'js/app.js'),'utf8');
 const start=source.indexOf('function loadProjectRosters('),end=source.indexOf('\nloadProjectRosters();',start);
 const context={window:{SEAT_ROSTERS:[]},state:{classes:[],classId:'',bundledRosterIds:[]},structuredClone};
 vm.runInNewContext(source.slice(start,end)+'\nloadProjectRosters();',context);
 assert.equal(context.state.classes.length,0);assert.equal(context.state.classId,'');
});
