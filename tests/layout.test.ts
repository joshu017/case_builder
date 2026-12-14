import test from 'node:test';import assert from 'node:assert/strict';
import {pasteAcrossFaces,faceAnchorX,setSelectionDimension,cutoutCenter,rotateSelection,bounds,shapeBounds,arrange,marqueeSelection,rectangleOutline,selectionUnits} from '../src/layout';
import {defaultComponents,type Shape,newProject,parseProject,issues} from '../src/model';
const q=(id:string,x:number,y:number,w=10,h=6,group?:string):Shape=>({id,name:id,kind:'rect',x,y,w,h,...(group?{group}:{})});
test('alignment anchors to selection order, distribution keeps extremes and centering preserves group spacing',()=>{
 const a=q('a',20,30),b=q('b',60,50,20,10),c=q('c',110,70,6,4);
 arrange([b,a,c],'align-horizontal',{w:180,h:110});assert.equal(b.y,50);assert.equal(a.y,52);assert.equal(c.y,53);
 arrange([a,b,c],'distribute-horizontal',{w:180,h:110});assert.equal(a.x,20);assert.equal(c.x,110);assert.equal(b.x,59);
 const gap=b.x-a.x;arrange([a,b,c],'center-horizontal',{w:200,h:110});assert.equal(b.x-a.x,gap);assert.equal(a.x,52);assert.equal(c.x+c.w,148);
});
test('groups align and distribute as intact units; marquee includes full touched groups',()=>{
 const a=q('a',20,20,6,6,'g'),b=q('b',20,40,6,6,'g'),c=q('c',60,70);
 assert.equal(selectionUnits([a,b,c]).length,2);arrange([c,a,b],'align-horizontal',{w:180,h:110});assert.equal(b.y-a.y,20);assert.equal((a.y+b.y+6)/2,c.y+3);
 assert.deepEqual(marqueeSelection([a,b,c],{x:a.x-1,y:a.y-1,w:8,h:8}),['a','b']);
});
test('rectangle corner outlines preserve exact extents, portable decimals and validate excessive radii',()=>{
 const p=newProject(),shape={...q('usb',30.1234567,20.456789,9.2,3.2),corner:'fillet' as const,radius:1.6};p.layouts.back=[shape];
 assert.deepEqual(parseProject(JSON.stringify(p)),p);const poly=rectangleOutline(shape);assert.ok(poly.length>8);assert.equal(Math.min(...poly.map(p=>p[0])),shape.x);assert.equal(Math.max(...poly.map(p=>p[1])),shape.y+shape.h);
 shape.radius=1.7;assert.ok(issues(p).some(x=>x.includes('corner size')));
});
test('out-of-range alignment fails without partially moving a selection',()=>{const a=q('a',1,1,2,2),b=q('b',40,40,50,50),old=structuredClone([a,b]);assert.throws(()=>arrange([a,b],'align-horizontal',{w:180,h:110}),/coordinate range/);assert.deepEqual([a,b],old);});

test('default USB-C library is available to existing projects without adding guides or mutating custom components',async()=>{
 const {componentLibrary,defaultComponents}=await import('../src/model');const p=newProject(),c=componentLibrary(p).find(c=>c.id==='builtin-usb-c-port')!;assert.ok(c);assert.equal(c.shapes[0].corner,'fillet');assert.equal(c.shapes[0].guide,undefined);assert.equal(p.components.length,0);p.components.push(structuredClone(c));p.components[0].shapes[0].w=10;assert.equal(componentLibrary(p).filter(x=>x.id===c.id).length,1);assert.equal(defaultComponents()[0].shapes[0].w,9.4);assert.deepEqual(parseProject(JSON.stringify(p)),p);
});

test('hardware margins protect only top/bottom on both faces; sides still enforce face bounds',()=>{
 for(const face of ['control','back'] as const){const p=newProject(),shape=q('edge',1,20,5,5);p.layouts[face]=[shape];assert.deepEqual(issues(p),[]);
 shape.x=174;assert.deepEqual(issues(p),[]);shape.x=176;assert.ok(issues(p).some(x=>x.includes('side edge')));
 shape.x=1;shape.y=1;assert.ok(issues(p).some(x=>x.includes('top/bottom hardware margin')));
 shape.x=2;shape.y=20;shape.guide={innerWidth:7,innerHeight:7,wall:1,height:2,offsetX:0,offsetY:0};assert.deepEqual(issues(p),[]);
 shape.x=1;assert.ok(issues(p).some(x=>x.includes('side edge')));
 }
});

test('button and potentiometer presets use requested holes and fences; slider has no mounting cutouts',async()=>{
 const {defaultComponents,componentLibrary}=await import('../src/model');const all=defaultComponents();const button=all.find(c=>c.id==='builtin-button-12mm')!.shapes[0],pot=all.find(c=>c.id==='builtin-potentiometer-20k')!.shapes[0];assert.equal(button.w,7.2);assert.equal(button.kind,'circle');assert.deepEqual(button.guide,{innerWidth:12,innerHeight:12,wall:1,height:2,offsetX:0,offsetY:0,distanceFromFace:1.6});assert.equal(pot.w,7.2);assert.equal(pot.h,7.2);assert.equal(pot.kind,'circle');assert.deepEqual(pot.guide,{innerWidth:12,innerHeight:10,wall:1,height:2,offsetX:0,offsetY:0,fence:true,outline:{kind:'rect'}});
 const fader=all.find(c=>c.id==='builtin-behringer-fader-60mm')!;assert.equal(fader.shapes.length,1);const p=newProject();p.components=[structuredClone(fader)];p.components[0].shapes.push({...pot,id:'fader-mount-front'});assert.equal(componentLibrary(p).find(c=>c.id===fader.id)!.shapes.length,1);assert.equal(p.components[0].shapes.length,2);
});

test('patterns preserve independent guides/groups, spacing and circular endpoints without mutating originals',async()=>{
 const {patternCopies}=await import('../src/layout');const a=q('a',60,50,4,4,'g'),b=q('b',60,60,4,4,'g');a.guide={innerWidth:6,innerHeight:6,wall:1,height:2,offsetX:.2,offsetY:0};const source=[a,b],before=structuredClone(source);
 const rect=patternCopies(source,{kind:'rectangular',columns:3,rows:2,dx:12.5,dy:20});assert.equal(rect.length,10);assert.equal(rect[0].x,72.5);assert.equal(rect[0].group,rect[1].group);assert.notEqual(rect[0].group,rect[2].group);assert.notEqual(rect[0].guide,a.guide);
 const ring=patternCopies([a],{kind:'circular',count:4,centerX:52,centerY:52,angle:360});assert.equal(ring.length,3);assert.ok(Math.abs(ring[0].x-50)<1e-8);assert.ok(Math.abs(ring[0].y-60)<1e-8);assert.equal(ring[0].w,4);assert.deepEqual(ring[0].guide,a.guide);
 const arc=patternCopies([a],{kind:'circular',count:3,centerX:52,centerY:52,angle:-180});assert.ok(Math.abs(arc[1].x-40)<1e-8);
 assert.throws(()=>patternCopies(source,{kind:'rectangular',columns:20,rows:20,dx:1,dy:1},{w:70,h:70}),/beyond this face/);assert.throws(()=>patternCopies([a],{kind:'circular',count:3,centerX:62,centerY:52,angle:360}),/radius/);assert.deepEqual(source,before);
});

test('geometry margins accept exact boundaries in the clear middle span',async()=>{const {faceMargins,faceSize}=await import('../src/model');const p=newProject();for(const face of ['control','back'] as const){const m=faceMargins(p,face);assert.ok(m.top<11&&m.bottom<11);p.layouts[face]=[q('edge',50,m.bottom,4,4),q('upper',60,faceSize(p,face).h-m.top-4,4,4)];}assert.deepEqual(issues(p),[]);});

test('rotation moves groups rigidly about their shared center, preserves spacing and reverses',()=>{
 const items=[q('a',30,30,12,6,'g'),q('b',60,40,8,10,'g')],original=structuredClone(items),b=bounds(items);
 rotateSelection(items,90);assert.equal(items[0].rotation,90);assert.equal(items[1].rotation,90);
 const after=bounds(items);assert.ok(Math.abs(after.x+after.w/2-b.x-b.w/2)<1e-8);assert.ok(Math.abs(after.y+after.h/2-b.y-b.h/2)<1e-8);
 assert.equal(shapeBounds(items[0]).w,6);assert.equal(shapeBounds(items[0]).h,12);
 rotateSelection(items,-90);items.forEach((a,i)=>{assert.ok(Math.abs(a.x-original[i].x)<1e-8);assert.ok(Math.abs(a.y-original[i].y)<1e-8);assert.equal(a.rotation,0);});
 rotateSelection(items,37.5);const p=newProject();p.layouts.control=items;assert.deepEqual(parseProject(JSON.stringify(p)),p);
});

test('OLED and joystick alignment ignores offset fences and screw-post footprints',()=>{
 const joystick=structuredClone(defaultComponents().find(c=>c.id==='builtin-joystick')!.shapes[0]),oled=structuredClone(defaultComponents().find(c=>c.id==='builtin-oled-128x32')!.shapes[0]);
 joystick.x=91.7;joystick.y=40.065;joystick.rotation=90;joystick.group='joy';oled.x=88.1;oled.y=80.816;oled.group='oled';
 const guide=structuredClone(oled.guide),posts=structuredClone(joystick.guide),beforeY=oled.y;
 arrange([joystick,oled],'align-vertical',{w:180,h:110});assert.ok(Math.abs(cutoutCenter([oled]).x-103.1)<1e-10);assert.equal(oled.y,beforeY);assert.equal(joystick.x,91.7);assert.deepEqual(oled.guide,guide);assert.deepEqual(joystick.guide,posts);
 arrange([oled,joystick],'align-horizontal',{w:180,h:110});assert.equal(cutoutCenter([oled]).y,cutoutCenter([joystick]).y);
 arrange([oled],'center-horizontal',{w:180,h:110});assert.equal(cutoutCenter([oled]).x,90);
 const third=q('third',130,40);arrange([joystick,oled,third],'distribute-horizontal',{w:180,h:110});const xs=[joystick,oled,third].map(q=>cutoutCenter([q]).x).sort((a,b)=>a-b);assert.ok(Math.abs(xs[1]-(xs[0]+xs[2])/2)<1e-10);
});

test('library order stays fixed as defaults are embedded or replaced on placement',async()=>{
 const {componentLibrary}=await import('../src/model');const p=newProject();p.components=[{id:'custom-b',name:'B',shapes:[q('b',0,0)]},{id:'custom-a',name:'A',shapes:[q('a',0,0)]}];const before=componentLibrary(p).map(c=>c.id);
 for(const builtin of defaultComponents().reverse()){p.components.push(structuredClone(builtin));assert.deepEqual(componentLibrary(p).map(c=>c.id),before);}
 const saved=p.components.find(c=>c.id==='builtin-usb-c-port')!;saved.shapes[0].w=10;assert.equal(componentLibrary(p).find(c=>c.id===saved.id)!.shapes[0].w,10);
 p.components=p.components.filter(c=>c.id!==saved.id);p.components.push(saved);assert.deepEqual(componentLibrary(p).map(c=>c.id),before);
});

test('rotated fader can move down through zero anchor and round-trip safely',async()=>{
 const {cutoutMoveDelta}=await import('../src/layout');
 const p=newProject(),f=structuredClone(defaultComponents().find(c=>c.id==='builtin-behringer-fader-60mm')!.shapes[0]);
 Object.assign(f,{x:80,y:0,rotation:90});p.layouts.back=[f];
 const delta=cutoutMoveDelta([f],0,-8);assert.equal(delta.dy,-8);f.y+=delta.dy;
 assert.equal(f.y,-8);assert.ok(shapeBounds(f).y>12);assert.deepEqual(issues(p),[]);
 assert.deepEqual(parseProject(JSON.stringify(p)),p);
 arrange([f],'center-vertical',{w:180,h:50});assert.equal(f.y,-8);
});
test('corner resizing fixes the opposite rotated corner and preserves circle roundness',async()=>{
 const {resizeCutout,rotatePoint}=await import('../src/layout');
 const a=q('resize',40,40,20,10);a.rotation=37;
 const fixed=rotatePoint(a,[a.x,a.y]),target=rotatePoint(a,[a.x+30,a.y+15]);
 const b=resizeCutout(a,2,{x:target[0],y:target[1]}),after=rotatePoint(b,[b.x,b.y]);
 assert.ok(Math.hypot(after[0]-fixed[0],after[1]-fixed[1])<1e-8);assert.ok(Math.abs(b.w-30)<1e-8);assert.ok(Math.abs(b.h-15)<1e-8);
 const circle={...q('circle',20,20,10,10),kind:'circle' as const};
 const c=resizeCutout(circle,2,{x:40,y:35});assert.equal(c.w,c.h);assert.equal(c.w,17.5);assert.equal(c.x,20);assert.equal(c.y,20);
 const rounded={...a,corner:'fillet' as const,radius:3};assert.ok(resizeCutout(rounded,2,{x:40,y:40}).w>=6);
});

test('rear-view pointer conversion is reversible while control view is unchanged',async()=>{
 const {faceViewX}=await import('../src/layout');
 for(const x of [-8,0,14,90,170,190]){
  assert.equal(faceViewX('back',180,faceViewX('back',180,x)),x);
  assert.equal(faceViewX('control',180,x),x);
 }
});

test('rear rectangular patterns accept signed model pitch and advance right on screen',async()=>{
 const {patternCopies,faceViewX}=await import('../src/layout');
 const source=q('rear',100,20,7,7),before=structuredClone(source);
 const copies=patternCopies([source],{kind:'rectangular',columns:4,rows:1,dx:-15,dy:25});
 assert.deepEqual(copies.map(q=>q.x),[85,70,55]);
 assert.deepEqual(copies.map(q=>faceViewX('back',180,q.x+q.w/2)-faceViewX('back',180,source.x+source.w/2)),[15,30,45]);
 assert.deepEqual(source,before);
 for(const dx of [0,NaN,Infinity])assert.throws(()=>patternCopies([source],{kind:'rectangular',columns:4,rows:1,dx,dy:25}),/spacing/);
});

test('face edge resizing maps screen direction to width, slope depth and rear height',async()=>{
 const {resizeFaceDimensions}=await import('../src/layout'),e={width:180,depth:110,height:50,angle:30},c=Math.cos(Math.PI/12);
 const top=resizeFaceDimensions(e,'control','n',0,-10);
 assert.ok(Math.abs(top.depth-(110+10*c))<1e-10);assert.equal(top.height,50);assert.ok(Math.abs(top.y+10)<1e-10);
 const left=resizeFaceDimensions(e,'back','w',-12.5,0);assert.equal(left.width,192.5);assert.equal(left.x,-12.5);assert.equal(left.depth,110);
 const corner=resizeFaceDimensions(e,'back','se',5,7.25);assert.equal(corner.width,185);assert.equal(corner.height,57.25);
 const min=resizeFaceDimensions(e,'control','se',-1000,-1000);assert.equal(min.width,34);assert.ok(Math.abs(min.depth-35)<1e-10);
 assert.deepEqual(e,{width:180,depth:110,height:50,angle:30});
});

test('exclusion outlines merge overlapping strips and supports without internal boundaries',async()=>{
 const {exclusionOutline}=await import('../src/layout');
 const loops=exclusionOutline([{x:0,y:0,w:100,h:3},{x:0,y:0,w:16,h:8},{x:84,y:0,w:16,h:8}]);
 assert.equal(loops.length,1);assert.equal(loops[0].length,8);
 const area=Math.abs(loops[0].reduce((v,p,i)=>{const n=loops[0][(i+1)%loops[0].length];return v+p[0]*n[1]-n[0]*p[1];},0))/2;
 assert.equal(area,460);
 assert.equal(exclusionOutline([{x:0,y:0,w:10,h:3},{x:0,y:7,w:10,h:3}]).length,2);
});
test('front exterior coordinates and perimeter resize retain the symmetric angle',async()=>{
 const {resizeFaceDimensions,faceViewX}=await import('../src/layout');
 const e={width:180,depth:110,height:50,angle:10};
 const resized=resizeFaceDimensions(e,'front','se',5,3);
 assert.equal(resized.width,185);assert.ok(Math.abs(resized.height-53)<1e-9);assert.equal(resized.depth,110);
 assert.equal(faceViewX('front',180,25),25);assert.equal(faceViewX('back',180,25),155);
});
test('support collisions use cutout contours instead of bounding-box corners',async()=>{
 const {cutoutHitsBox,guideHitsBox}=await import('../src/component-outline');
 const box={x:0,y:0,w:10,h:10},circle={...q('circle',9,9,10,10),kind:'circle' as const};
 assert.equal(cutoutHitsBox(circle,box),false);assert.equal(cutoutHitsBox(circle,box,1),true);
 circle.x=7;circle.y=7;assert.equal(cutoutHitsBox(circle,box),true);
 circle.x=10;circle.y=0;assert.equal(cutoutHitsBox(circle,box),false,'tangent is not overlap');
 const rounded={...q('round',9,9,10,10),corner:'fillet' as const,radius:5};assert.equal(cutoutHitsBox(rounded,box),false);
 const rotated={...q('rotated',8,8,10,2),rotation:45};assert.equal(cutoutHitsBox(rotated,{x:8,y:12,w:.2,h:.2}),false);
 const posts={...q('posts',0,0,4,4),guide:{innerWidth:20,innerHeight:20,offsetX:0,offsetY:0,wall:1,height:2,fence:false,distanceFromFace:10,outline:{kind:'posts' as const,posts:[{x:-8,y:0,diameter:5,bore:2.5,boreDepth:4},{x:8,y:0,diameter:5,bore:2.5,boreDepth:4}]}}};
 assert.equal(guideHitsBox(posts,{x:0,y:0,w:4,h:4}),false,'empty space between posts is not a post');
 assert.equal(guideHitsBox(posts,{x:9,y:1,w:1,h:1}),true);
});
test('Front circle clears a support corner but real intersections still block export',async()=>{
 const {faceSupportKeepouts}=await import('../src/model');const p=newProject();p.enclosure.height=80;
 const zone=faceSupportKeepouts(p,'front')[0];const circle={...q('corner',zone.x+zone.w-.1,zone.y+zone.h-.1,10,10),kind:'circle' as const};p.layouts.front=[circle];
 assert.deepEqual(issues(p),[]);
 circle.x-=2;circle.y-=2;assert.ok(issues(p).some(s=>s.includes('screw support exclusion')));
});
test('patterns have no fixed count cap and reject actual face overflow',async()=>{
 const {patternCopies}=await import('../src/layout');const source=q('many',5,5,2,2);
 const row=patternCopies([source],{kind:'rectangular',columns:21,rows:1,dx:7,dy:25},{w:180,h:60});assert.equal(row.length,20);
 const grid=patternCopies([source],{kind:'rectangular',columns:25,rows:20,dx:3,dy:3},{w:180,h:110});assert.equal(grid.length,499);
 const p=newProject();p.layouts.control=[source,...grid];assert.equal(parseProject(JSON.stringify(p)).layouts.control.length,500);
 const ring=patternCopies([q('ring',70,50,1,1)],{kind:'circular',count:501,centerX:50,centerY:50,angle:360},{w:100,h:100});assert.equal(ring.length,500);
 assert.throws(()=>patternCopies([source],{kind:'rectangular',columns:1000000000000,rows:1,dx:7,dy:25},{w:180,h:60}),/beyond this face/);
 assert.throws(()=>patternCopies([source],{kind:'rectangular',columns:2.5,rows:1,dx:7,dy:25},{w:180,h:60}),/whole-number/);
 assert.throws(()=>patternCopies([source],{kind:'circular',count:25,centerX:1,centerY:1,angle:360},{w:180,h:60}),/beyond this face/);
});
test('edge alignment anchors cutout bounds and moves rotated groups rigidly',()=>{
 for(const action of ['align-left','align-right','align-top','align-bottom','align-horizontal','align-vertical']){
  const anchor=q('anchor',40,40,20,10),a={...q('a',80,70,10,6,'group'),rotation:30},b=q('b',100,80,5,5,'group');
  a.guide={innerWidth:50,innerHeight:40,offsetX:20,offsetY:10,wall:1,height:2};const before=[b.x-a.x,b.y-a.y];
  arrange([anchor,a,b],action,{w:180,h:130});assert.deepEqual([b.x-a.x,b.y-a.y],before);assert.equal(anchor.x,40);assert.equal(anchor.y,40);
  const box=bounds([a,b]);const expected=action==='align-left'?box.x:action==='align-right'?box.x+box.w:action==='align-top'?box.y+box.h:action==='align-bottom'?box.y:action==='align-horizontal'?box.y+box.h/2:box.x+box.w/2;
  const target=action==='align-left'?40:action==='align-right'?60:action==='align-top'?50:action==='align-bottom'?40:action==='align-horizontal'?45:50;assert.ok(Math.abs(expected-target)<1e-8);
 }
});

test('batch dimensions retain individual centers, rotations, groups and guides atomically',()=>{
 const a={...q('a',10,20,4,20,'g'),corner:'fillet' as const,radius:2,rotation:90},b={...q('b',30,40,6,30,'g'),rotation:270};
 const centers=[a,b].map(v=>cutoutCenter([v]));
 setSelectionDimension([a,b],'h',40.5);
 assert.deepEqual([a.h,b.h],[40.5,40.5]);assert.deepEqual([a,b].map(v=>cutoutCenter([v])),centers);assert.equal(a.radius,2);assert.equal(b.rotation,270);assert.equal(a.group,'g');
 const before=JSON.stringify([a,b]);assert.throws(()=>setSelectionDimension([b,a],'w',3),/corner size/);assert.equal(JSON.stringify([a,b]),before);
 const circle={...q('c',3,4),kind:'circle' as const,w:7,h:7};const center=cutoutCenter([circle]);setSelectionDimension([circle],'w',9.2);assert.equal(circle.h,9.2);assert.deepEqual(cutoutCenter([circle]),center);
});

test('rear inspector X starts at the exterior left and increases rightward',()=>{
 assert.equal(faceAnchorX('back',180,10,170),0);
 assert.equal(faceAnchorX('back',180,10,160),10);
 assert.equal(faceAnchorX('back',180,10,0),170);
 for(const x of [-10,0,7.25,170])assert.equal(faceAnchorX('back',180,10,faceAnchorX('back',180,10,x)),x);
 assert.equal(faceAnchorX('front',180,10,7.25),7.25);assert.equal(faceAnchorX('control',180,10,7.25),7.25);
});

test('cross-face paste preserves dimensions and independent guides while fitting target view',()=>{
 const a={...q('a',100,70,12,8,'g'),rotation:30,guide:{innerWidth:20,innerHeight:15,wall:1,height:2,offsetX:3,offsetY:1}},b=q('b',130,70,4,4,'g');
 const source=[a,b],before=JSON.stringify(source),copies=pasteAcrossFaces(source,'control','bottom',{w:180,h:90});
 assert.equal(copies[0].w,12);assert.equal(copies[1].x-copies[0].x,30);assert.equal(copies[0].group,'g');assert.equal(copies[0].rotation,30);assert.notEqual(copies[0].guide,a.guide);assert.equal(JSON.stringify(source),before);
 const mirrored=pasteAcrossFaces(source,'control','back',{w:180,h:40});assert.equal(mirrored[0].rotation,-30);assert.equal(mirrored[0].guide!.offsetX,-3);assert.ok(bounds(mirrored).x>=0);assert.ok(bounds(mirrored).y>=0);
});

test('D-sub taper is a rounded asymmetric contour and survives rotation',async()=>{
 const {rectangleOutline}=await import('../src/layout');
 const q=structuredClone(defaultComponents().find(c=>c.id==='builtin-db25-male')!.shapes[0]);
 const points=rectangleOutline(q),top=points.filter(p=>p[1]>q.y+q.h/2),bottom=points.filter(p=>p[1]<q.y+q.h/2);
 const width=(ps:number[][])=>Math.max(...ps.map(p=>p[0]))-Math.min(...ps.map(p=>p[0]));
 assert.ok(width(top)>width(bottom)+1);
 assert.ok(Math.abs(width(points)-42.52)<.01);
 q.rotation=90;assert.equal(rectangleOutline(q).length,points.length);
 const p=newProject();p.layouts.control=[q];assert.deepEqual(parseProject(JSON.stringify(p)),p);
});

import {memberClick,detachedSelection,deleteSelection} from '../src/editing';
test('clicking a selected group drills into one cutout without changing its shared guide',()=>{
 const items=[q('a',40,30,6,6,'g'),q('b',60,30,6,6,'g'),q('c',90,30)];
 const owner=items[0];
 owner.groupGuide={rotation:0,guide:{innerWidth:30,innerHeight:12,wall:1,height:2,offsetX:0,offsetY:0}};
 const initial=structuredClone(owner.groupGuide);
 assert.equal(memberClick(items,new Set(),'a'),false);
 assert.equal(memberClick(items,new Set(['a','b']),'a'),true);
 assert.equal(memberClick(items,new Set(['a']),'b'),true);
 assert.equal(memberClick(items,new Set(['a','b','c']),'a'),false);
 assert.equal(memberClick(items,new Set(['a']),'c'),false);
 const [copy]=detachedSelection([owner]);
 assert.equal(copy.group,undefined);assert.equal(copy.groupGuide,undefined);
 rotateSelection([owner],90);
 assert.deepEqual(owner.groupGuide,initial);
 assert.throws(()=>deleteSelection(items,new Set(['b'])),/shared outline/);
 items.push(q('d',50,30,6,6,'g'));
 const rest=deleteSelection(items,new Set(['a']));
 assert.deepEqual(rest[0].groupGuide,initial);
 const p=newProject();p.layouts.control=rest;
 assert.deepEqual(parseProject(JSON.stringify(p)).layouts.control,rest);
});

test('inside Bottom edits use the plate width, preserve Y and follow visible directions',async()=>{
 const {selectionPosition,setSelectionPosition,arrangeOnFace,patternOnFace,rotateOnFace}=await import('../src/editing');
 const p=newProject(),a=q('a',120,20),b=q('b',90,40,5);
 const width=p.enclosure.width-.5;
 assert.deepEqual(selectionPosition([a,b],'bottom',width,true),{x:49.5,y:20});
 setSelectionPosition([a,b],'bottom',width,{x:20},true);
 assert.deepEqual([a.x,b.x],[149.5,119.5]);
 assert.equal(selectionPosition([a],'bottom',width,true).x,20);
 arrangeOnFace([a,b],'align-left',p,'bottom',true);
 assert.equal(b.x+b.w,a.x+a.w);
 const [copy]=patternOnFace([a],{kind:'rectangular',columns:2,rows:1,dx:15,dy:10},p,'bottom',true);
 assert.equal(copy.x,a.x-15);
 rotateOnFace([a],90,'bottom',true);
 assert.equal(a.rotation,270);
});
