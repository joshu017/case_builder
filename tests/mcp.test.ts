import {projectFileStem} from '../src/export';
import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'manifold-3d';
import { unzipSync, strFromU8 } from 'fflate';
import { handleMcp, designReport } from '../src/mcp';
import { buildAssembly } from '../src/geometry';
import { newProject, parseProject } from '../src/model';
const wasm=await Module();wasm.setup();
const build=async(p:ReturnType<typeof newProject>)=>buildAssembly(wasm,p);
async function rpc(method:string,params:unknown={},headers:Record<string,string>={}) {
 const response=await handleMcp(new Request('https://example.com/casebuilder/mcp',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream',...headers},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})}),build,async()=>wasm);
 return {status:response.status,body:await response.json() as any};
}
const call=async(name:string,args:unknown)=>(await rpc('tools/call',{name,arguments:args})).body.result;
test('stateless MCP handshake, tools and guide are discoverable',async()=>{
 const init=await rpc('initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'test',version:'1'}});
 assert.equal(init.status,200);assert.equal(init.body.result.serverInfo.name,'case-builder');
 const list=await rpc('tools/list');assert.equal(list.body.result.tools.length,8);
 const guide=await rpc('resources/read',{uri:'casebuilder:///guide'});assert.match(guide.body.result.contents[0].text,/TOTAL included angle/);
});
test('complete MCP design workflow round-trips into browser project and ZIP',async()=>{
 const created=await call('create_project',{name:'MCP test',enclosure:{wood:'plastic'}});let p=created.structuredContent.project;
 const placed=await call('place_component',{project:p,face:'control',x:30,y:30,component:{id:'knob',name:'Knob',shapes:[{id:'hole',name:'Shaft',kind:'rect',x:0,y:0,w:7,h:7,corner:'fillet',radius:1.125,guide:{innerWidth:12,innerHeight:12,wall:1,height:2,offsetX:.375,offsetY:-.125}}]}});
 p=placed.structuredContent.project;assert.equal(p.layouts.control[0].x,30);assert.equal(p.components.length,1);
 const updated=await call('update_enclosure',{project:p,enclosure:{height:55,overhang:0}});p=updated.structuredContent.project;
 const valid=await call('validate_project',{project:p});assert.equal(valid.structuredContent.validation.valid,true);
 const preview=await call('preview_project',{project:p});assert.match(preview.content[0].resource.text,/±5°/);
 const exported=await call('export_package',{project:p});assert.ok(!exported.isError);
 const prefix=projectFileStem(p.name)+'/';assert.equal(exported.structuredContent.filename,projectFileStem(p.name)+'.zip');const raw=unzipSync(Buffer.from(exported.content[1].resource.blob,'base64'));assert.ok(Object.keys(raw).every(path=>path.startsWith(prefix)));const zip=Object.fromEntries(Object.entries(raw).map(([path,data])=>[path.slice(prefix.length),data]));
 for(const file of ['stl/enclosure.stl','stl/bottom-plate.stl','stl/end-cap-left.stl','stl/end-cap-right.stl','gcode/end-cap.nc','gcode/end-cap-chamfer.nc'])assert.ok(zip[file].length>100);
 assert.deepEqual(parseProject(strFromU8(zip['project.json'])),p);
 const cleared=await call('replace_layout',{project:p,face:'control',shapes:[]});assert.equal(cleared.structuredContent.project.layouts.control.length,0);assert.equal(cleared.structuredContent.project.components.length,1);
});
test('MCP rejects invalid fields and manufacturing bounds, preserves editable invalid designs',async()=>{
 assert.equal((await call('create_project',{enclosure:{angle:90}})).isError,true);
 assert.equal((await call('create_project',{enclosure:{unexpected:1}})).isError,true);
 const p=newProject();p.enclosure.height=25;
 assert.equal((await call('validate_project',{project:p})).structuredContent.validation.valid,false);
 assert.equal((await call('export_package',{project:p})).isError,true);
 p.enclosure.height=50;p.enclosure.width=300;
 assert.equal((await call('export_package',{project:p})).isError,true);
 p.layouts.control=Array.from({length:65},(_,i)=>({id:String(i),name:'hole',kind:'circle',x:30,y:30,w:5,h:5}));
 assert.ok(!(await call('preview_project',{project:p})).isError);
});
test('cutout overlap warnings are geometric, including circle / rectangle',()=>{
 const p=newProject();p.layouts.control=[{id:'a',name:'a',kind:'circle',x:30,y:30,w:10,h:10},{id:'b',name:'b',kind:'rect',x:39,y:39,w:10,h:10}];
 assert.equal(designReport(p).warnings.length,0);p.layouts.control[1].x=35;p.layouts.control[1].y=35;assert.equal(designReport(p).warnings.length,1);
});
test('cross-origin and oversized MCP requests are rejected',async()=>{
 const response=await handleMcp(new Request('https://example.com/casebuilder/mcp',{method:'POST',headers:{Origin:'https://evil.example'}}),build,async()=>wasm);assert.equal(response.status,403);
 const large=await handleMcp(new Request('https://example.com/casebuilder/mcp',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream'},body:' '.repeat(2_000_001)}),build,async()=>wasm);assert.equal(large.status,413);
});
test('MCP places built-in USB-C and embeds its definition for portable projects',async()=>{const placed=await call('place_component',{project:newProject(),face:'back',x:40,y:20,componentId:'builtin-usb-c-port'});assert.ok(!placed.isError);const p=placed.structuredContent.project;assert.equal(p.components[0].id,'builtin-usb-c-port');assert.equal(p.layouts.back[0].guide,undefined);assert.equal(p.layouts.back[0].radius,1.8);assert.equal((await call('validate_project',{project:p})).structuredContent.validation.valid,true);});

 test('pictured Behringer fader places as a portable group without mounting holes and with one body fence',async()=>{
 const placed=await call('place_component',{project:newProject(),face:'control',x:40,y:15,componentId:'builtin-behringer-fader-60mm'});assert.ok(!placed.isError);
 const p=placed.structuredContent.project,shapes=p.layouts.control;assert.equal(shapes.length,1);assert.equal(new Set(shapes.map((q:any)=>q.group)).size,1);assert.ok(shapes[0].group);
 assert.equal(shapes.filter((q:any)=>q.guide).length,1);assert.deepEqual(shapes[0].guide,{innerWidth:9.4,innerHeight:75.4,wall:1,height:2,offsetX:0,offsetY:0});
 assert.equal(p.components[0].id,'builtin-behringer-fader-60mm');assert.equal((await call('validate_project',{project:p})).structuredContent.validation.valid,true);
 });

test('MCP preserves optional fences and polygon mounting depths, and supplies the button depth',async()=>{
 const placed=await call('place_component',{project:newProject(),face:'control',x:40,y:30,componentId:'builtin-button-12mm'});
 const p=placed.structuredContent.project;assert.equal(p.layouts.control[0].guide.distanceFromFace,1.6);
 const q=p.layouts.control[0];q.guide.fence=false;q.guide.outline={kind:'polygon',points:[[-6,-6],[6,-6],[6,6],[-6,6]]};
 const replaced=await call('replace_layout',{project:p,face:'control',shapes:[q]});assert.ok(!replaced.isError);
 assert.deepEqual(replaced.structuredContent.project.layouts.control[0].guide,q.guide);
 assert.equal((await call('validate_project',{project:replaced.structuredContent.project})).structuredContent.validation.valid,true);
});

test('MCP joystick includes internal wall-depth fillet and preserves external chamfer edits',async()=>{
 const placed=await call('place_component',{project:newProject(),face:'control',x:60,y:35,componentId:'builtin-joystick'});assert.ok(!placed.isError);const p=placed.structuredContent.project;
 assert.deepEqual(p.layouts.control[0].edgeTreatment,{style:'fillet',side:'internal'});p.layouts.control[0].edgeTreatment={style:'chamfer',side:'external'};
 const updated=await call('replace_layout',{project:p,face:'control',shapes:p.layouts.control});assert.ok(!updated.isError);assert.deepEqual(updated.structuredContent.project.layouts.control[0].edgeTreatment,{style:'chamfer',side:'external'});
});
test('MCP accepts front placement and includes front in reports and previews',async()=>{
 const p=newProject();const placed=await call('place_component',{project:p,face:'front',x:55,y:12,component:{id:'front-knob',name:'Front knob',shapes:[{id:'f',name:'Hole',kind:'circle',x:0,y:0,w:4,h:4}]}});
 assert.ok(!placed.isError);const result=placed.structuredContent.project;assert.equal(result.layouts.front.length,1);assert.equal(result.layouts.back.length,0);
 assert.ok(designReport(result).faces.front.h<result.enclosure.height);
});

test('MCP supports bottom layout and portable previews',async()=>{
 const p=newProject();const q={id:'bottom-hole',name:'Bottom hole',kind:'circle',x:40,y:30,w:7,h:7};
 const result=await call('replace_layout',{project:p,face:'bottom',shapes:[q]});assert.ok(!result.isError);
 const next=result.structuredContent.project;assert.equal(next.layouts.bottom.length,1);
 const preview=await call('preview_project',{project:next});assert.ok(!preview.isError);assert.match(preview.content[0].resource.text,/Bottom/);
 const validation=await call('validate_project',{project:next});assert.equal(validation.structuredContent.validation.valid,true);
});

import {finishEnclosureChange,arrangeOnFace,rotateOnFace,setSelectionRotation,setSelectionDimension,pasteSelection,patternOnFace,selectedShapes,groupSelection} from '../src/editing';
import {faceExclusionPath} from '../src/face-preview';
import {designConflicts} from '../src/design-feedback';
import type {Face,Shape} from '../src/model';
function comparable(shapes:Shape[]){const groups=new Map<string,number>();return shapes.map(q=>{const {id,group,...rest}=q;if(group&&!groups.has(group))groups.set(group,groups.size);return JSON.parse(JSON.stringify({...rest,...(group?{group:groups.get(group)}:{})}));});}
test('MCP enclosure edits match UI height anchoring and independent cap initialization',async()=>{
 const p=newProject();for(const face of ['back','front'] as const)p.layouts[face]=[{id:face,name:'port',kind:'circle',x:30,y:15,w:4,h:4}];
 const expected=structuredClone(p),before={...expected.enclosure};Object.assign(expected.enclosure,{height:55,capSameAsCase:false});finishEnclosureChange(expected,before);
 const actual=await call('update_enclosure',{project:p,enclosure:{height:55,capSameAsCase:false}});assert.ok(!actual.isError);assert.deepEqual(actual.structuredContent.project,expected);assert.equal(p.layouts.back[0].y,15);
});
test('MCP selection operations match the shared UI commands on every face',async()=>{
 for(const face of ['control','back','front','bottom'] as Face[]){
  const p=newProject();p.enclosure.height=100;
  p.layouts[face]=[{id:'a',name:'A',kind:'rect',x:30,y:30,w:6,h:10,group:'g',rotation:30},{id:'b',name:'B',kind:'rect',x:40,y:30,w:6,h:10,group:'g'},{id:'c',name:'C',kind:'rect',x:70,y:40,w:8,h:12},{id:'d',name:'D',kind:'rect',x:95,y:50,w:6,h:10}];
  const operations=['align-left','align-right','align-top','align-bottom','align-horizontal','align-vertical','distribute-horizontal','distribute-vertical','center-horizontal','center-vertical','rotate','rotate-to','resize','group','ungroup','pattern','paste'];
  for(const operation of operations){const expected=structuredClone(p),ids=['a','c','d'],items=selectedShapes(expected,face,ids),pattern={kind:'rectangular' as const,columns:2,rows:1,dx:face==='back'?10:15,dy:10};
   const args={project:p,face,ids,operation,degrees:90,dimension:'h',value:14,pattern,targetFace:'bottom'};
   if(operation==='rotate')rotateOnFace(items,90,face);else if(operation==='rotate-to')setSelectionRotation(items,90);else if(operation==='resize')setSelectionDimension(items,'h',14);else if(operation==='group'||operation==='ungroup')groupSelection(items,operation==='group');else if(operation==='pattern')expected.layouts[face].push(...patternOnFace(items,pattern,expected,face));else if(operation==='paste')expected.layouts.bottom.push(...pasteSelection(items,face,'bottom',expected));else arrangeOnFace(items,operation,expected,face);
   const actual=await call('edit_selection',args);assert.ok(!actual.isError,JSON.stringify({face,operation,actual}));
   for(const f of ['control','back','front','bottom'] as Face[])assert.deepEqual(comparable(actual.structuredContent.project.layouts[f]),comparable(expected.layouts[f]),`${face} ${operation} -> ${f}`);
  }
 }
});
test('MCP circular pattern, byte guard, and atomic invalid edits match UI semantics',async()=>{
 const p=newProject();p.layouts.back=[{id:'a',name:'A',kind:'circle',x:60,y:20,w:4,h:4}];
 const pattern={kind:'circular' as const,count:5,centerX:55,centerY:22,angle:180};
 const expected=[...p.layouts.back,...patternOnFace(p.layouts.back,pattern,p,'back')];
 const actual=await call('edit_selection',{project:p,face:'back',ids:['a'],operation:'pattern',pattern});assert.ok(!actual.isError);assert.deepEqual(comparable(actual.structuredContent.project.layouts.back),comparable(expected));
 const invalid=await call('edit_selection',{project:p,face:'back',ids:['missing'],operation:'rotate',degrees:90});assert.ok(invalid.isError);assert.equal(p.layouts.back.length,1);
 const huge=await call('edit_selection',{project:p,face:'back',ids:['a'],operation:'pattern',pattern:{...pattern,count:1e9}});assert.ok(huge.isError);assert.match(huge.content[0].text,/2 MB/);
});
test('MCP preview uses the UI exclusions and identifies the same conflicting features',async()=>{
 const p=newProject();p.layouts.bottom=[{id:'bad',name:'Bad bottom cut',kind:'circle',x:0,y:0,w:8,h:8}];
 const preview=await call('preview_project',{project:p});assert.ok(!preview.isError);const svg=preview.content[0].resource.text;
 for(const face of ['control','back','front','bottom'] as Face[])assert.ok(svg.includes(`data-exclusions="${face}" d="${faceExclusionPath(p,face,wasm)}"`));
 assert.match(svg,/#df251b/);assert.match(svg,/Bad bottom cut — design conflict/);
 assert.deepEqual(preview.structuredContent.validation.conflicts,designConflicts(p).map(c=>({face:c.face,id:c.shape.id,name:c.shape.name,messages:c.messages})));
});

test('DB-25 internal male preset preserves tapered cutout, recess and mounting pitch across MCP and solids',async()=>{
 for(const face of ['control','back','front','bottom'] as const){
  const p=newProject();p.enclosure.height=70;
  const placed=await call('place_component',{project:p,face,x:50,y:12,componentId:'builtin-db25-male'});
  assert.ok(!placed.isError,JSON.stringify(placed));
  const project=placed.structuredContent.project,shapes=project.layouts[face];
  assert.equal(shapes.length,3);assert.equal(shapes[0].taper,10);
  assert.ok(Math.abs(shapes[2].x-shapes[1].x-47.04)<1e-9);
  assert.equal(shapes[0].guide.distanceFromFace,1.6);
  assert.equal(shapes[0].guide.fence,false);
  assert.deepEqual(parseProject(JSON.stringify(project)),project);
  const validation=await call('validate_project',{project});
  assert.equal(validation.structuredContent.validation.valid,true,JSON.stringify(validation));
  const a=buildAssembly(wasm,project);assert.ok(a.shell.volume>0);assert.ok(a.bottom.volume>0);
 }
});

test('MCP preserves optional circular face opening diameter',async()=>{
 const p=newProject();p.layouts.back=[{id:'sink',name:'M3',kind:'circle',x:50,y:20,w:3,h:3,edgeTreatment:{style:'chamfer',side:'external',diameter:5}}];
 const response=await call('validate_project',{project:p});assert.ok(!response.isError,JSON.stringify(response));assert.equal(response.structuredContent.validation.valid,true);
 const update=await call('update_enclosure',{project:p,enclosure:{width:181}});
 assert.equal(update.structuredContent.project.layouts.back[0].edgeTreatment.diameter,5);
});

test('MCP adds and removes a shared fence without changing member guides',async()=>{
 const p=newProject();p.layouts.control=[50,62].map(x=>({id:String(x),name:'Hole',kind:'circle',x,y:45,w:4,h:4,group:'pair'}));
 const guide={innerWidth:18,innerHeight:6,offsetX:0,offsetY:0,wall:1,height:2};
 p.layouts.control[0].guide={...guide,innerWidth:6};
 const args={face:'control',ids:['62'],operation:'group-guide'};
 const response=await call('edit_selection',{...args,project:p,guide});
 assert.ok(!response.isError,JSON.stringify(response));
 const project=response.structuredContent.project;
 assert.equal(response.structuredContent.validation.valid,true);
 assert.deepEqual(project.layouts.control[0].groupGuide.guide,guide);
 const removed=await call('edit_selection',{...args,project,guide:null});
 assert.deepEqual(removed.structuredContent.project.layouts.control,p.layouts.control);
});

test('position moves a whole Back group from its visible left and bottom edges',async()=>{
 const p=newProject();
 p.layouts.back=[
  {id:'a',name:'Slot',kind:'rect',x:30,y:20,w:10,h:4,rotation:90,group:'pair'},
  {id:'b',name:'Hole',kind:'circle',x:20,y:22,w:4,h:4,group:'pair'}
 ];
 const args={face:'back',ids:['b'],operation:'position'};
 const moved=await call('edit_selection',{...args,project:p,x:40.5});
 assert.ok(!moved.isError,JSON.stringify(moved));
 const project=moved.structuredContent.project;
 assert.deepEqual(project.layouts.back,p.layouts.back.map(q=>({...q,x:q.x+102.5})));
 const raised=await call('edit_selection',{...args,project,y:20});
 assert.deepEqual(raised.structuredContent.project.layouts.back,p.layouts.back.map(q=>({...q,x:q.x+102.5,y:q.y+3})));
});

test('MCP accepts standalone internal features and exports no through-cut',async()=>{
 const project=newProject();
 const feature={id:'pad',name:'Pad',kind:'internal',x:30,y:40,w:10,h:10,guide:{innerWidth:10,innerHeight:10,wall:1,height:2,offsetX:0,offsetY:0,fence:false,distanceFromFace:5}};
 const result=await call('replace_layout',{project,face:'control',shapes:[feature]});
 assert.deepEqual(result.structuredContent.project.layouts.control,[feature]);
 const exported=await call('export_package',{project:result.structuredContent.project});
 const files=unzipSync(Buffer.from(exported.content.find((x:any)=>x.type==='resource').resource.blob,'base64'));
 const path=Object.keys(files).find(k=>k.endsWith('/2d/control-surface.svg'))!;
 assert.doesNotMatch(strFromU8(files[path]),/<polygon|<circle/);
});

test('MCP resize respects the registration selected on a Back group',async()=>{
 const p=newProject();p.layouts.back=[30,60].map(x=>({id:String(x),name:'Opening',kind:'rect',x,y:20,w:10,h:5,group:'g'}));
 const args={face:'back',ids:['30']};
 const registered=await call('edit_selection',{...args,project:p,operation:'registration',referencePoint:'top-right'});
 assert.ok(!registered.isError);
 const result=await call('edit_selection',{...args,project:registered.structuredContent.project,operation:'resize',dimension:'w',value:14});
 assert.ok(!result.isError);
 assert.deepEqual(result.structuredContent.project.layouts.back.map((q:Shape)=>q.x),[30,60]);
});
