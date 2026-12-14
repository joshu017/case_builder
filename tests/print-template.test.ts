import Module from 'manifold-3d';
const kernel=await Module();
kernel.setup();
import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,faceSize} from '../src/model';
import {layoutPDF,templatePlan} from '../src/print-template';

test('rear template has physical Letter dimensions, mirrored opening and true mm scale',()=>{
 const p=newProject();
 p.layouts.back=[{id:'hole',name:'Hole',kind:'circle',x:20,y:10,w:10,h:10}];
 const pdf=new TextDecoder().decode(layoutPDF(p,['back'],'Letter',kernel));
 assert.match(pdf,/\/MediaBox \[0 0 792 612\]/);
 assert.match(pdf,/\/PrintScaling \/None/);
 const scale=Number(pdf.match(/([\d.]+) 0 0 [\d.]+ 0 0 cm/)![1]);
 assert.ok(Math.abs(180*scale*25.4/72-180)<.0001);
 assert.match(pdf,/160 15 m\n/); // rightmost point of the mirrored circle
 const xref=Number(pdf.match(/startxref\n(\d+)/)![1]);
 assert.equal(pdf.slice(xref,xref+4),'xref');
});

test('oversize sloped template covers the full face with 10 mm overlap',()=>{
 const p=newProject();p.enclosure.width=250;p.enclosure.depth=240;
 const t=templatePlan(p,'control','A4'),face=faceSize(p,'control');
 assert.equal(t.count,2);
 assert.ok(Math.abs(t.tileH*t.rows-10*(t.rows-1)-face.h)<1e-6);
 assert.equal(t.tileW*t.cols-10*(t.cols-1),face.w);
 const pdf=new TextDecoder().decode(layoutPDF(p,['control'],'A4',kernel));
 assert.equal(pdf.match(/\/Face Do/g)?.length,2);
 assert.match(pdf,/Row 2 of 2/);
});

import {isPrintShortcut} from '../src/print-face';
test('only plain Ctrl+P or Command+P on a face replaces browser printing',()=>{
 const key=(mods:Partial<KeyboardEvent>)=>({key:'p',...mods} as KeyboardEvent);
 for(const tab of ['control','front','back','bottom']){
  assert.ok(isPrintShortcut(key({ctrlKey:true}),tab));
  assert.ok(isPrintShortcut(key({metaKey:true,key:'P'}),tab));
 }
 for(const tab of ['assembly','manufacturing'])assert.ok(!isPrintShortcut(key({ctrlKey:true}),tab));
 for(const mods of [{ctrlKey:false},{shiftKey:true},{altKey:true},{key:'s'},{defaultPrevented:true},{isComposing:true}])
  assert.ok(!isPrintShortcut(key({ctrlKey:true,...mods}),'control'));
});

import {printPages} from '../src/print-template';
test('direct print fallback shares PDF scale, Back orientation, tiles and bottom hardware',()=>{
 const p=newProject();
 p.layouts.back=[{id:'a',name:'Port',kind:'circle',x:20,y:15,w:10,h:10}];
 const rear=printPages(p,'back','Letter',kernel);
 assert.match(rear,/size:279.4mm 215.9mm/);
 assert.match(rear,/cx="155" cy="20" r="5"/);
 assert.equal(printPages(p,'bottom','A4',kernel).match(/stroke-dasharray/g)?.length,4);
 p.enclosure.width=250;p.enclosure.depth=240;
 assert.equal(printPages(p,'control','A4',kernel).match(/50 mm scale check/g)?.length,2);
});

test('Bottom prints a shared fence once, with both edges and solid through holes',()=>{
 const p=newProject();
 p.layouts.bottom=[30,40].map(x=>({id:String(x),name:'Hole',kind:'circle',group:'pair',x,y:30,w:4,h:4}));
 p.layouts.bottom[0].groupGuide={rotation:0,guide:{innerWidth:20,innerHeight:12,wall:1,height:2,offsetX:1,offsetY:2}};
 const pdf=new TextDecoder().decode(layoutPDF(p,['bottom'],'Letter',kernel));
 const guides=pdf.split('[1.2 0.65] 0 d\n')[1].split('Q\n')[0];
 assert.equal(guides.match(/h S/g)?.length,2);
 assert.match(guides,/28 28 m/);
 assert.match(guides,/27 27 [ml]/);
 assert.match(pdf,/Q\n34 32 m/);
 const html=printPages(p,'bottom','Letter',kernel);
 assert.equal(html.match(/<polygon/g)?.length,2);
 assert.match(html,/27 27/);
});

test('Back mirrors post profiles and pilots with their rotated cutout',()=>{
 const p=newProject();
 p.layouts.back=[{id:'a',name:'Post',kind:'circle',x:40,y:20,w:4,h:4,rotation:90,
  guide:{innerWidth:20,innerHeight:20,wall:1,height:2,offsetX:0,offsetY:1,distanceFromFace:10,
   outline:{kind:'posts',posts:[{x:5,y:2,diameter:5,bore:2.5,boreDepth:4}]}}}];
 const pdf=new TextDecoder().decode(layoutPDF(p,['back'],'Letter',kernel));
 assert.match(pdf,/138.5 27 m/);
 assert.match(pdf,/142.25 27 m/);
 const html=printPages(p,'back','Letter',kernel);
 assert.match(html,/cx="141" cy="27" r="1.25"/);
});

test('inside Bottom mirrors the drawing and offset guide, keeps text readable and leaves the model alone',()=>{
 const p=newProject();
 p.layouts.bottom=[{id:'a',name:'Hole',kind:'circle',x:20,y:15,w:10,h:10,
  guide:{innerWidth:18,innerHeight:14,wall:1,height:2,offsetX:2,offsetY:0}}];
 const before=structuredClone(p);
 const pdf=new TextDecoder().decode(layoutPDF(p,['bottom'],'Letter',kernel,true));
 assert.match(pdf,/Bottom \/ Inside/);
 assert.match(pdf,/159.5 20 m/);
 assert.match(pdf,/161.5 13 m/);
 const page=printPages(p,'bottom','Letter',kernel,true);
 assert.match(page,/Bottom \/ Inside/);
 assert.match(page,/cx="154.5" cy="20" r="5"/);
 assert.match(page,/161.5 13/);
 assert.match(printPages(p,'bottom','Letter',kernel),/cx="25" cy="20" r="5"/);
 assert.deepEqual(layoutPDF(p,['control','back','front'],'A4',kernel,true),layoutPDF(p,['control','back','front'],'A4',kernel));
 assert.deepEqual(p,before);
});
