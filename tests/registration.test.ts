import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,parseProject,type Shape} from '../src/model';
import {registration,setRegistration,selectionPosition,setSelectionPosition,resizeAtRegistration,setSelectionDimension,deleteSelection,groupSelection,rotateOnFace,detachedSelection,duplicateShapes} from '../src/editing';
import {cutoutCenter} from '../src/layout';

const shape=(id='a',x=10):Shape=>({id,name:id,kind:'rect',x,y:20,w:12,h:8});
test('registration changes the readout only, then anchors size edits in visible axes',()=>{
 for(const face of ['back','front','control','bottom'] as const)for(const mirror of [false,true]){
  const left=face==='back'||face==='bottom'&&mirror?78:10;
  for(const [point,x,y] of [['bottom-left',left,20],['bottom-right',left+12,20],['top-left',left,28],['top-right',left+12,28],['center',left+6,24]] as const){
   const a=shape(),items=[a],pos=()=>selectionPosition(items,face,100,mirror);
   assert.deepEqual(pos(),{x:left,y:20});
   setRegistration(items,point);
   assert.deepEqual(pos(),{x,y});assert.equal(a.x,10);assert.equal(a.y,20);
   setSelectionPosition(items,face,100,{x:60.5,y:40.25},mirror);
   for(const key of ['w','h'] as const)resizeAtRegistration(items,face,100,mirror,()=>setSelectionDimension(items,key,16));
   assert.deepEqual(pos(),{x:60.5,y:40.25});
  }
 }
});
test('group registration survives project reload, copying and removal of its owner independently of members',()=>{
 const p=newProject(),items=[shape(),shape('b',30),shape('c',50)];p.layouts.control=items;
 setRegistration([items[1]],'center');groupSelection(items,true);setRegistration(items,'top-right');
 const loaded=parseProject(JSON.stringify(p)).layouts.control;
 assert.equal(registration(loaded),'top-right');
 assert.equal(registration(detachedSelection([loaded[1]])),'center');
 const copy=duplicateShapes(loaded);setRegistration(copy,'center');
 assert.equal(registration(loaded),'top-right');
 const rest=deleteSelection(loaded,new Set(['a']));
 assert.equal(registration(rest),'top-right');
 resizeAtRegistration(rest,'control',180,false,()=>setSelectionDimension(rest,'w',20));
 assert.deepEqual(selectionPosition(rest,'control',180),{x:62,y:28});
 assert.equal(rest[1].x-rest[0].x,20);
 groupSelection(rest,false);assert.equal(registration([rest[0]]),'center');
 assert.ok(rest.every(q=>!q.groupReferencePoint));
 assert.throws(()=>parseProject(JSON.stringify(p).replace('top-right','other')),/registration/);
});
test('circle uses aperture diameter, standalone features use outline and rotation stays centered',()=>{
 const q=shape(),items=[q];q.kind='circle';q.h=q.w;
 q.guide={innerWidth:24,innerHeight:16,wall:1,height:2,offsetX:2,offsetY:0};
 setRegistration(items,'center');
 resizeAtRegistration(items,'control',180,false,()=>setSelectionDimension(items,'w',6));
 assert.deepEqual(selectionPosition(items,'control',180),{x:16,y:26});
 q.kind='internal';q.guide.offsetX=0;q.guide.distanceFromFace=5;
 setRegistration(items,'top-left');assert.deepEqual(selectionPosition(items,'control',180),{x:4,y:34});
 const before=cutoutCenter(items);rotateOnFace(items,90,'control');
 assert.deepEqual(cutoutCenter(items),before);
 assert.deepEqual(selectionPosition(items,'control',180),{x:8,y:38});
});
