import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'manifold-3d';
import {internalFeature,newProject,issues,parseProject} from '../src/model';
import {buildAssembly} from '../src/geometry';
import {layoutDXF,layoutSVG} from '../src/export';
import {layoutPDF,printPages} from '../src/print-template';
import {patternOnFace,pasteSelection} from '../src/editing';
import {shapeBounds,rotateSelection} from '../src/layout';

const wasm=await Module();wasm.setup();
test('standalone pads and blind pockets use local thickness on every face',()=>{
 const p=newProject();Object.assign(p.enclosure,{angle:0,plate:2});
 const original=buildAssembly(wasm,p);
 for(const face of ['control','front','back','bottom'] as const){
  const q=internalFeature(p,face),part=face==='bottom'?'bottom':'shell',wall=face==='bottom'?2:3;
  assert.equal(q.guide!.distanceFromFace,wall+2);
  p.layouts[face]=[q];
  for(const offset of [2,0,-1]){
   q.guide!.distanceFromFace=wall+offset;
   assert.deepEqual(issues(p),[]);
   const delta=buildAssembly(wasm,p)[part].volume-original[part].volume;
   assert.ok(Math.abs(delta-offset*100)<.001,face+' '+delta);
  }
  p.layouts[face]=[];
 }
});
test('an independent hole stays open through a raised pad',()=>{
 const p=newProject();p.enclosure.angle=0;
 const q=internalFeature(p,'control');q.guide!.distanceFromFace=9;
 p.layouts.control=[q,{id:'hole',kind:'circle',name:'Hole',x:89,y:54,w:2,h:2}];
 const m=buildAssembly(wasm,p).shell;
 const solid=new wasm.Manifold(new wasm.Mesh({numProp:3,vertProperties:m.positions,triVerts:m.indices}));
 try{
  assert.equal(solid.rayCast([90,55,52],[90,55,39]).length,0);
  assert.equal(solid.rayCast([93,55,52],[93,55,39]).length,2);
 }finally{solid.delete();}
});
test('internal profiles appear only as dashed print references, never as cutting contours',()=>{
 const p=newProject(),q=internalFeature(p,'bottom');
 const svg=layoutSVG(p,'bottom'),dxf=layoutDXF(p,'bottom');
 q.guide!.fence=true;p.layouts.bottom=[q];
 assert.equal(layoutSVG(p,'bottom'),svg);assert.equal(layoutDXF(p,'bottom'),dxf);
 const html=printPages(p,'bottom','Letter',wasm,true);
 assert.equal(html.match(/<polygon/g)?.length,2);
 assert.match(new TextDecoder().decode(layoutPDF(p,['bottom'],'Letter',wasm,true)),/1.2 0.65/);
 assert.deepEqual(parseProject(JSON.stringify(p)),p);
 delete q.guide!.distanceFromFace;
 assert.throws(()=>parseProject(JSON.stringify(p)),/distance from face/);
});
test('polygons, circles and posts transform and copy independently',()=>{
 const p=newProject(),q=internalFeature(p,'control'),g=q.guide!;
 p.layouts.control=[q];
 g.outline={kind:'polygon',points:[[-5,-2],[5,-2],[0,2]]};
 rotateSelection([q],90);
 assert.equal(shapeBounds(q).w,4);
 const copy=pasteSelection([q],'control','back',p)[0];
 assert.equal(copy.kind,'internal');assert.notEqual(copy.guide,g);
 const pattern=patternOnFace([q],{kind:'rectangular',columns:2,rows:1,dx:20,dy:20},p,'control');
 assert.notEqual(pattern[0].guide,g);
 const volume=buildAssembly(wasm,newProject()).shell.volume;
 for(const outline of [g.outline,{kind:'circle' as const},{kind:'posts' as const,posts:[{x:0,y:0,diameter:6,bore:2.5,boreDepth:2}]}]){
  g.outline=outline;
  assert.deepEqual(parseProject(JSON.stringify(p)),p);
  assert.ok(buildAssembly(wasm,p).shell.volume>volume);
 }
 q.y=0;assert.ok(issues(p).length);
});
