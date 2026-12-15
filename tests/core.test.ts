import {rotateSelection,rectangleOutline} from '../src/layout';
import {postCenters} from '../src/component-outline';
import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'manifold-3d';
import { defaultComponents, newProject, dimensions, parseProject, issues, minimumRearHeight, maximumTotalAngle, profileCornerLimit, backBossKeepouts, bossSupportCenters, railCenters, screwRailRadius, screwCenters, bottomCenters, bottomInsets, bottomBossRoof, bottomScrewZones, faceSize, faceMargins, faceSupportKeepouts } from '../src/model.ts';
import { buildAssembly, profile, softened, maximumSafeCornerSize, stl, type MeshData } from '../src/geometry.ts';
import { makeToolpath, makeChamferToolpath, offsetConvex } from '../src/cam.ts';
import { exportPackage, projectFileStem, layoutSVG, layoutDXF } from '../src/export.ts';
import { unzipSync, strFromU8 } from 'fflate';
const wasm=await Module();wasm.setup();
function unpackProject(p:ReturnType<typeof newProject>,a:ReturnType<typeof buildAssembly>){const files=unzipSync(exportPackage(p,a)),prefix=projectFileStem(p.name)+'/';assert.ok(Object.keys(files).every(path=>path.startsWith(prefix)));return Object.fromEntries(Object.entries(files).map(([path,data])=>[path.slice(prefix.length),data]));}
function solid(m:MeshData){return new wasm.Manifold(new wasm.Mesh({numProp:3,vertProperties:m.positions,triVerts:m.indices}));}
function close(a:number,b:number,tol=1e-4){assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);}
function valid(m:MeshData){assert.ok(m.volume>0);const s=solid(m);assert.equal(s.status(),'NoError');const parts=s.decompose();assert.equal(parts.length,1,'part must be one connected solid');parts.forEach(q=>q.delete());s.delete();}
test('10 degree total profile is symmetric with equal 5 degree slopes',()=>{const p=newProject(),d=dimensions(p);close(d.frontHeight,50-2*110*Math.tan(5*Math.PI/180));close(d.rise+(50-d.rise),50);});
test('JSON project and component library round trip; malformed and huge inputs rejected',()=>{const p=newProject();p.components.push({id:'part',name:'Test slider',shapes:[{id:'s',name:'slot',kind:'rect',x:0,y:0,w:3,h:20}]});assert.deepEqual(parseProject(JSON.stringify(p)),p);for(const x of [{...p,version:2},{...p,enclosure:{...p.enclosure,angle:99}},{...p,layouts:{control:[{kind:'wat'}],back:[]}}])assert.throws(()=>parseProject(JSON.stringify(x)));assert.throws(()=>parseProject(' '.repeat(2_000_001)));});
test('default and corner variants create watertight connected parts without assembly collisions',()=>{for(const edge of ['sharp','chamfer','fillet'] as const){const p=newProject();p.enclosure.edge=edge;const a=buildAssembly(wasm,p);[a.shell,a.bottom,a.left,a.right].forEach(valid);const shell=solid(a.shell),plate=solid(a.bottom),left=solid(a.left),right=solid(a.right);for(const other of [plate,left,right]){const overlap=shell.intersect(other);close(overlap.volume(),0,1e-3);overlap.delete();}const x=left.boundingBox(),y=right.boundingBox();close(x.min[0],-6);close(y.max[0],186);[shell,plate,left,right].forEach(s=>s.delete());assert.ok(a.printBounds.every(n=>n<=250));}});
test('through cutouts follow the true face planes and leave expected material volume',()=>{const p=newProject(),base=buildAssembly(wasm,p);p.layouts.control=[{id:'c',name:'circle',kind:'circle',x:40,y:30,w:8,h:8}];p.layouts.back=[{id:'r',name:'USB rectangle',kind:'rect',x:60,y:20,w:12,h:8}];const a=buildAssembly(wasm,p);valid(a.shell);close(base.shell.volume-a.shell.volume,(Math.PI*16+12*8)*p.enclosure.wall,0.5);const s=solid(a.shell),d=dimensions(p);assert.equal(s.rayCast([44,34*d.c-10*d.s,50-d.rise+34*d.s+10*d.c],[44,34*d.c+10*d.s,50-d.rise+34*d.s-10*d.c]).length,0);assert.equal(s.rayCast([66,115,24],[66,100,24]).length,0);s.delete();});
test('pilot bores and bottom plate holes align; countersinks face outward',()=>{const p=newProject(),a=buildAssembly(wasm,p),s=solid(a.shell),b=solid(a.bottom),d=dimensions(p);for(const [y,z] of screwCenters(p)){assert.equal(s.rayCast([-1,y,z],[7,y,z]).length,0);assert.ok(s.rayCast([-1,y+2,z],[7,y+2,z]).length>0);}for(const [x,y] of bottomCenters(p)){const point=(n:number):[number,number,number]=>[x,y*d.c+n*d.s,d.rise-y*d.s+n*d.c];assert.equal(s.rayCast(point(-1),point(p.enclosure.plate+9)).length,0);assert.equal(b.rayCast(point(-1),point(5)).length,0);}s.delete();b.delete();});
test('six-screw plate, zero overhang and angle zero remain valid',()=>{const p=newProject();p.enclosure.screws=6;p.enclosure.overhang=0;p.enclosure.angle=0;const a=buildAssembly(wasm,p);[a.shell,a.bottom,a.left].forEach(valid);assert.equal(bottomCenters(p).length,6);});
test('thin front and hardware-margin cutouts block geometry exports',()=>{const p=newProject();p.enclosure.height=25;assert.ok(issues(p).length);assert.throws(()=>buildAssembly(wasm,p));p.enclosure.height=50;p.layouts.control=[{id:'s',kind:'rect',name:'slot',x:1,y:1,w:10,h:5}];assert.ok(issues(p).length);});
test('CAM compensates outside contours, respects stepdown, emits modal reset and retracts before travel',()=>{const p=newProject(),a=buildAssembly(wasm,p);for(const tool of [1.5875,3.175]){p.machining.tool=tool;const cam=makeToolpath(p,a.capOutline,a.screwCenters);assert.match(cam.code,/G21 G17 G90 G94 G54/);assert.match(cam.code,/G40 G49 G80/);assert.match(cam.code,/M5\nM9\nM2\n$/);assert.doesNotMatch(cam.code,/G28|G30|M6|\$H|\$X/);let z=Infinity,minimum=0,lastCutZ=0;for(const line of cam.code.split('\n')){const match=line.match(/ Z(-?[\d.]+)/);if(line.startsWith('G0 X'))assert.ok(z>=p.machining.safeZ);if(match){const next=Number(match[1]);if(next<0&&z>=0)lastCutZ=0;if(next<0){assert.ok(lastCutZ-next<=p.machining.stepDown+1e-4);lastCutZ=next;}z=next;minimum=Math.min(minimum,z);}}close(minimum,-6.2);assert.ok(cam.width<400&&cam.height<380);}assert.deepEqual(offsetConvex([[0,0],[10,0],[10,10],[0,10]],1),[[-1,-1],[11,-1],[11,11],[-1,11]]);});
test('ZIP includes reloadable project, valid binary STLs, CNC and unit-aware SVG/DXF',()=>{const p=newProject(),a=buildAssembly(wasm,p),files=unpackProject(p,a);assert.deepEqual(Object.keys(files).sort(),['project.json','README.txt','stl/enclosure.stl','stl/bottom-plate.stl','stl/end-cap-left.stl','stl/end-cap-right.stl','gcode/end-cap.nc','gcode/end-cap-chamfer.nc','2d/control-surface.svg','2d/control-surface.dxf','2d/back.svg','2d/back.dxf','2d/front.svg','2d/front.dxf','2d/bottom.svg','2d/bottom.dxf'].sort());assert.deepEqual(parseProject(strFromU8(files['project.json'])),p);for(const file of ['stl/enclosure.stl','stl/bottom-plate.stl','stl/end-cap-left.stl','stl/end-cap-right.stl']){const b=files[file],view=new DataView(b.buffer,b.byteOffset,b.byteLength);assert.equal(b.length,84+50*view.getUint32(80,true));}assert.match(strFromU8(files['gcode/end-cap.nc']),/ONE cap per setup/);assert.match(layoutSVG(p,'control'),/width="180mm"/);assert.match(layoutDXF(p,'control'),/\$INSUNITS\n70\n4/);assert.ok(stl(a.left).length>84);});
test('thick walls reserve extra hardware margin; bottom countersinks stay inside the plate',()=>{for(const wall of [1.6,2,6])for(const plate of [2,5]){const p=newProject();Object.assign(p.enclosure,{wall,plate});const a=buildAssembly(wasm,p);valid(a.shell);valid(a.bottom);const d=dimensions(p),margin=wall/d.c+0.25;for(const [,y] of bottomCenters(p)){assert.ok(y-3.4>margin);assert.ok(y+3.4<d.surfaceDepth-margin);}}});
test('print-oriented local rail gussets have no steep internal undersides',()=>{
 for(const angle of [0,10,30])for(const wall of [1.6,2,6]) {
  const p=newProject();Object.assign(p.enclosure,{angle,wall,height:90});const d=dimensions(p),a=buildAssembly(wasm,p);valid(a.shell);
  const minV=-d.c*(p.enclosure.height-d.rise),m=a.shell;
  for(let i=0;i<m.indices.length;i+=3){
   const pts=[0,1,2].map(k=>{const j=m.indices[i+k]*3;return [...m.positions.slice(j,j+3)];});
   const center=pts[0].map((_,k)=>(pts[0][k]+pts[1][k]+pts[2][k])/3);
   // Exclude horizontal end pilot bores and cosmetic first-layer perimeter edges.
   if(center[0]<11.2||center[0]>d.width-11.2||d.s*center[1]-d.c*center[2]-minV<wall+.05)continue;
   const u=pts[1].map((n,k)=>n-pts[0][k]),v=pts[2].map((n,k)=>n-pts[0][k]);
   const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],length=Math.hypot(...n);
   // Float32 Boolean intersections can leave sub-micron slivers whose normals are unstable.
   const shortest=Math.min(Math.hypot(...u),Math.hypot(...v),Math.hypot(...pts[2].map((n,k)=>n-pts[1][k])));
   const longest=Math.max(Math.hypot(...u),Math.hypot(...v),Math.hypot(...pts[2].map((n,k)=>n-pts[1][k])));
   if(length<1e-6||shortest<.001||length/longest<.01)continue;
   assert.ok((d.s*n[1]-d.c*n[2])/length>=-Math.SQRT1_2-.002,`Unsupported internal facet at ${center}; angle=${angle}, wall=${wall}, ratio=${(d.s*n[1]-d.c*n[2])/length}, area=${length}, shortest=${shortest}, pts=${JSON.stringify(pts)}`);
  }
 }
});
test('plastic cap appearance with zero edge size preserves manufacturing geometry',()=>{
 const p=newProject();p.enclosure.wood='plastic';p.enclosure.color='#71808a';p.enclosure.capSameAsCase=false;p.enclosure.capRadius=0;
 assert.deepEqual(parseProject(JSON.stringify(p)),p);
 const plastic=buildAssembly(wasm,p);p.enclosure.wood='walnut';const wood=buildAssembly(wasm,p);
 for(const part of ['shell','bottom','left','right'] as const)close(plastic[part].volume,wood[part].volume);
});
test('bottom flathead seats taper at 90 degrees on the outside face',()=>{
 const p=newProject(),d=dimensions(p),a=buildAssembly(wasm,p),b=solid(a.bottom),[x,y]=bottomCenters(p)[0];
 const at=(offset:number,z:number):[number,number,number]=>[x+offset,y*d.c+z*d.s,d.rise-y*d.s+z*d.c];
 // At radius 2.5 the cone ends at depth 0.9; higher material remains solid.
 const hits=b.rayCast(at(2.5,-1),at(2.5,4));assert.equal(hits.length,2);
 const clear=b.rayCast(at(2.5,0.1),at(2.5,0.6));assert.equal(clear.length,0);
 const crossing=b.rayCast(at(2.5,0.8),at(2.5,1.0));assert.equal(crossing.length,1);
 close(6-p.enclosure.plate,3);b.delete();
});

test('rectangular inset plate seats flush while extrusion retains exterior corners',()=>{
 for(const [angle,plate] of [[0,2],[10,2],[30,5]]){
  const p=newProject();Object.assign(p.enclosure,{angle,plate,height:90});
  const d=dimensions(p),a=buildAssembly(wasm,p),s=solid(a.shell),b=solid(a.bottom);
  const normal=(v:number[])=>v[1]*d.s+(v[2]-d.rise)*d.c;
  const levels=(m:MeshData)=>Array.from({length:m.positions.length/3},(_,i)=>normal(Array.from(m.positions.slice(i*3,i*3+3))));
  close(Math.min(...levels(a.shell)),0);close(Math.min(...levels(a.bottom)),0);
  const inset=bottomInsets(p);
  const railSeats=screwCenters(p).slice(0,2).flatMap(([y,z],i)=>[-1,0,1].map(offset=>[8,d.c*y-d.s*(z-d.rise)+offset]));
  for(const [x,y] of [...bottomCenters(p),...railSeats.filter(([,y])=>y>inset.front+.25&&y<d.surfaceDepth-inset.back-.25)]){
   // Sample the seating annulus outside both the pilot and plate clearance bore.
   const point=(n:number):[number,number,number]=>[x+2,y*d.c+n*d.s,d.rise-y*d.s+n*d.c];
   const shellHits=s.rayCast(point(-1),point(plate+.5));assert.equal(shellHits.length,1);
   close(normal(shellHits[0].position),plate,.0001);
   const plateHits=b.rayCast(point(plate-.1),point(plate+.5));assert.equal(plateHits.length,1);
   close(normal(plateHits[0].position),plate,.0001);
  }
  // Float32 reconstruction of coincident seating faces leaves sub-micron overlap.
  const overlap=s.intersect(b);close(overlap.volume(),0,.01);overlap.delete();s.delete();b.delete();
 }
});

test('plate perimeter stays rectangular and its seam stays inside the flat bottom face',()=>{
 for(const edge of ['sharp','chamfer','fillet'] as const)for(const angle of [0,10,30]){
  const p=newProject();Object.assign(p.enclosure,{edge,angle,height:90});
  const d=dimensions(p),a=buildAssembly(wasm,p),insets=bottomInsets(p),m=a.bottom;
  const vertices=Array.from({length:m.positions.length/3},(_,i)=>{
   const [x,y,z]=m.positions.slice(i*3,i*3+3);
   return [x,d.c*y-d.s*(z-d.rise),d.s*y+d.c*(z-d.rise)];
  });
  // All eight sharp prism corners survive: the outside profile bevel is not on the plate.
  for(const x of [.25,d.width-.25])for(const y of [insets.front+.25,d.surfaceDepth-insets.back-.25])for(const z of [0,p.enclosure.plate])
   assert.ok(vertices.some(v=>Math.hypot(v[0]-x,v[1]-y,v[2]-z)<.0001));
  if(edge!=='sharp'){
   assert.ok(insets.front>p.enclosure.radius/Math.tan(Math.PI/4+d.a/2));
   assert.ok(insets.back>p.enclosure.radius/Math.tan(Math.PI/4-d.a/2));
  }
 }
});

test('bottom plate STL lies flat with countersinks upward',()=>{
 for(const [angle,plate] of [[0,2],[10,2],[30,5]]){
  const p=newProject();Object.assign(p.enclosure,{angle,plate,height:90});
  const d=dimensions(p),a=buildAssembly(wasm,p),bytes=unpackProject(p,a)['stl/bottom-plate.stl'];
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),vertices:number[]=[],indices:number[]=[],ids=new Map<string,number>();
  for(let t=0;t<view.getUint32(80,true);t++)for(let k=0;k<3;k++){
   const pos=[0,1,2].map(c=>view.getFloat32(84+t*50+12+k*12+c*4,true)),key=pos.join(',');
   if(!ids.has(key)){ids.set(key,vertices.length/3);vertices.push(...pos);}indices.push(ids.get(key)!);
  }
  const s=solid({positions:new Float32Array(vertices),indices:new Uint32Array(indices),volume:1});
  valid({positions:new Float32Array(vertices),indices:new Uint32Array(indices),volume:a.bottom.volume});
  close(s.boundingBox().min[2],0);close(s.boundingBox().max[2],plate);close(s.volume(),a.bottom.volume,.1);
  const maxPlateY=Math.max(...Array.from({length:a.bottom.positions.length/3},(_,i)=>a.bottom.positions[i*3+1]*d.c-(a.bottom.positions[i*3+2]-d.rise)*d.s));
  for(const [x,y] of bottomCenters(p)){
   const xx=x-.25+2.5,yy=maxPlateY-y;
   assert.equal(s.rayCast([xx,yy,plate-.6],[xx,yy,plate+1]).length,0,'wide countersink opens upward');
   assert.equal(s.rayCast([xx,yy,.1],[xx,yy,plate+1]).length,1,'inside face remains the solid bed face');
  }
  s.delete();
 }
});

test('both cap STLs lie flat with screw-head recesses upward',()=>{
 for(const thickness of [4,6,10]) {
  const p=newProject();p.enclosure.woodThickness=thickness;
  const a=buildAssembly(wasm,p),files=unpackProject(p,a);
  const minY=Math.min(...a.capOutline.map(q=>q[0])),minZ=Math.min(...a.capOutline.map(q=>q[1])),maxZ=Math.max(...a.capOutline.map(q=>q[1]));
  for(const side of ['left','right']) {
   const bytes=files[`stl/end-cap-${side}.stl`],view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),vertices:number[]=[],indices:number[]=[],ids=new Map<string,number>();
   for(let t=0;t<view.getUint32(80,true);t++)for(let k=0;k<3;k++) {
    const pos=[0,1,2].map(c=>view.getFloat32(84+t*50+12+k*12+c*4,true)),key=pos.join(',');
    if(!ids.has(key)){ids.set(key,vertices.length/3);vertices.push(...pos);}indices.push(ids.get(key)!);
   }
   const s=solid({positions:new Float32Array(vertices),indices:new Uint32Array(indices),volume:1});
   assert.equal(s.status(),'NoError');close(s.boundingBox().min[2],0);close(s.boundingBox().max[2],thickness);
   close(s.volume(),a[side==='left'?'left':'right'].volume,0.1);
   for(const [y,z] of a.screwCenters) {
    const x=y-minY+2,yy=side==='left'?maxZ-z:z-minZ;
    assert.equal(s.rayCast([x,yy,thickness-2.5],[x,yy,thickness+1]).length,0,'recess opens upward');
    assert.equal(s.rayCast([x,yy,0.1],[x,yy,thickness+1]).length,1,'recess has a solid floor');
   }
   s.delete();
  }
 }
});

test('back boss exclusions track the modeled roof and four/six screw positions',()=>{
 const p=newProject();p.enclosure.radius=4;
 let zones=backBossKeepouts(p);assert.equal(zones.length,2);assert.ok(zones[0].h>11);
 p.layouts.back=[{id:'c',name:'Connector',kind:'rect',x:9,y:12.1,w:3,h:2}];
 assert.ok(issues(p).some(s=>s.includes('support exclusion')));
 p.layouts.back[0].x=35;assert.deepEqual(issues(p),[]);
 p.layouts.back[0].x=88;assert.deepEqual(issues(p),[]);
 p.enclosure.screws=6;assert.equal(backBossKeepouts(p).length,3);assert.ok(issues(p).some(s=>s.includes('support exclusion')));
 p.layouts.back[0].y=zones[0].h+.1;assert.deepEqual(issues(p),[]);
 const a=buildAssembly(wasm,p),shell=solid(a.shell),d=dimensions(p);
 for(const zone of backBossKeepouts(p)){
  const probe=wasm.Manifold.sphere(.03,8).translate([zone.x+.3,d.depth-p.enclosure.wall-.1,zone.h-.4]);
  const hit=shell.intersect(probe);assert.ok(hit.volume()>0);hit.delete();probe.delete();
 }
 shell.delete();
});

test('rounded and chamfered rectangle openings agree with exported contours and solid volume',()=>{
 const p=newProject(),base=buildAssembly(wasm,p);
 for(const corner of ['fillet','chamfer'] as const){const q={id:'usb',name:'USB-C',kind:'rect' as const,x:50.1234,y:21.2345,w:9.2,h:3.2,corner,radius:1.6};p.layouts.back=[q];const a=buildAssembly(wasm,p);valid(a.shell);
 const area=q.w*q.h-(corner==='fillet'?(4-Math.PI)*q.radius**2:2*q.radius**2);close(base.shell.volume-a.shell.volume,area*p.enclosure.wall,.05);
 assert.match(layoutSVG(p,'back'),/<polygon/);assert.match(layoutSVG(p,'back'),/scale\(-1 -1\)/);assert.match(layoutDXF(p,'back'),/LWPOLYLINE/);
 }
});
test('internal guides fuse to inside faces, preserve opening, offset and portable project',()=>{
 for(const face of ['control','back'] as const){const p=newProject();const q={id:'guide',name:'Button',kind:'rect' as const,x:50,y:24,w:8,h:6,guide:{innerWidth:12,innerHeight:12,wall:1,height:2,offsetX:1.125,offsetY:.375}};p.layouts[face]=[q];assert.deepEqual(issues(p),[]);assert.deepEqual(parseProject(JSON.stringify(p)),p);
 const guided=buildAssembly(wasm,p);valid(guided.shell);delete (q as any).guide;const plain=buildAssembly(wasm,p);close(guided.shell.volume-plain.shell.volume,(14*14-12*12)*2,.01);
 const s=solid(guided.shell),plate=solid(guided.bottom),overlap=s.intersect(plate);close(overlap.volume(),0,.001);overlap.delete();s.delete();plate.delete();
 }
});
test('guides reject offset apertures outside their cavity and heights reaching the plate',()=>{
 const p=newProject();const q={id:'guide',name:'Button',kind:'rect' as const,x:50,y:30,w:8,h:6,guide:{innerWidth:12,innerHeight:12,wall:1,height:2,offsetX:10,offsetY:0}};p.layouts.control=[q];assert.ok(issues(p).some(s=>s.includes('inside its guide')));q.guide.offsetX=0;q.guide.height=80;assert.ok(issues(p).some(s=>s.includes('bottom plate')));
});

test('outline distance cuts or adds material from either face and optional fence follows the deeper surface',()=>{
 for(const face of ['control','back'] as const)for(const wall of [1,3])for(const fence of [false,true]){
  const p=newProject();p.enclosure.wall=wall;
  const q={id:'mount',name:'12 mm button',kind:'circle' as const,x:50,y:22,w:7.2,h:7.2,guide:{innerWidth:12,innerHeight:12,wall:1,height:2,offsetX:0,offsetY:0,distanceFromFace:1.6,fence}};
  p.layouts[face]=[q];assert.deepEqual(issues(p),[]);assert.deepEqual(parseProject(JSON.stringify(p)),p);
  const d=dimensions(p),a=buildAssembly(wasm,p),s=solid(a.shell);valid(a.shell);
  const point=(dx:number,n:number):[number,number,number]=>face==='control'?[q.x+3.6+dx,(q.y+3.6)*d.c+n*d.s,p.enclosure.height-d.rise+(q.y+3.6)*d.s-n*d.c]:[q.x+3.6+dx,d.depth-n,q.y+3.6];
  const depth=(v:number[])=>face==='control'?d.s*v[1]-d.c*(v[2]-(p.enclosure.height-d.rise)):d.depth-v[1];
  const mount=s.rayCast(point(5,-1),point(5,7));assert.equal(mount.length,2);close(depth(mount[1].position),1.6,.0001);
  const rim=s.rayCast(point(6.5,-1),point(6.5,7));assert.equal(rim.length,2);close(depth(rim[1].position),fence?Math.max(wall,1.6)+2:wall,.0001);
  assert.equal(s.rayCast(point(0,-1),point(0,7)).length,0,'cutout remains open through added material');s.delete();
 }
});

test('circle and concave polygon outlines export, validate, and preserve custom coordinates',()=>{
 for(const kind of ['circle','polygon'] as const){
  const p=newProject();const q={id:'custom',name:'Mount',kind:'circle' as const,x:50,y:35,w:7,h:7,guide:{innerWidth:16,innerHeight:14,wall:1,height:2,offsetX:.125,offsetY:.25,distanceFromFace:4.2,fence:true,outline:{kind,...(kind==='polygon'?{points:[[-8,-7],[-8,5],[3,5],[3,7],[8,7],[8,-7]] as [number,number][]}:{})}}};
  p.layouts.control=[q];assert.deepEqual(issues(p),[]);assert.deepEqual(parseProject(JSON.stringify(p)),p);
  const a=buildAssembly(wasm,p);valid(a.shell);const zip=unpackProject(p,a);assert.deepEqual(parseProject(strFromU8(zip['project.json'])),p);
 }
 const p=newProject();p.layouts.control=[{id:'bad',name:'Bad outline',kind:'circle',x:50,y:35,w:7,h:7,guide:{innerWidth:12,innerHeight:12,wall:1,height:2,offsetX:0,offsetY:0,distanceFromFace:1.6,outline:{kind:'polygon',points:[[-8,-8],[8,8],[-8,8],[8,-8]]}}}];
 assert.ok(issues(p).some(x=>x.includes('cross')));assert.throws(()=>parseProject(JSON.stringify(p)));
 p.layouts.control[0].guide!.outline={kind:'polygon',points:[[-8,-8],[8,-8],[8,8],[2,8],[2,-2],[-2,-2],[-2,8],[-8,8]]};
 assert.ok(issues(p).some(x=>x.includes('inside')),'concave indentation through aperture is rejected');
});
test('bottom gussets no longer project a square shelf beside the circular boss',()=>{
 const p=newProject(),d=dimensions(p),a=buildAssembly(wasm,p),s=solid(a.shell);
 for(const [x,y] of bottomCenters(p)){const sign=y<d.surfaceDepth/2?1:-1;const point=(dx:number,dy:number,z:number):[number,number,number]=>[x+dx,(y+dy)*d.c+z*d.s,d.rise-(y+dy)*d.s+z*d.c];
 // Near the square corner, outside radius 4.3 but inside the former rectangular rib.
 assert.equal(s.rayCast(point(4,sign*3.7,8),point(4,sign*3.7,12)).length,0);
 }
 s.delete();
});

test('plastic outer cap treatment preserves flat mating face, symmetry and portable settings',()=>{
 for(const edge of ['chamfer','fillet'] as const){
  const p=newProject();Object.assign(p.enclosure,{wood:'plastic',edge,capSameAsCase:false,capEdge:edge,capRadius:0});const base=buildAssembly(wasm,p);p.enclosure.capRadius=2;assert.deepEqual(parseProject(JSON.stringify(p)),p);const a=buildAssembly(wasm,p);valid(a.left);valid(a.right);assert.ok(a.left.volume<base.left.volume);close(a.left.volume,a.right.volume);assert.deepEqual(a.capOutline,base.capOutline);close(a.shell.volume,base.shell.volume);
  const b=solid(base.left),c=solid(a.left);const slab=wasm.Manifold.cube([.2,200,200]).translate([-.2,-20,-20]);const bi=b.intersect(slab),ci=c.intersect(slab);close(bi.volume(),ci.volume(),.01);[b,c,slab,bi,ci].forEach(x=>x.delete());
  const zip=unpackProject(p,a);assert.match(strFromU8(zip['README.txt']),edge==='chamfer'?/end-cap-chamfer.nc FIRST/:/CNC programs do not machine fillets/);
  p.enclosure.wood='walnut';close(buildAssembly(wasm,p).left.volume,edge==='chamfer'?a.left.volume:base.left.volume);
 }
});

 test('joystick has offset 20 x 26.5 mounting posts with blind pilots and a clear opening',()=>{
 const p=newProject(),q=structuredClone(defaultComponents().find(c=>c.id==='builtin-joystick')!.shapes[0]);assert.equal(q.rotation,270);q.rotation=0;q.x+=40;q.y+=30;p.layouts.control=[q];
 const centers=postCenters(q),xs=centers.map(p=>p.x),ys=centers.map(p=>p.y);
 close(Math.max(...xs)-Math.min(...xs),20);close(Math.max(...ys)-Math.min(...ys),26.5);
 close((Math.min(...xs)+Math.max(...xs))/2-(q.x+q.w/2),.8);close((Math.min(...ys)+Math.max(...ys))/2-(q.y+q.h/2),2.5);assert.equal(q.guide!.fence,false);
 assert.deepEqual(issues(p),[]);assert.deepEqual(parseProject(JSON.stringify(p)),p);
 const a=buildAssembly(wasm,p);valid(a.shell);const s=solid(a.shell),d=dimensions(p);
 const pt=(x:number,y:number,z:number):[number,number,number]=>[x,d.c*y+d.s*z,p.enclosure.height-d.rise+d.s*y-d.c*z];
 const depth=(v:number[])=>d.s*v[1]-d.c*(v[2]-(p.enclosure.height-d.rise));
 for(const post of q.guide!.outline!.posts!){const x=q.x+q.w/2+q.guide!.offsetX+post.x,y=q.y+q.w/2+q.guide!.offsetY+post.y;
 const awayLength=Math.hypot(post.x+q.guide!.offsetX,post.y+q.guide!.offsetY),rx=x+(post.x+q.guide!.offsetX)/awayLength*2,ry=y+(post.y+q.guide!.offsetY)/awayLength*2;const rim=s.rayCast(pt(rx,ry,p.enclosure.wall+.1),pt(rx,ry,18));assert.equal(rim.length,1);close(depth(rim[0].position),16.5,.001);
 const bore=s.rayCast(pt(x,y,p.enclosure.wall+.1),pt(x,y,18));assert.equal(bore.length,1);close(depth(bore[0].position),10.5,.001);
 const length=Math.hypot(post.x,post.y),probe=wasm.Manifold.sphere(.03,8).translate(pt(x-post.x/length*1.55,y-post.y/length*1.55,12)),rimMaterial=s.intersect(probe);
 close(rimMaterial.volume(),post.flatWall!<0?0:probe.volume(),1e-7);rimMaterial.delete();probe.delete();
 }
 assert.equal(s.rayCast(pt(q.x+q.w/2,q.y+q.w/2,-1),pt(q.x+q.w/2,q.y+q.w/2,18)).length,0);
 s.delete();const zip=unpackProject(p,a);assert.deepEqual(parseProject(strFromU8(zip['project.json'])),p);
 q.guide!.outline!.posts![0].boreDepth=16;assert.ok(issues(p).some(x=>x.includes('floor')));assert.throws(()=>parseProject(JSON.stringify(p)));
 });

test('rotated rectangle and joystick posts share CAD, vector and portable coordinates',()=>{
 const p=newProject(),q=structuredClone(defaultComponents().find(c=>c.id==='builtin-joystick')!.shapes[0]);q.x+=50;q.y+=35;rotateSelection([q],37.5);p.layouts.control=[q];
 assert.deepEqual(issues(p),[]);const a=buildAssembly(wasm,p);valid(a.shell);const s=solid(a.shell),d=dimensions(p);
 const pt=(x:number,y:number,z:number):[number,number,number]=>[x,d.c*y+d.s*z,p.enclosure.height-d.rise+d.s*y-d.c*z];
 for(const post of postCenters(q)){const hits=s.rayCast(pt(post.x,post.y,p.enclosure.wall+.1),pt(post.x,post.y,18));assert.equal(hits.length,1);close(d.s*hits[0].position[1]-d.c*(hits[0].position[2]-(p.enclosure.height-d.rise)),10.5,.001);}s.delete();
 const r={id:'r',name:'Rotated USB',kind:'rect' as const,x:100,y:50,w:12,h:5,corner:'fillet' as const,radius:2,rotation:32.25};p.layouts.control.push(r);valid(buildAssembly(wasm,p).shell);
 const first=rectangleOutline(r)[0];assert.ok(layoutSVG(p,'control').includes(first.join(',')));assert.ok(layoutDXF(p,'control').includes(`10\n${first[0]}\n20\n${first[1]}\n`));assert.deepEqual(parseProject(JSON.stringify(p)),p);
});

test('bottom screw stations retain collars within local end supports',()=>{
 for(const angle of [0,10,30]){
  const p=newProject();Object.assign(p.enclosure,{angle,height:90});const a=buildAssembly(wasm,p),s=solid(a.shell),r=s.rotate([0,-90,0]);
  const rail=r.slice(4),station=r.slice(8),added=station.subtract(rail),holes=rail.subtract(station);
  assert.ok(added.area()>0&&added.area()<100,'rounded collars stay compact');assert.ok(holes.area()>1,'bottom pilots cut into the rail');
  [holes,added,station,rail,r,s].forEach(x=>x.delete());
 }
});

test('opening chamfers and plastic-concave fillets follow wall thickness and the selected face',()=>{
 for(const face of ['control','back'] as const)for(const style of ['chamfer','fillet'] as const)for(const side of ['internal','external'] as const){
  const p=newProject();p.enclosure.wall=2;const q={id:'edge',name:'Edge test',kind:'circle' as const,x:70,y:20,w:10,h:10,edgeTreatment:{style,side}};p.layouts[face]=[q];assert.deepEqual(issues(p),[]);assert.deepEqual(parseProject(JSON.stringify(p)),p);
  const a=buildAssembly(wasm,p);valid(a.shell);const s=solid(a.shell),d=dimensions(p),cx=75,cy=25;
  const pt=(x:number,z:number):[number,number,number]=>face==='control'?[cx+x,d.c*cy+d.s*z,p.enclosure.height-d.rise+d.s*cy-d.c*z]:[cx+x,d.depth-z,cy];
  for(const z of [.5,1,1.5]){const t=side==='internal'?z:2-z,expected=5+(style==='chamfer'?t:Math.sqrt(4-(2-t)*(2-t)));const hit=s.rayCast(pt(0,z),pt(9,z));assert.equal(hit.length,1);close(hit[0].position[0]-cx,expected,.015);}
  s.delete();
 }
 const p=newProject();p.layouts.control=[{id:'rect-edge',name:'USB',kind:'rect',x:70,y:30,w:12,h:5,rotation:25,corner:'fillet',radius:2,edgeTreatment:{style:'fillet',side:'external'}}];valid(buildAssembly(wasm,p).shell);
 const zip=unpackProject(p,buildAssembly(wasm,p));assert.deepEqual(parseProject(strFromU8(zip['project.json'])),p);
 p.layouts.control[0].edgeTreatment!.style='bad' as any;assert.throws(()=>parseProject(JSON.stringify(p)));
});

test('OLED drawing preserves viewing opening, offset body fence and external chamfer',()=>{
 const p=newProject(),q=structuredClone(defaultComponents().find(c=>c.id==='builtin-oled-128x32')!.shapes[0]);q.x+=50;q.y+=35;p.layouts.control=[q];assert.deepEqual(issues(p),[]);
 close(q.x+q.w/2+q.guide!.offsetX,69.4);close(q.y+q.h/2+q.guide!.offsetY,41.45);assert.equal(q.w,26);assert.equal(q.h,10);assert.equal(q.guide!.innerWidth,38.8);assert.equal(q.guide!.innerHeight,12.9);close(q.x-50,6);close(35+12.9-(q.y+q.h),1.5);assert.equal(q.guide!.distanceFromFace,undefined);assert.deepEqual(q.edgeTreatment,{style:'chamfer',side:'external'});
 const a=buildAssembly(wasm,p);valid(a.shell);assert.deepEqual(parseProject(JSON.stringify(p)),p);
});

test('project download names are portable and ZIP contents share the same folder',()=>{
 for(const [name,expected] of [['My Controller','My_Controller'],['<>:"/\\|?*','case_builder'],['...','case_builder'],['','case_builder'],['CON','_CON'],['nul.json','_nul.json'],['Café 演奏','Café_演奏'],['Mixer: A/B?','Mixer_AB'],['A\u0000B','AB']])assert.equal(projectFileStem(name),expected);
 const p=newProject();p.name='Mixer: A/B?';const files=unzipSync(exportPackage(p,buildAssembly(wasm,p)));assert.equal(Object.keys(files).length,16);assert.ok(Object.keys(files).every(path=>path.startsWith('Mixer_AB/')));assert.deepEqual(parseProject(strFromU8(files['Mixer_AB/project.json'])),p);
});

test('compact profiles retain seated pilot surrounds through the shortened boss roofs',()=>{
 for(const [height,angle] of [[20,0],[25,3],[30,5],[40,10],[50,10]])for(const edge of ['chamfer','fillet'] as const){
  const p=newProject();Object.assign(p.enclosure,{height,angle,edge});
  assert.deepEqual(issues(p),[]);
  const a=buildAssembly(wasm,p),d=dimensions(p);
  [a.shell,a.bottom,a.left,a.right].forEach(valid);
  const shell=solid(a.shell),plate=solid(a.bottom),overlap=shell.intersect(plate);close(overlap.volume(),0,.001);
  const sideBores=screwCenters(p).flatMap(([y,z],i)=>{const length=i<2?11:8.35;return [wasm.Manifold.cylinder(length,1.35,1.35,48).rotate([0,90,0]).translate([0,y,z]),wasm.Manifold.cylinder(length,1.35,1.35,48).rotate([0,90,0]).translate([d.width-length,y,z])];});
  for(const [x,y] of bottomCenters(p)){
   const {sign,intercept}=bottomBossRoof(p,y),denominator=Math.cos(2*d.a)+sign*Math.sin(2*d.a);
   const roofAt=(t:number)=>((Math.sin(2*d.a)-sign*Math.cos(2*d.a))*t-d.c*d.rise-sign*d.s*d.rise-intercept)/denominator;
   const point=(xx:number,yy:number,n:number):[number,number,number]=>[xx,yy*d.c+n*d.s,d.rise-yy*d.s+n*d.c];
   const assertMaterial=(xx:number,yy:number,n:number,message:string)=>{
    const probe=wasm.Manifold.sphere(.02,8).translate(point(xx,yy,n));
    // The sideways cap pilots intentionally cut this support too. Only require
    // plastic outside their known Ø2.7 mm bores, never solid material in a bore.
    let expected=probe;for(const bore of sideBores){const next=expected.subtract(bore);if(expected!==probe)expected.delete();expected=next;}
    const material=shell.intersect(expected);
    try{assert.ok(expected.volume()<1e-10||material.volume()>expected.volume()*.99,`${message}: ${height}/${angle} ${edge}, boss ${x}/${y}, depth ${n-p.enclosure.plate}`);}finally{material.delete();expected.delete();probe.delete();}
   };
   // The current design promises 0.5 mm radial material around the Ø2.5 pilot
   // and a 0.2 mm tip at the seat, not a cylindrical ring 2.5 mm deep.
   // Fixed probes independently enforce this minimum instead of accepting any roof.
   for(let i=0;i<24;i++){
    const theta=i*Math.PI/12;
    for(const r of [1.4,1.7])assertMaterial(x+r*Math.cos(theta),y+r*Math.sin(theta),p.enclosure.plate+.1,'seating surround missing');
    const xx=x+1.5*Math.cos(theta),yy=y+1.5*Math.sin(theta),available=roofAt(yy)-p.enclosure.plate;
    assert.ok(available>=.2,`boss roof below minimum tip: ${height}/${angle} ${edge}`);
    // Sample the actual available thread-side material, bounded by both the
    // sloping roof and the nominal M3x6 screw reach beyond this plate.
    const usable=Math.min(available-.05,6-p.enclosure.plate);
    for(const fraction of [.2,.5,.9])assertMaterial(xx,yy,p.enclosure.plate+usable*fraction,`pilot surround missing below roof (angle ${i*15}, point ${xx}/${yy})`);
   }
   assert.equal(shell.rayCast(point(x,y,p.enclosure.plate-.1),point(x,y,roofAt(y)+.1)).length,0,'pilot must remain open through its roof');
   const screwSpace=wasm.Manifold.cylinder(6-p.enclosure.plate,1.25,1.25,48).translate([x,y,p.enclosure.plate]).rotate([-angle/2,0,0]).translate([0,0,d.rise]);
   for(const bore of sideBores){const clash=screwSpace.intersect(bore);try{assert.ok(clash.volume()<.00001,`side/bottom bore clash ${height}/${angle} ${edge} ${x}/${y}: ${clash.volume()}`);}finally{clash.delete();}}screwSpace.delete();
  }
  sideBores.forEach(b=>b.delete());overlap.delete();shell.delete();plate.delete();
 }
});

test('upper rails join the control face without a recessed groove',()=>{
 const p=newProject(),d=dimensions(p),a=buildAssembly(wasm,p),shell=solid(a.shell);
 for(const [y,z] of screwCenters(p).slice(2)){
  const h=d.c*y+d.s*z,v=d.s*y-d.c*z,top=-d.c*(p.enclosure.height-d.rise)+p.enclosure.wall;
  for(const fraction of [.1,.5,.9]){
   const hh=h+(y<d.depth/2?1:-1)*2.5,vv=top+(v-top)*fraction;
   const probe=wasm.Manifold.sphere(.04,8).translate([4,d.c*hh+d.s*vv,d.s*hh-d.c*vv]);
   const material=shell.intersect(probe);close(material.volume(),probe.volume(),1e-6);material.delete();probe.delete();
  }
 }
 shell.delete();
});

test('flat bottom lands close the longitudinal slots beside the inset plate',()=>{
 for(const edge of ['chamfer','fillet'] as const)for(const wall of [1.6,3])for(const [height,angle] of [[20,0],[40,10]]){
  const p=newProject();Object.assign(p.enclosure,{height,angle,edge,wall});
  const a=buildAssembly(wasm,p),d=dimensions(p),insets=bottomInsets(p),shell=solid(a.shell);
  for(const y of [insets.front-.15,d.surfaceDepth-insets.back+.15])for(const x of [4,d.width/2,d.width-4]){
   const point=(n:number):[number,number,number]=>[x,y*d.c+n*d.s,d.rise-y*d.s+n*d.c];
   for(const n of [.15,p.enclosure.plate/2,p.enclosure.plate-.15]){
    const probe=wasm.Manifold.sphere(.04,8).translate(point(n)),material=shell.intersect(probe);
    close(material.volume(),probe.volume(),1e-6);material.delete();probe.delete();
   }
  }
  shell.delete();
 }
});

test('corner-shifted end screws retain cap rims and bottom seating clearance',()=>{
 for(const radius of [2,4])for(const edge of ['chamfer','fillet'] as const){
  const p=newProject();Object.assign(p.enclosure,{radius,edge,overhang:0,capSameAsCase:false,capRadius:0});
  const d=dimensions(p),centers=screwCenters(p),previous=Math.max(5.5,p.enclosure.wall+2.5,radius+2.5);
  if(edge==='fillet')close(Math.hypot(centers[3][0]-previous,centers[3][1]-(p.enclosure.height-d.rise-previous)),1);
  for(const [y,z] of centers.slice(0,2))assert.ok(d.s*y+d.c*(z-d.rise)>=p.enclosure.plate+2-1e-6);
  const a=buildAssembly(wasm,p),cap=solid(a.left);
  for(const [y,z] of centers)for(let i=0;i<32;i++){
   const theta=i*Math.PI/16,probe=wasm.Manifold.sphere(.03,8).translate([-p.enclosure.woodThickness+.5,y+3.3*Math.cos(theta),z+3.3*Math.sin(theta)]),part=cap.intersect(probe);
   close(part.volume(),probe.volume(),1e-7);part.delete();probe.delete();
  }
  cap.delete();
 }
});

test('small bottom collars fully enclose the pilot mouths along the 45 degree roof',()=>{
 for(const [height,angle] of [[20,0],[40,10],[90,30]])for(const radius of [2,4]){
  const p=newProject();Object.assign(p.enclosure,{height:radius===4&&angle===0?21:height,angle,radius,screws:6});
  const d=dimensions(p),a=buildAssembly(wasm,p),shell=solid(a.shell);valid(a.shell);
  for(const [x,y] of bottomCenters(p)){
   const {sign,intercept}=bottomBossRoof(p,y);
   const slope=(Math.sin(2*d.a)-sign*Math.cos(2*d.a))/(Math.cos(2*d.a)+sign*Math.sin(2*d.a));
   const centerRoof=slope*y-(d.c*d.rise+sign*d.s*d.rise+intercept)/(Math.cos(2*d.a)+sign*Math.sin(2*d.a));
   const along=(n:number):[number,number,number]=>[x,y*d.c+n*d.s,d.rise-y*d.s+n*d.c];
   assert.equal(shell.rayCast(along(p.enclosure.plate-.1),along(centerRoof+.05)).length,0,'pilot remains open through the full collar');

   for(let i=0;i<24;i++){
    const xx=x+1.5*Math.cos(i*Math.PI/12),yy=y+1.5*Math.sin(i*Math.PI/12);
    const roofN=slope*yy-(d.c*d.rise+sign*d.s*d.rise+intercept)/(Math.cos(2*d.a)+sign*Math.sin(2*d.a));
    const n=roofN-Math.min(.2,(roofN-p.enclosure.plate)/2);
    // At steep slopes the roof meets the exterior wall before this part of the
    // ring; only probe the portion of the mouth inside the enclosure.
    if(yy*d.c+n*d.s<.1||yy*d.c+n*d.s>d.depth-.1)continue;
    const probe=wasm.Manifold.sphere(.03,8).translate([xx,yy*d.c+n*d.s,d.rise-yy*d.s+n*d.c]);
    const material=shell.intersect(probe);assert.ok(Math.abs(material.volume()-probe.volume())<1e-7,JSON.stringify({height,angle,radius,x,y,i,n,xx,yy,volume:material.volume()}));material.delete();probe.delete();
   }
  }
  shell.delete();
 }
});

test('default bottom boss roofs are exactly coplanar with slim rail ramps',()=>{
 const p=newProject(),d=dimensions(p);
 for(const [,y] of bottomCenters(p)){
  const roof=bottomBossRoof(p,y),index=roof.sign===1?0:1,[ry,rz]=railCenters(p)[index],r=screwRailRadius(index);
  const h=d.c*ry+d.s*rz+roof.sign*r,v=d.s*ry-d.c*rz-r*(Math.SQRT2-1)-.02;
  close(roof.intercept,v-roof.sign*h);
  const [oldY,oldZ]=bossSupportCenters(p)[index],oldH=d.c*oldY+d.s*oldZ+roof.sign*3.9,oldV=d.s*oldY-d.c*oldZ-3.9*(Math.SQRT2-1)-.02;
  assert.ok(roof.intercept>oldV-roof.sign*oldH,'boss roof is shorter than the former broad support');
 }
});

test('back drawings use rear external orientation without moving stored cutouts',()=>{
 const p=newProject(),q={id:'rear',name:'Rear',kind:'circle' as const,x:10,y:20,w:10,h:10};
 p.layouts.back=[q];p.layouts.control=[structuredClone(q)];
 const before=JSON.stringify(p);
 assert.match(layoutSVG(p,'back'),/translate\(180 50\) scale\(-1 -1\)/);
 assert.match(layoutDXF(p,'back'),/10\n165\n20\n25\n/);
 assert.match(layoutDXF(p,'control'),/10\n15\n20\n25\n/);
 assert.equal(JSON.stringify(p),before);
});

test('larger profile corners use actual material and plate clearance rather than a wall-plus-one cap',()=>{
 for(const [edge,radius] of [['chamfer',6],['chamfer',8],['fillet',8],['fillet',10]] as const){
  const p=newProject();Object.assign(p.enclosure,{height:70,wall:3,edge,radius,capSameAsCase:false,capRadius:0});
  assert.deepEqual(parseProject(JSON.stringify(p)),p);assert.deepEqual(issues(p),[]);
  const a=buildAssembly(wasm,p);[a.shell,a.bottom,a.left,a.right].forEach(valid);
  const shell=solid(a.shell),plate=solid(a.bottom),hit=shell.intersect(plate);close(hit.volume(),0,.001);[hit,shell,plate].forEach(o=>o.delete());
 }
 const bad=newProject();Object.assign(bad.enclosure,{height:70,wall:2,edge:'chamfer',radius:10,capSameAsCase:false,capRadius:0});
 valid(buildAssembly(wasm,bad).shell);
 bad.enclosure.radius=profileCornerLimit(bad)+.1;assert.ok(issues(bad).some(s=>s.includes('Maximum corner size')));
});
test('height and angle limits agree with geometry and include mounted component clearance',()=>{
 const p=newProject(),min=minimumRearHeight(p);
 p.enclosure.height=min+.01;assert.deepEqual(issues(p),[]);
 const max=maximumTotalAngle(p);assert.ok(max>=10&&max<10.1);
 const tooLow=structuredClone(p);tooLow.enclosure.height=min-.1;assert.ok(issues(tooLow).length);
 const tooSteep=structuredClone(p);tooSteep.enclosure.angle=max+.1;assert.ok(minimumRearHeight(tooSteep)>tooSteep.enclosure.height);
 p.layouts.control=[{id:'deep',name:'Deep component',kind:'circle',x:50,y:30,w:7,h:7,guide:{innerWidth:12,innerHeight:12,wall:1,height:35,offsetX:0,offsetY:0}}];
 assert.ok(minimumRearHeight(p)>min);
});

test('usable corner limit accounts for local supports without relying on full-width rail infill',()=>{
 const p=newProject();Object.assign(p.enclosure,{height:30,angle:6,wall:2,plate:2,edge:'chamfer',radius:6});
 assert.throws(()=>buildAssembly(wasm,p));
 const limit=maximumSafeCornerSize(wasm,p);assert.ok(limit!==null&&limit<6&&limit>3.78);
 assert.equal(p.enclosure.radius,6,'calculating advice must not mutate the project');
 p.enclosure.radius=limit!;valid(buildAssembly(wasm,p).shell);
 assert.equal(maximumSafeCornerSize(wasm,p),limit);
});

test('zero-overhang chamfers have matching pilot-to-chamfer clearance at all corners',()=>{
 for(const angle of [0,6,10,30]){
  const p=newProject();Object.assign(p.enclosure,{angle,height:90,overhang:0,edge:'chamfer',radius:3,capSameAsCase:false,capRadius:0});
  const points=softened(profile(p),p.enclosure.radius,'chamfer'),centers=screwCenters(p);
  const distances=centers.map(([y,z],i)=>{const a=points[i*2],b=points[i*2+1];return Math.abs((b[0]-a[0])*(z-a[1])-(b[1]-a[1])*(y-a[0]))/Math.hypot(b[0]-a[0],b[1]-a[1]);});
  for(const distance of distances)close(distance,distances[0],1e-6);
  [buildAssembly(wasm,p).shell,buildAssembly(wasm,p).left].forEach(valid);
 }
});
test('screw rails stop at end supports and six-screw middle bosses remain connected',()=>{
 for(const screws of [4,6] as const){
  const p=newProject();p.enclosure.screws=screws;const a=buildAssembly(wasm,p),shell=solid(a.shell);valid(a.shell);
  const [y,z]=screwCenters(p)[2];
  const test=(x:number)=>{const probe=wasm.Manifold.sphere(.1,8).translate([x,y,z]),hit=shell.intersect(probe),v=hit.volume();hit.delete();probe.delete();return v;};
  close(test(12),0,1e-8);close(test(20),0,1e-8);close(test(90),0,1e-8);close(test(168),0,1e-8);
  for(const x of [4,176]){const probe=wasm.Manifold.sphere(.05,8).translate([x,y+1.8,z]),hit=shell.intersect(probe);close(hit.volume(),probe.volume(),1e-7);hit.delete();probe.delete();}
  assert.equal(shell.rayCast([-1,y,z],[181,y,z]).length,0,"upper pilots pass through both shortened supports");
  for(const [x,y] of bottomCenters(p)){const d=dimensions(p),n=p.enclosure.plate+.5,probe=wasm.Manifold.sphere(.05,8).translate([x+1.8,y*d.c+n*d.s,d.rise-y*d.s+n*d.c]),hit=shell.intersect(probe);close(hit.volume(),probe.volume(),1e-7);hit.delete();probe.delete();}
  shell.delete();
 }
});

test('continuous shelves seat exactly 2 mm under the plate between local bosses',()=>{
 for(const angle of [0,10,30])for(const screws of [4,6] as const){
  const p=newProject();Object.assign(p.enclosure,{angle,screws,height:90});const d=dimensions(p),insets=bottomInsets(p),a=buildAssembly(wasm,p),shell=solid(a.shell),plate=solid(a.bottom);valid(a.shell);
  const frame=(x:number,t:number,n:number):[number,number,number]=>[x,t*d.c+n*d.s,d.rise-t*d.s+n*d.c];
  for(const x of [40,70,110])for(const [edge,sign] of [[insets.front+.25,1],[d.surfaceDepth-insets.back-.25,-1]]){
   const t=edge+sign*1.9,hits=shell.rayCast(frame(x,t,p.enclosure.plate-.1),frame(x,t,p.enclosure.plate+.1));assert.equal(hits.length,1);close(d.s*hits[0].position[1]+d.c*(hits[0].position[2]-d.rise),p.enclosure.plate,.0001);
   const beyond=wasm.Manifold.sphere(.02,8).translate(frame(x,edge+sign*2.1,p.enclosure.plate+.03)),hit=shell.intersect(beyond);close(hit.volume(),0,1e-8);hit.delete();beyond.delete();
  }
  const overlap=shell.intersect(plate);close(overlap.volume(),0,.01);overlap.delete();shell.delete();plate.delete();
 }
});

test('independent cap profiles preserve shell and holes and round-trip',()=>{
 const p=newProject();p.enclosure.wood='plastic';const a=buildAssembly(wasm,p);
 Object.assign(p.enclosure,{capSameAsCase:false,capEdge:'fillet',capRadius:3});
 const b=buildAssembly(wasm,p);valid(b.left);valid(b.right);close(a.shell.volume,b.shell.volume);assert.deepEqual(a.screwCenters,b.screwCenters);assert.deepEqual(a.capOutline,b.capOutline);assert.notEqual(a.left.volume,b.left.volume);
 assert.deepEqual(parseProject(JSON.stringify(p)),p);
 p.enclosure.capSameAsCase=true;const linked=buildAssembly(wasm,p);assert.deepEqual(linked.capOutline,a.capOutline);
 p.enclosure.capSameAsCase=false;p.enclosure.wood='plastic';valid(buildAssembly(wasm,p).left);
});
test('continuous face clearances follow shell and shelf while end rails stay localized',async()=>{
 const {faceMargins,faceSupportKeepouts}=await import('../src/model');
 const p=newProject(),c=faceMargins(p,'control'),b=faceMargins(p,'back');
 assert.ok(c.top<5&&c.bottom<5);assert.ok(b.top<5&&b.bottom<11);
 const zones=faceSupportKeepouts(p,'control');assert.ok(zones.every(z=>z.x+z.w<=8.25||z.x>=171.75));
 p.layouts.control=[{id:'near-edge',name:'near edge',kind:'circle',x:80,y:c.bottom+.1,w:3,h:3}];
 assert.deepEqual(issues(p),[]);valid(buildAssembly(wasm,p).shell);
 p.layouts.control[0].x=5;assert.ok(issues(p).some(s=>s.includes('support exclusion')));
});

test('joystick deeper flat follows the closest post to the window',async()=>{
 const {postOutline}=await import('../src/component-outline');
 const p=newProject(),q=structuredClone(defaultComponents().find(c=>c.id==='builtin-joystick')!.shapes[0]);assert.equal(q.rotation,270);q.rotation=0;q.x+=40;q.y+=30;p.layouts.control=[q];
 const a=buildAssembly(wasm,p),s=solid(a.shell),d=dimensions(p),cx=q.x+q.w/2,cy=q.y+q.w/2;
 const pt=(x:number,y:number,z:number):[number,number,number]=>[x,d.c*y+d.s*z,p.enclosure.height-d.rise+d.s*y-d.c*z];
 const centers=postCenters(q),closest=centers.reduce((a,b)=>Math.hypot(a.x-cx,a.y-cy)<Math.hypot(b.x-cx,b.y-cy)?a:b);
 for(const post of centers){
  assert.equal(post.diameter,5);assert.equal(post.flatWall,post===closest?-.5:.5);
  const length=Math.hypot(cx-post.x,cy-post.y),nx=(cx-post.x)/length,ny=(cy-post.y)/length;
  close(Math.max(...postOutline(q,post).map(v=>(v[0]-post.x)*nx+(v[1]-post.y)*ny)),post.bore/2+post.flatWall!);
  for(const [offset,inside] of [[1.55,true],[2.1,false]] as const){
   const probe=wasm.Manifold.sphere(.03,8).translate(pt(post.x+nx*offset,post.y+ny*offset,12)),hit=s.intersect(probe);
   close(hit.volume(),inside&&post.flatWall!>=0?probe.volume():0,1e-7);hit.delete();probe.delete();
  }
 }
 s.delete();
});

test('34 mm width retains separated countersinks and valid four/six screw solids',()=>{
 for(const width of [34,35,36])for(const screws of [4,6] as const){
  const p=newProject();Object.assign(p.enclosure,{width,screws});assert.deepEqual(issues(p),[]);
  const a=buildAssembly(wasm,p);[a.shell,a.bottom,a.left,a.right].forEach(valid);
  const centers=bottomCenters(p);for(let i=0;i<centers.length;i++)for(let j=i+1;j<centers.length;j++)assert.ok(Math.hypot(centers[i][0]-centers[j][0],centers[i][1]-centers[j][1])>=7-1e-8);
 }
 const p=newProject();p.enclosure.width=33.99;assert.ok(issues(p).some(s=>s.includes('at least 34 mm')));
});

test('V-bit chamfer uses shared origin, compensated tip and bounded depths before flat milling',()=>{
 for(const tip of [0,.4]){
  const p=newProject();p.machining.vBitDiameter=6.35;p.machining.vBitTip=tip;assert.deepEqual(parseProject(JSON.stringify(p)),p);
  const outline=[[0,0],[30,0],[30,20],[0,20]],flat=makeToolpath(p,outline,[]),cam=makeChamferToolpath(p,outline)!;
  assert.deepEqual(cam.origin,flat.origin);assert.equal(cam.width,flat.width);assert.equal(cam.height,flat.height);
  close(cam.paths[0][0][0],flat.origin[0]-tip/2);close(cam.paths[0][0][1],flat.origin[1]-tip/2);
  // At the bottom straight edge, cone radius at stock top is tip/2+depth.
  // The inner flank reaches exactly the specified 2 mm inset.
  close(cam.paths[0][1][1]-flat.origin[1]+tip/2+p.enclosure.radius,2);
  let z=0,lastDepth=0;for(const line of cam.code.split('\n')){if(line.startsWith('G0 X'))assert.ok(z>=p.machining.safeZ);const match=line.match(/ Z(-?[\d.]+)/);if(match){z=Number(match[1]);if(z<0){assert.ok(lastDepth-z<=p.machining.stepDown+1e-8);lastDepth=z;}}}
  close(lastDepth,-2);assert.match(cam.code,/RUN FIRST/);assert.match(cam.code,/G21 G17 G90 G94 G54/);assert.match(cam.code,/G0 Z5.0000\nM5\nM9\nM2\n$/);assert.doesNotMatch(cam.code,/G38|M6|G28|\$H|\$X/);
  const a=buildAssembly(wasm,p),files=unpackProject(p,a);assert.ok(files['gcode/end-cap-chamfer.nc']);assert.match(strFromU8(files['README.txt']),/re-probe G54 Z on an uncut/);
 }
 const p=newProject(),outline=[[0,0],[30,0],[30,20],[0,20]];
 p.machining.vBitDiameter=3;assert.throws(()=>makeChamferToolpath(p,outline),/at least 4 mm/);
 p.machining.vBitDiameter=6.35;p.machining.vBitTip=6.35;assert.throws(()=>makeChamferToolpath(p,outline),/tip diameter/);
 p.enclosure.capSameAsCase=false;p.enclosure.capEdge='fillet';assert.equal(makeChamferToolpath(p,outline),null);
 p.enclosure.capEdge='chamfer';p.enclosure.capRadius=0;assert.equal(makeChamferToolpath(p,outline),null);
});

test('wood chamfers match plastic bevels and omit unsupported fillet CNC',()=>{
 const p=newProject();p.enclosure.capSameAsCase=false;p.enclosure.capEdge='chamfer';p.enclosure.capRadius=2;
 const wood=buildAssembly(wasm,p);p.enclosure.wood='plastic';const plastic=buildAssembly(wasm,p);close(wood.left.volume,plastic.left.volume);
 p.enclosure.wood='walnut';p.enclosure.capRadius=6;assert.ok(issues(p).some(s=>s.includes('full-thickness rim')));
 p.enclosure.capEdge='fillet';p.enclosure.capRadius=2;const zip=unpackProject(p,buildAssembly(wasm,p));assert.equal(zip['gcode/end-cap-chamfer.nc'],undefined);assert.match(strFromU8(zip['README.txt']),/No chamfer program/);
});

test('enlarged side and cap holes preserve bottom boss pilots',()=>{
 const p=newProject(),d=dimensions(p),a=buildAssembly(wasm,p),s=solid(a.shell),cap=solid(a.left),plate=solid(a.bottom);
 const has=(solid:ReturnType<typeof wasm.Manifold.cube>,point:[number,number,number])=>{const probe=wasm.Manifold.sphere(.015,8).translate(point),hit=solid.intersect(probe),v=hit.volume()/probe.volume();hit.delete();probe.delete();return v>.99;};
 for(const [y,z] of screwCenters(p)){
  assert.equal(has(s,[4,y+1.3,z]),false);assert.equal(has(s,[4,y+1.4,z]),true);
  assert.equal(has(cap,[-1,y+1.75,z]),false);assert.equal(has(cap,[-1,y+1.85,z]),true);
 }
 for(const [x,y] of bottomCenters(p)){
  const point=(r:number,n:number):[number,number,number]=>[x+r,y*d.c+n*d.s,d.rise-y*d.s+n*d.c];
  assert.equal(has(s,point(1.2,p.enclosure.plate+.25)),false);assert.equal(has(s,point(1.3,p.enclosure.plate+.25)),true);
  assert.equal(has(plate,point(1.75,2)),false);assert.equal(has(plate,point(1.85,2)),true);
 }
 const cam=makeToolpath(p,a.capOutline,a.screwCenters);assert.match(cam.code,/clearance holes - diameter 3.6 mm/);
 // The last pocket loop before the outside contour is the fourth through hole.
 const loop=cam.paths[cam.paths.length-2],center=a.screwCenters[3];close(Math.max(...loop.map(([x,y])=>Math.hypot(x-center[0]-cam.origin[0],y-center[1]-cam.origin[1])))+p.machining.tool/2,1.8,1e-6);
 [s,cap,plate].forEach(v=>v.delete());
});
test('parameterized cap holes round-trip and countersinks match depth and CAM',()=>{
 const p=newProject();Object.assign(p.enclosure,{capHoleDiameter:3.8,capHeadDiameter:6.2,capRecessDepth:2,capCountersunk:false,capSameAsCase:false,capRadius:0});
 assert.deepEqual(parseProject(JSON.stringify(p)),p);
 let a=buildAssembly(wasm,p);valid(a.left);
 assert.match(makeToolpath(p,a.capOutline,a.screwCenters).code,/diameter 6.2 mm, depth 2 mm/);
 p.enclosure.capCountersunk=true;a=buildAssembly(wasm,p);valid(a.left);valid(a.right);
 const cap=solid(a.left),[y,z]=screwCenters(p)[0];
 // Radius 2.5 lies in the cone only for the outermost 0.6 mm.
 const hits=cap.rayCast([-6.1,y+2.5,z],[-4,y+2.5,z]);
 assert.equal(hits.length,1);close(hits[0].position[0],-5.4,.02);cap.delete();
 const flat=makeToolpath(p,a.capOutline,a.screwCenters);assert.doesNotMatch(flat.code,/Screw head recesses/);
 const v=makeChamferToolpath(p,a.capOutline)!;assert.ok(v);assert.match(v.code,/G1 Z-3.1000/);assert.equal(v.paths.length,4);
 const files=unpackProject(p,a);assert.ok(files['gcode/end-cap-chamfer.nc']);
 p.machining.vBitTip=4;assert.throws(()=>makeChamferToolpath(p,a.capOutline),/tip diameter/);p.machining.vBitTip=0;p.enclosure.woodThickness=3;assert.throws(()=>makeChamferToolpath(p,a.capOutline),/pass through/);p.enclosure.woodThickness=6;
 p.enclosure.capHeadDiameter=4; p.enclosure.capHoleDiameter=5;assert.ok(issues(p).some(s=>s.includes('head diameter')));
});
test('front uses the narrow exterior face and exports independent cutouts',async()=>{
 const {faceSize,faceMargins,faceSupportKeepouts}=await import('../src/model');
 const p=newProject(),d=dimensions(p),base=buildAssembly(wasm,p);
 close(faceSize(p,'front').h,d.frontHeight);
 const q={id:'front-port',name:'Front port',kind:'rect' as const,x:60,y:12,w:10,h:5};p.layouts.front=[q];
 assert.deepEqual(issues(p),[]);const a=buildAssembly(wasm,p);valid(a.shell);
 close(base.shell.volume-a.shell.volume,150,.1);
 const s=solid(a.shell);assert.equal(s.rayCast([65,-1,d.rise+14],[65,4,d.rise+14]).length,0);
 assert.ok(s.rayCast([65,d.depth-4,14],[65,d.depth+1,14]).length>0);s.delete();
 assert.deepEqual(parseProject(JSON.stringify(p)),p);
 const legacy=JSON.parse(JSON.stringify(p));delete legacy.layouts.front;assert.deepEqual(parseProject(JSON.stringify(legacy)).layouts.front,[]);
 const files=unpackProject(p,a);assert.ok(files['2d/front.svg']);assert.ok(files['2d/front.dxf']);assert.match(layoutSVG(p,'front'),/scale\(1 -1\)/);
 const m=faceMargins(p,'front');assert.ok(m.bottom>p.enclosure.plate&&m.top>0);assert.ok(faceSupportKeepouts(p,'front').length>=6);
 q.x=0;q.y=0;assert.ok(issues(p).some(v=>v.startsWith('Front:')));
});
test('front supports inward guides and opening treatments without touching rear wall',()=>{
 for(const style of ['chamfer','fillet'] as const)for(const side of ['internal','external'] as const){
 const p=newProject();p.enclosure.height=65;const d=dimensions(p);
 p.layouts.front=[{id:'f',name:'Front guide',kind:'circle',x:60,y:15,w:6,h:6,edgeTreatment:{style,side},guide:{innerWidth:12,innerHeight:12,wall:1,height:2,offsetX:0,offsetY:0}}];
 assert.deepEqual(issues(p),[]);const a=buildAssembly(wasm,p);valid(a.shell);const s=solid(a.shell);
 assert.equal(s.rayCast([63,-1,d.rise+18],[63,6,d.rise+18]).length,0);
 assert.ok(s.rayCast([69.5,2,d.rise+18],[69.5,6,d.rise+18]).length>0);s.delete();
 }
});
test('front opening near a support corner removes only its circular wall aperture',async()=>{
 const {faceSupportKeepouts}=await import('../src/model');const p=newProject();p.enclosure.height=80;
 const base=buildAssembly(wasm,p),zone=faceSupportKeepouts(p,'front')[0];
 p.layouts.front=[{id:'near-support',name:'Circle cutout',kind:'circle',x:zone.x+zone.w-.1,y:zone.y+zone.h-.1,w:10,h:10}];
 assert.deepEqual(issues(p),[]);const a=buildAssembly(wasm,p);valid(a.shell);close(base.shell.volume-a.shell.volume,Math.PI*25*p.enclosure.wall,.7);
});
test('single aligned screw post supports a 2.7 mm through hole on every face',async()=>{
 const {postsError}=await import('../src/component-outline');
 for(const face of ['control','back','front'] as const){
 const p=newProject();p.enclosure.height=80;
 const q={id:'post',name:'Through post',kind:'circle' as const,x:50,y:20,w:2.7,h:2.7,guide:{innerWidth:6,innerHeight:6,offsetX:0,offsetY:0,wall:1,height:2,fence:false,distanceFromFace:6,outline:{kind:'posts' as const,posts:[{x:0,y:0,diameter:6,bore:2.7,boreDepth:6}]}}};
 p.layouts[face]=[q];assert.equal(postsError(q.guide,q),undefined);assert.deepEqual(issues(p),[]);assert.deepEqual(parseProject(JSON.stringify(p)),p);
 const a=buildAssembly(wasm,p);valid(a.shell);const s=solid(a.shell),d=dimensions(p),x=q.x+1.35,y=q.y+1.35;
 const pt=(xx:number,n:number):[number,number,number]=>face==='control'?[xx,d.c*y+d.s*n,p.enclosure.height-d.rise+d.s*y-d.c*n]:face==='back'?[xx,d.depth-n,y]:[xx,n,d.rise+y];
 assert.equal(s.rayCast(pt(x,-1),pt(x,7)).length,0);assert.equal(s.rayCast(pt(x+2,4),pt(x+2,7)).length,1);s.delete();
 q.guide.offsetX=1;assert.match(postsError(q.guide,q)!,/Post 1: pilot depth.*5.2.*0.8 mm/);assert.throws(()=>parseProject(JSON.stringify(p)),/Post 1: pilot depth/);
 q.guide.offsetX=0;q.guide.outline.posts[0].boreDepth=7;assert.match(postsError(q.guide,q)!,/pilot depth/);
 }
});

test('back seating ledge has a minimal beveled tip while retaining plate contact',async()=>{
 const {faceMargins}=await import('../src/model');
 for(const angle of [0,10,30]){
  const p=newProject();Object.assign(p.enclosure,{angle,height:90});const d=dimensions(p),insets=bottomInsets(p),a=buildAssembly(wasm,p),shell=solid(a.shell);valid(a.shell);
  const t=d.surfaceDepth-insets.back-.25-1.95;
  const frame=(n:number):[number,number,number]=>[40,t*d.c+n*d.s,d.rise-t*d.s+n*d.c];
  for(const [n,inside] of [[p.enclosure.plate+.03,true],[p.enclosure.plate+.5,false]] as const){
   const probe=wasm.Manifold.sphere(.02,8).translate(frame(n)),hit=shell.intersect(probe);close(hit.volume(),inside?probe.volume():0,1e-8);hit.delete();probe.delete();
  }
  const margin=faceMargins(p,'back').bottom;assert.ok(margin>p.enclosure.plate);
  shell.delete();
 }
});

test('outer bottom bosses sit 8 mm from ends with matching plate holes',()=>{
 for(const screws of [4,6] as const){
  const p=newProject();p.enclosure.screws=screws;const d=dimensions(p),centers=bottomCenters(p),a=buildAssembly(wasm,p),shell=solid(a.shell),plate=solid(a.bottom);
  assert.deepEqual([...new Set(centers.map(c=>c[0]))],screws===6?[8,90,172]:[8,172]);
  for(const [x,y] of centers){
   const frame=(n:number):[number,number,number]=>[x,y*d.c+n*d.s,d.rise-y*d.s+n*d.c];
   assert.equal(plate.rayCast(frame(-1),frame(p.enclosure.plate+.1)).length,0);
   assert.equal(shell.rayCast(frame(p.enclosure.plate-.1),frame(p.enclosure.plate+15)).length,0);
  }
  shell.delete();plate.delete();
 }
});

test('bottom cutouts modify only the inset plate in exterior underside coordinates',()=>{
 const p=newProject(),base=buildAssembly(wasm,p),d=dimensions(p),i=bottomInsets(p),size=faceSize(p,'bottom');
 close(size.w,d.width-.5);close(size.h,d.surfaceDepth-i.front-i.back-.5);
 const q={id:'bottom-port',name:'Bottom port',kind:'circle' as const,x:30,y:24,w:8,h:8};p.layouts.bottom=[q];assert.deepEqual(issues(p),[]);
 const a=buildAssembly(wasm,p);valid(a.bottom);close(a.shell.volume,base.shell.volume);close(base.bottom.volume-a.bottom.volume,48/2*16*Math.sin(2*Math.PI/48)*p.enclosure.plate,.001);
 const plate=solid(a.bottom),t=i.front+.25+q.y+4,x=d.width-.25-q.x-4;
 const at=(n:number):[number,number,number]=>[x,t*d.c+n*d.s,d.rise-t*d.s+n*d.c];assert.equal(plate.rayCast(at(-1),at(p.enclosure.plate+1)).length,0);plate.delete();
 assert.deepEqual(parseProject(JSON.stringify(p)),p);const legacy=JSON.parse(JSON.stringify(p));delete legacy.layouts.bottom;assert.deepEqual(parseProject(JSON.stringify(legacy)).layouts.bottom,[]);
 const files=unpackProject(p,a);assert.ok(files['2d/bottom.svg']);assert.ok(files['2d/bottom.dxf']);assert.match(strFromU8(files['2d/bottom.svg']),/cx="34"/);
});
test('bottom relief and mounting features use plate thickness and remain on the plate',()=>{
 for(const kind of ['fence','posts','pocket'] as const){
  const p=newProject();p.enclosure.wall=1.6;p.enclosure.plate=3;const base=buildAssembly(wasm,p);
  p.layouts.bottom=[{id:'b',name:'bottom',kind:'circle',x:45,y:35,w:5,h:5,edgeTreatment:{style:'chamfer',side:'external'},guide:{innerWidth:12,innerHeight:12,wall:1,height:2,offsetX:0,offsetY:0,fence:kind==='fence',distanceFromFace:kind==='pocket'?2:7,...(kind==='posts'?{outline:{kind:'posts',posts:[{x:7,y:0,diameter:5,bore:2.5,boreDepth:3}]}}:{})}}];
  assert.deepEqual(issues(p),[]);const a=buildAssembly(wasm,p);valid(a.bottom);close(a.shell.volume,base.shell.volume);assert.notEqual(a.bottom.volume,base.bottom.volume);
  const overlap=solid(a.shell).intersect(solid(a.bottom));close(overlap.volume(),0,.001);overlap.delete();
 }
});
test('bottom exclusions follow countersinks, shelves and four or six screw positions',()=>{
 for(const screws of [4,6] as const){const p=newProject();p.enclosure.screws=screws;const circles=bottomScrewZones(p),size=faceSize(p,'bottom');assert.equal(circles.length,screws);assert.equal(circles[0].r,3.9);assert.equal(faceMargins(p,'bottom').bottom,2.5);assert.ok(faceSupportKeepouts(p,'bottom').length===4);
 for(const c of circles){p.layouts.bottom=[{id:'bad',name:'collides',kind:'circle',x:c.x-.5,y:c.y-.5,w:1,h:1}];assert.ok(issues(p).some(s=>s.includes('exclusion')));}
 p.layouts.bottom=[{id:'seat',name:'seat',kind:'rect',x:size.w/2,y:1,w:2,h:1}];assert.ok(issues(p).some(s=>s.includes('hardware margin')));
 if(screws===6){const c=circles[2];p.layouts.bottom=[{id:'clear',name:'clear',kind:'circle',x:c.x+4.2,y:c.y-.25,w:.5,h:.5}];assert.deepEqual(issues(p),[]);}
 }
});

test('DB-25 rear flange pocket leaves 1.6 mm mounting skin and open mounting bores',()=>{
 const p=newProject();p.enclosure.angle=0;p.enclosure.height=60;
 p.layouts.back=structuredClone(defaultComponents().find(c=>c.id==='builtin-db25-male')!.shapes).map(q=>({...q,x:q.x+50,y:q.y+20}));
 assert.deepEqual(issues(p),[]);
 const a=buildAssembly(wasm,p);valid(a.shell);
 const s=solid(a.shell),probe=(x:number,z:number,y:number)=>s.rayCast([x,y-.02,z],[x,y+.02,z]).length;
 // Above aperture, inside flange pocket: outer skin remains, inner material removed.
 const x=75.045,z=31;
 assert.ok(probe(x,z,110)>0);
 assert.ok(probe(x,z,108.4)>0);
 assert.equal(s.rayCast([x,106.99,z],[x,108.3,z]).length,0);
 for(const hole of p.layouts.back.slice(1))assert.equal(s.rayCast([hole.x+hole.w/2,111,hole.y+hole.w/2],[hole.x+hole.w/2,106,hole.y+hole.w/2]).length,0);
 s.delete();
});

test('optional circular face diameter limits relief depth on the selected face',()=>{
 for(const style of ['chamfer','fillet'] as const)for(const side of ['internal','external'] as const){
  const p=newProject();
  p.layouts.back=[{id:'hole',name:'M3 countersink',kind:'circle',x:60,y:20,w:3,h:3,edgeTreatment:{style,side,diameter:5}}];
  assert.deepEqual(issues(p),[]);assert.deepEqual(parseProject(JSON.stringify(p)),p);
  const a=buildAssembly(wasm,p);valid(a.shell);const shell=solid(a.shell);
  const sample=(depth:number)=>{const box=wasm.Manifold.cube([.08,.08,.08]).translate([63.46,110-depth-.04,21.46]),part=shell.intersect(box),volume=part.volume();part.delete();box.delete();return volume;};
  close(sample(side==='external'?.1:2.9),0,1e-6);
  assert.ok(sample(side==='external'?2.9:.1)>.0004,'opposite face keeps straight bore');
  shell.delete();
  p.layouts.back[0].edgeTreatment!.diameter=10;assert.ok(issues(p).some(x=>x.includes('Face opening diameter')));
 }
});

import {groupFrame,pasteAcrossFaces} from '../src/layout';
import {groupSelection} from '../src/editing';
import {designConflicts} from '../src/design-feedback';
test('group platform keeps both bores open, rotates with them and checks all members',()=>{
 const p=newProject(),items=p.layouts.back=[50,62].map((x,i):import('../src/model').Shape=>({id:String(i),name:'Hole',kind:'circle',x,y:22,w:4,h:4,group:'pair'}));
 items[0].groupGuide={rotation:0,guide:{innerWidth:18,innerHeight:6,offsetX:0,offsetY:0,wall:1,height:2,distanceFromFace:5}};
 assert.deepEqual(parseProject(JSON.stringify(p)),p);
 assert.deepEqual(issues(p),[]);
 const a=buildAssembly(wasm,p);valid(a.shell);const shell=solid(a.shell);
 for(const x of [52,64])assert.equal(shell.rayCast([x,111,24],[x,101,24]).length,0);
 assert.ok(shell.rayCast([58,104,24],[58,106,24]).length);
 assert.ok(shell.rayCast([58,102,27.5],[58,104,27.5]).length);
 shell.delete();
 rotateSelection(items,90);assert.deepEqual(issues(p),[]);
 const copy=pasteAcrossFaces(items,'back','control',{w:180,h:110});
 assert.equal(groupFrame(copy).rotation,-90);
 groupFrame(items).guide!.innerWidth=10;
 assert.equal(designConflicts(p).length,2);
 assert.equal(groupFrame(copy).guide!.innerWidth,18);
 groupSelection(items,false);assert.deepEqual(issues(p),[]);assert.ok(!items[0].groupGuide);
});

test('Bottom shared fences can overlap exterior countersinks but must clear the inner boss',()=>{
 for(const screws of [4,6] as const){
  const p=newProject();p.enclosure.screws=screws;
  const c=bottomScrewZones(p)[3];
  const inside=bottomScrewZones(p,p.enclosure.plate)[3];
  close(inside.r,2.75);
  const guide={innerWidth:12,innerHeight:12,wall:1,height:2,offsetX:0,offsetY:0};
  p.layouts.bottom=[-2,2].map(dx=>({id:String(dx),name:'Hole',kind:'circle',x:c.x+dx-1,y:c.y-11,w:2,h:2,group:'pair'}));
  p.layouts.bottom[0].groupGuide={rotation:0,guide};
  assert.deepEqual(issues(p),[]);
  const assembly=buildAssembly(wasm,p);valid(assembly.bottom);
  const shell=solid(assembly.shell),plate=solid(assembly.bottom),collision=shell.intersect(plate);
  close(collision.volume(),0,1e-3);collision.delete();shell.delete();plate.delete();
  guide.offsetY=.26;
  assert.ok(issues(p).some(s=>s.includes('screw support exclusion')));
  p.layouts.bottom=[{id:'cut',name:'Through',kind:'circle',x:c.x-.5,y:c.y-4,w:1,h:1}];
  assert.ok(issues(p).some(s=>s.includes('screw support exclusion')));
 }
});

test('Bottom recess checks the screw cone at cavity depth, independently of raised fence',()=>{
 const p=newProject(),c=bottomScrewZones(p)[3];
 const guide={innerWidth:8,innerHeight:8,wall:1,height:2,offsetX:0,offsetY:0,distanceFromFace:.5,fence:false};
 p.layouts.bottom=[{id:'hole',name:'Hole',kind:'circle',x:c.x-1,y:c.y-8,w:2,h:2,guide}];
 assert.ok(issues(p).some(s=>s.includes('screw support exclusion')));
 guide.distanceFromFace=1.6;
 assert.deepEqual(issues(p),[]);
 guide.fence=true;guide.distanceFromFace=.5;p.layouts.bottom[0].y-=1;
 assert.deepEqual(issues(p),[]);
});

test('partial countersinks leave manifold bores after binary STL rounding',()=>{
 const p=newProject();
 Object.assign(p.enclosure,{width:190,depth:150,height:60,angle:0,overhang:0});
 p.layouts.bottom=[28,117].map(x=>({id:String(x),name:'hole',kind:'circle',x,y:8,w:3,h:3,edgeTreatment:{style:'chamfer',side:'external',diameter:5}}));
 const bytes=unpackProject(p,buildAssembly(wasm,p))['stl/bottom-plate.stl'];
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const edges=new Set<string>();
 for(let i=84;i<bytes.length;i+=50){
  const vec=(j:number)=>[0,4,8].map(k=>view.getFloat32(i+j*12+k,true));
  const [normal,a,b,c]=[0,1,2,3].map(vec);
  const u=b.map((v,k)=>v-a[k]),v=c.map((x,k)=>x-a[k]);
  const dot=normal.reduce((sum,n,k)=>sum+n*(u[(k+1)%3]*v[(k+2)%3]-u[(k+2)%3]*v[(k+1)%3]),0);
  assert.ok(dot>0,'facet must have positive area and agree with its normal');
  for(const [from,to] of [[a,b],[b,c],[c,a]]){
   const key=from+'>'+to;
   assert.ok(!edges.has(key),'duplicate directed edge');
   edges.add(key);
  }
 }
 for(const edge of edges)assert.ok(edges.has(edge.split('>').reverse().join('>')),'missing opposite edge');
});
