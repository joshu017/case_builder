import {edgeRelief} from './model';
import {guideShapes,shapeBounds} from './layout';
import {outlinePoints,postCenters,postOutline,fenceEnabled,guideReach} from './component-outline';
import {rectangleOutline} from './layout';
import type { ManifoldToplevel, Manifold, CrossSection, Vec2 } from 'manifold-3d';
import { printRailGusset, capHoles, capEdgeProfile, dimensions, endSupportLength, bottomBossRoof, railCenters, screwRailRadius, screwCenters, bottomCenters, bottomInsets, profileCornerLimit, guideBounds, issues, type Project, type Shape } from './model';
export type MeshData = { positions: Float32Array; indices: Uint32Array; volume: number };
export type Assembly = { shell:MeshData; bottom:MeshData; left:MeshData; right:MeshData; capOutline:number[][]; screwCenters:number[][]; printBounds:number[] };
export function profile(p:Project):Vec2[] {
 const d=dimensions(p), h=p.enclosure.height;
 return [[0,d.rise],[d.depth,0],[d.depth,h],[0,h-d.rise]];
}
export function softened(poly:Vec2[], amount:number, mode:string):Vec2[] {
 if(mode==='sharp'||amount<=0)return poly;
 const out:Vec2[]=[];
 for(let i=0;i<poly.length;i++) {
  const prev=poly[(i+poly.length-1)%poly.length],v=poly[i],next=poly[(i+1)%poly.length];
  const va=[prev[0]-v[0],prev[1]-v[1]],vb=[next[0]-v[0],next[1]-v[1]],la=Math.hypot(...va),lb=Math.hypot(...vb);
  const u=va.map(x=>x/la),w=vb.map(x=>x/lb),theta=Math.acos(Math.max(-1,Math.min(1,u[0]*w[0]+u[1]*w[1])));
  const tangent=Math.min(amount/Math.tan(theta/2),la/2,lb/2);
  const a:Vec2=[v[0]+u[0]*tangent,v[1]+u[1]*tangent],b:Vec2=[v[0]+w[0]*tangent,v[1]+w[1]*tangent];
  if(mode==='chamfer'){out.push(a,b);continue;}
  const r=tangent*Math.tan(theta/2), bis=[u[0]+w[0],u[1]+w[1]],l=Math.hypot(...bis);
  const center=[v[0]+bis[0]/l*r/Math.sin(theta/2),v[1]+bis[1]/l*r/Math.sin(theta/2)];
  let aa=Math.atan2(a[1]-center[1],a[0]-center[0]),bb=Math.atan2(b[1]-center[1],b[0]-center[0]);while(bb<aa)bb+=Math.PI*2;
  for(let n=0;n<=12;n++){const t=aa+(bb-aa)*n/12;out.push([center[0]+r*Math.cos(t),center[1]+r*Math.sin(t)]);}
 }
 return out;
}
/** Small 0.6 mm chamfers at wall/rail intersections, with a bonded overlap. */
export function railWallChamfers(center:Vec2, wallPoint:Vec2, inward:Vec2, radius=3.2):Vec2[][] {
 const distance=(center[0]-wallPoint[0])*inward[0]+(center[1]-wallPoint[1])*inward[1];
 const tangent:Vec2=[-inward[1],inward[0]], overlap=0.25;
 const intersection=Math.sqrt(Math.max(0,radius*radius-distance*distance));
 const run=Math.max(intersection+.6,distance-radius+.6);
 // Intersect the 45-degree line u+v=run with the near circle surface.
 const discriminant=(run+distance)**2-2*(run*run+distance*distance-radius*radius);
 const depth=(run+distance-Math.sqrt(Math.max(0,discriminant)))/2+0.1;
 const origin:Vec2=[center[0]-distance*inward[0],center[1]-distance*inward[1]];
 const at=(u:number,v:number):Vec2=>[origin[0]+u*tangent[0]+v*inward[0],origin[1]+u*tangent[1]+v*inward[1]];
 // A thin wall can sit outside the reduced rail radius. Bridge that gap fully
 // instead of leaving sealed slivers between the rail, wall and print gusset.
 if(distance>=radius-.1){
  const points=[at(-radius,-overlap),at(radius,-overlap),at(radius,distance),at(-radius,distance)];
  const [a,b,c]=points;if((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])<0)points.reverse();
  return [points];
 }
 return [-1,1].map(sign=>{
  const points=[at(sign*(run+overlap),-overlap),at(sign*(run-depth),depth),at(0,-overlap)];
  const [a,b,c]=points;
  if((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])<0)points.reverse();
  return points;
 });
}
/** Straight 45-degree gusset covering the full bed-facing half of a rail. */
export {printRailGusset} from './model';
export function buildAssembly(wasm:ManifoldToplevel,p:Project):Assembly {
 const errors=issues(p);if(errors.length)throw Error(errors[0]);
 const objects:(Manifold|CrossSection)[]=[];
 const keep=<T extends Manifold|CrossSection>(o:T):T=>{objects.push(o);return o;};
 const {Manifold:M,CrossSection:C}=wasm, e=p.enclosure,d=dimensions(p),deg=e.angle/2;
 const move=(s:Manifold,v:[number,number,number])=>keep(s.translate(v));
 const rotate=(s:Manifold,a:[number,number,number])=>keep(s.rotate(a));
 const cube=(size:[number,number,number])=>keep(M.cube(size));
 const cyl=(h:number,r:number,r2=r)=>keep(M.cylinder(h,r,r2,48));
 const cross=(pts:Vec2[])=>keep(new C([pts]));
 const extrude=(c:CrossSection,l:number)=>keep(c.extrude(l));
 const yz=(s:Manifold)=>keep(s.transform([0,1,0,0, 0,0,1,0, 1,0,0,0, 0,0,0,1]));
 const cut=(a:Manifold,b:Manifold)=>keep(a.subtract(b));
 const add=(a:Manifold,b:Manifold)=>keep(a.add(b));
 const bottomFrame=(s:Manifold)=>move(rotate(s,[-deg,0,0]),[0,0,d.rise]);
 const mesh=(s:Manifold):MeshData=>{
  if(s.isEmpty()||s.status()!=='NoError')throw Error('Solid generation failed. Check enclosure dimensions.');
  const m=s.getMesh(),pos=new Float32Array(m.numVert*3);
  for(let i=0;i<m.numVert;i++)pos.set(m.vertProperties.slice(i*m.numProp,i*m.numProp+3),i*3);
  return {positions:pos,indices:new Uint32Array(m.triVerts),volume:s.volume()};
 };
 try {
  const outerCS=cross(softened(profile(p),e.radius,e.edge));
  const outer=yz(extrude(outerCS,d.width));
  const topOffset=e.wall/d.c;
  const inner=cross([[e.wall,-20],[d.depth-e.wall,-20],[d.depth-e.wall,e.height-e.wall*d.t-topOffset],[e.wall,e.height-d.rise+e.wall*d.t-topOffset]]);
  let shell=cut(outer,yz(extrude(inner,d.width)));
  // Carry the nominal wall around exterior corners independently of screw rails.
  // Remove the lower skin inside the plate opening so it cannot bridge the cavity.
  const insets=bottomInsets(p),pocketDepth=d.surfaceDepth-insets.front-insets.back;
  const insetSkin=keep(outerCS.offset(-e.wall,'Miter'));
  const skinWall=yz(extrude(keep(outerCS.subtract(insetSkin)),d.width));
  const upperSkin=keep(skinWall.intersect(move(cube([d.width,d.depth+2,e.height]),[0,-1,e.height/2])));
  const lowerSkin=keep(skinWall.intersect(move(cube([d.width,d.depth+2,e.height/2]),[0,-1,0])));
  const openBottom=bottomFrame(move(cube([d.width+2,pocketDepth,e.height*2]),[-1,insets.front,-1]));
  shell=add(shell,add(upperSkin,cut(lowerSkin,openBottom)));
  for(const [i,center] of railCenters(p).entries()) {
   const supportLength=endSupportLength(p,i>=2);
   const localSection=(section:CrossSection)=>{const piece=yz(extrude(section,supportLength));return add(piece,move(piece,[d.width-supportLength,0,0]));};
   const [y,z]=center,radius=screwRailRadius(i);
   shell=add(shell,localSection(keep(C.circle(radius,48).translate([y,z]))));
   const front=i===0||i===3;
   const webs=railWallChamfers(center,[front?e.wall:d.depth-e.wall,0],[front?1:-1,0],radius);
   if(i>=2){
    // Fill the entire rail-to-control-face valley, including the inward crown.
    // In print coordinates this is a vertical web, not a projecting roof.
    const h=d.c*y+d.s*z,v=d.s*y-d.c*z,topV=-d.c*(e.height-d.rise)+e.wall-.25;
    const at=(hh:number,vv:number):Vec2=>[d.c*hh+d.s*vv,d.s*hh-d.c*vv];
    if(v>topV)webs.push([at(h-radius,topV),at(h-radius,v),at(h+radius,v),at(h+radius,topV)]);
   }
   for(const triangle of webs)shell=add(shell,localSection(cross(triangle)));
   shell=add(shell,localSection(cross(printRailGusset(p,center,radius))));
   if(i<2){
    // Carry the bottom rails all the way to the plate plane. Their round crowns
    // otherwise leave a shallow groove between the wall and the plate seating surface.
    const railZ=d.s*y+d.c*(z-d.rise);
    if(railZ>e.plate){
     // Match the existing gusset's print-vertical inner edge; a bottom-frame
     // rectangle would introduce an unsupported ledge when the case is sloped.
     const h=d.c*y+d.s*z+(front?radius:-radius),v=d.s*y-d.c*z-radius*(Math.SQRT2-1)-.02;
     const seat=e.plate-.1; // overlap the final trim plane to avoid coplanar Boolean slivers
     const topV=(Math.sin(2*d.a)*h-d.c*d.rise-seat)/Math.cos(2*d.a);
     const wall=front?e.wall-.25:d.depth-e.wall+.25;
     const points:Vec2[]=[[wall,d.rise+(seat-wall*d.s)/d.c],
      [d.c*h+d.s*topV,d.s*h-d.c*topV],
      [d.c*h+d.s*v,d.s*h-d.c*v],[wall,(d.s*wall-v)/d.c]];
     const area=points.reduce((sum,a,j)=>{const b=points[(j+1)%points.length];return sum+a[0]*b[1]-b[0]*a[1];},0);
     if(area<0)points.reverse();
     shell=add(shell,localSection(cross(points)));
    }
   }
  }
  // Close the strip between the wall and the inset plate pocket down to the
  // outside bottom plane. Rail seating webs alone stop at the plate's inner
  // face, leaving an open longitudinal slot beside the plate on thin walls.
  for(const [start,length] of [[-1,insets.front+1],[d.surfaceDepth-insets.back,insets.back+1]]){
   shell=add(shell,bottomFrame(move(cube([d.width,length,e.plate+1.25]),[0,start,-1])));
  }
  // Support 2 mm of the actual plate beyond its 0.25 mm perimeter clearance.
  // Rear ledge has only a small tip thickness and a 45-degree print-facing bevel.
  // The seat is trimmed to the plate's inner plane by the pocket below.
  for(const t of [insets.front+.25+2,d.surfaceDepth-insets.back-.25-2]){
   const n=t>d.surfaceDepth/2?e.plate+.1:Math.max(e.plate+.25,e.wall+.1),point:Vec2=[t*d.c+n*d.s,d.rise-t*d.s+n*d.c];
   const sign=t<d.surfaceDepth/2?1:-1,wall=sign===1?e.wall-.25:d.depth-e.wall+.25;
   const h=d.c*point[0]+d.s*point[1],v=d.s*point[0]-d.c*point[1]-.02;
   const anchor=(v+sign*(wall/d.c-h))/(1+sign*d.t);
   const wallTop:Vec2=[wall,(d.s*wall-anchor)/d.c];
   const points:Vec2[]=[wallTop,point,[t*d.c-d.s,d.rise-t*d.s-d.c],[wallTop[0],d.rise-wallTop[0]*d.t-1/d.c]];
   if(points.reduce((sum,a,i)=>{const b=points[(i+1)%points.length];return sum+a[0]*b[1]-b[0]*a[1];},0)<0)points.reverse();
   shell=add(shell,yz(extrude(cross(points),d.width)));
  }
  shell=keep(shell.intersect(outer));
  // Preserve the complete exterior chamfer on the shell. The rectangular pocket
  // and its seam remain within the flat bottom face, with a flush seating depth.
  const pocket=bottomFrame(move(cube([d.width+2,pocketDepth,e.plate+20]),[-1,insets.front,-20]));
  shell=cut(shell,pocket);
  // Validate the actual remaining perimeter material before intentional holes.
  const innerSkin=keep(outerCS.offset(-.8,'Miter')),skinCS=keep(outerCS.subtract(innerSkin));
  const skin=cut(yz(extrude(skinCS,d.width)),pocket),missing=cut(skin,shell);
  if(missing.volume()>d.width*.002)throw Error('Profile corners leave less than 0.8 mm of shell material. Reduce the corner size or increase wall thickness.');
  let bottom=move(cube([d.width-.5,pocketDepth-.5,e.plate]),[.25,insets.front+.25,0]);
  for(const [x,y] of bottomCenters(p)) {
    // Continue the round collar through the full existing gusset, trimming its
    // mouth to that gusset's 45-degree plane so the pilot stays enclosed.
    const {radius,sign,intercept}=bottomBossRoof(p,y);
    const at=(hh:number,vv:number):Vec2=>[d.c*hh+d.s*vv,d.s*hh-d.c*vv];
    const roof=cross([at(-2000,-sign*2000+intercept),at(-2000,4000),at(2000,4000),at(2000,sign*2000+intercept)]);
    const roofSolid=yz(extrude(roof,d.width));
    const round=move(cyl(30,radius),[x,y,e.plate]);
    // A narrow web reaches the wall at the original slope; the inner end
    // stays round instead of restoring the old full-width wedge.
    const start=sign===1?-1:y,length=sign===1?y+1:d.surfaceDepth-y+1;
    const web=move(cube([radius*2,length,30]),[x-radius,start,e.plate]);
    const collar=keep(bottomFrame(add(round,web)).intersect(roofSolid));
    shell=add(shell,keep(collar.intersect(outer)));
    shell=cut(shell,keep(bottomFrame(move(cyl(e.plate+32,1.25),[x,y,-1])).intersect(move(roofSolid,[0,-d.s*.1,d.c*.1]))));
    bottom=cut(bottom,move(cyl(e.plate+2,1.8),[x,y,-1]));
    const boreRadius=1.8, headRadius=3.4, sinkDepth=headRadius-boreRadius; // 90° included angle
    bottom=cut(bottom,move(cyl(sinkDepth+0.1,headRadius+0.1,boreRadius),[x,y,-0.1]));
  }
  for(const [i,[y,z]] of screwCenters(p).entries()) {
   const pilotDepth=i>=2?endSupportLength(p,true)+.1:11;
   const support=move(rotate(cyl(.2,2),[0,90,0]),[.1,y,z]);
   if(cut(support,shell).volume()>.001)throw Error('Profile corners leave less than 0.65 mm around an end-cap screw pilot. Reduce the corner size or increase wall thickness.');
   shell=cut(shell,move(rotate(cyl(pilotDepth+.1,1.35),[0,90,0]),[-0.1,y,z]));
   shell=cut(shell,move(rotate(cyl(pilotDepth+.1,1.35),[0,90,0]),[d.width-pilotDepth,y,z]));
  }
  const shapeSolid=(q:Shape,length:number)=>q.kind==='circle'?move(cyl(length,q.w/2),[q.x+q.w/2,q.y+q.w/2,0]):extrude(cross(rectangleOutline(q)),length);
  // Distance is measured inward from the outside face on either face plane.
  const onFace=(shape:Manifold,face:'control'|'back'|'front'|'bottom')=>face==='control'?
   move(rotate(keep(shape.mirror([0,0,1])),[deg,0,0]),[0,0,e.height-d.rise]):
   face==='bottom'?move(keep(shape.mirror([1,0,0])),[d.width-.25,insets.front+.25,0]):face==='back'?move(rotate(shape,[90,0,0]),[0,d.depth,0]):move(rotate(keep(shape.mirror([0,0,1])),[90,0,0]),[0,0,d.rise]);
  for(const face of ['control','back','front','bottom'] as const){
   const wall=face==='bottom'?e.plate:e.wall;const guides=guideShapes(p.layouts[face]);let part=face==='bottom'?bottom:shell;
  for(const q of guides)if(q.guide&&q.guide.outline?.kind!=='posts'){
   const g=q.guide,target=g.distanceFromFace??wall,section=cross(outlinePoints(q));
   if(target<wall)part=cut(part,onFace(move(extrude(section,wall-target+.01),[0,0,target]),face));
  }
  for(const q of guides)if(q.guide&&q.guide.outline?.kind!=='posts'){
   const g=q.guide,target=g.distanceFromFace??wall,section=cross(outlinePoints(q));
   if(target>wall){const pad=fenceEnabled(q)?keep(section.offset(.02,'Round')):section;part=add(part,onFace(move(extrude(pad,target-wall+.2),[0,0,wall-.2]),face));}
   if(fenceEnabled(q)){
    const outside=keep(section.offset(g.wall,g.outline?.kind==='polygon'||g.outline?.kind==='circle'?'Round':'Miter'));
    const ring=keep(outside.subtract(section)),height=guideReach(q,wall)-wall;
    part=add(part,onFace(move(extrude(ring,height+.2),[0,0,wall-.2]),face));
   }
  }
  // Disconnected outline islands become four blind-tapped mounting posts, not a platform.
  for(const q of guides)if(q.guide?.outline?.kind==='posts'){
   const target=q.guide.distanceFromFace!;
   for(const post of postCenters(q)){
    if(target>wall)part=add(part,onFace(move(extrude(cross(postOutline(q,post)),target-wall+.2),[0,0,wall-.2]),face));
    else if(target<wall)part=cut(part,onFace(move(extrude(cross(postOutline(q,post)),wall-target+.01),[0,0,target]),face));
    part=cut(part,onFace(move(cyl(post.boreDepth+.01,post.bore/2),[post.x,post.y,target-post.boreDepth]),face));
   }
  }
  const groupDepth=new Map(p.layouts[face].filter(q=>q.groupGuide).map(q=>[q.group,q.groupGuide!.guide.distanceFromFace]));
  const features=guides.filter(q=>q.kind==='internal').map(q=>({box:guideBounds(q),depth:guideReach(q,wall)}));
  // Open the aperture through added outline material as well as the original wall.
  for(const q of p.layouts[face]){
   if(q.kind==='internal')continue;
   let reach=Math.max(wall,q.guide?.distanceFromFace??wall,groupDepth.get(q.group)??0);
   // An independent raised pad can sit directly beneath a through-hole.
   if(features.length){
    const b=shapeBounds(q);
    for(const {box,depth} of features)if(b.x<box.x+box.w&&b.x+b.w>box.x&&b.y<box.y+box.h&&b.y+b.h>box.y)reach=Math.max(reach,depth);
   }
   const treatment=q.edgeTreatment;
   // A second nominal bore would intersect the relief's higher-resolution
   // contour along nearly coincident edges that collapse at STL precision.
   if(!treatment||treatment.style==='none'){
    part=cut(part,onFace(move(shapeSolid(q,reach+2),[0,0,-1]),face));
   }else{
    // Cut the through opening and its relief in one operation.
    const r=edgeRelief(q,wall),steps=treatment.style==='chamfer'?1:32;
    const outline=rectangleOutline(q),cx=q.x+q.w/2,cy=q.y+(q.kind==='circle'?q.w:q.h)/2;
    // Matching contour samples create one closed cutter, avoiding dozens of
    // coplanar Boolean joins and their CPU/memory overhead in the Worker.
    const contour=(spread:number):Vec2[]=>{
     if(q.kind==='circle')return Array.from({length:96},(_,i)=>{const a=i*Math.PI/48;return [cx+(q.w/2+spread)*Math.cos(a),cy+(q.w/2+spread)*Math.sin(a)] as Vec2;});
     return outline.flatMap((p,i)=>{const prev=outline[(i+outline.length-1)%outline.length],next=outline[(i+1)%outline.length];
      const start=Math.atan2(-(p[0]-prev[0]),p[1]-prev[1]);let end=Math.atan2(-(next[0]-p[0]),next[1]-p[1]);while(end<start-1e-8)end+=2*Math.PI;
      const n=Math.max(1,Math.ceil((end-start)/(Math.PI/32)));return Array.from({length:n+1},(_,j)=>{const a=start+(end-start)*j/n;return [p[0]+spread*Math.cos(a),p[1]+spread*Math.sin(a)] as Vec2;});
     });
    };
    // Fillet is concave in the remaining plastic (a hollow seat), not a convex lip.
    const levels=Array.from({length:steps+1},(_,i)=>{const theta=i/steps*Math.PI/2,depth=treatment.style==='chamfer'?r*i/steps:r*(1-Math.cos(theta)),spread=treatment.style==='chamfer'?depth:r*Math.sin(theta);return {z:treatment.side==='internal'?wall-r+depth:r-depth,spread};}).sort((a,b)=>a.z-b.z);
    levels.unshift({...levels[0],z:-.01});
    // Return to the nominal bore beyond an internal flare in a raised pad.
    if(treatment.side==='internal'&&reach>wall+.01){
     levels.push({z:wall+.01,spread:r},{z:wall+.01,spread:0});
    }
    levels.push({...levels.at(-1)!,z:reach+.01});
    const vertices:number[]=[],triangles:number[]=[],ids=new Map<string,number>();
    const vertex=(x:number,y:number,z:number)=>{const p=[x,y,z].map(Math.fround),key=p.join(',');if(!ids.has(key)){ids.set(key,vertices.length/3);vertices.push(...p);}return ids.get(key)!;};
    const rings=levels.map(({z,spread})=>contour(spread).map(([x,y])=>vertex(x,y,z)));
    const tri=(a:number,b:number,c:number)=>{if(a!==b&&b!==c&&a!==c)triangles.push(a,b,c);};
    for(let j=1;j<rings.length;j++)for(let i=0;i<rings[j].length;i++){const k=(i+1)%rings[j].length;tri(rings[j-1][i],rings[j-1][k],rings[j][i]);tri(rings[j-1][k],rings[j][k],rings[j][i]);}
    const lo=vertex(cx,cy,levels[0].z),hi=vertex(cx,cy,levels.at(-1)!.z),first=rings[0],last=rings.at(-1)!;
    for(let i=0;i<first.length;i++){const k=(i+1)%first.length;tri(lo,first[k],first[i]);tri(hi,last[i],last[k]);}
    const cutter=keep(new M(new wasm.Mesh({numProp:3,vertProperties:new Float32Array(vertices),triVerts:new Uint32Array(triangles)})));
    if(cutter.status()!=='NoError')throw Error('Opening edge generation failed.');
    part=cut(part,onFace(cutter,face));
   }

  }
   if(face==='bottom')bottom=part;else shell=part;
  }
  // Release completed shell Boolean intermediates before constructing caps.
  // Keeping every old shell alive through rounded-cap construction can exceed
  // the Worker's WASM memory budget even though the final mesh is small.
  for(let i=objects.length-1;i>=0;i--)if(objects[i]!==shell&&objects[i]!==bottom&&objects[i]!==outerCS){objects[i].delete();objects.splice(i,1);}
  const capProfile=capEdgeProfile(p);
  const capCS=keep(outerCS.offset(e.overhang,'Miter'));
  if(capCS.isEmpty())throw Error('End-cap profile leaves no material. Reduce cap corner size.');
  let cap=extrude(capCS,e.woodThickness);
  if((e.wood==='plastic'||capProfile.edge==='chamfer')&&capProfile.edge!=='sharp'&&capProfile.radius>0){
   // Convex hull of inset sections: outside is z=0, mating face stays full-size.
   const r=capProfile.radius,steps=capProfile.edge==='fillet'?24:1,points:[number,number,number][]=[];
   for(let i=0;i<=steps;i++){
    const theta=i/steps*Math.PI/2;
    const z=capProfile.edge==='fillet'?r*(1-Math.cos(theta)):r*i/steps;
    const inset=capProfile.edge==='fillet'?r*(1-Math.sin(theta)):r-z;
    const section=keep(capCS.offset(-inset,'Miter'));
    for(const [x,y] of section.toPolygons()[0])points.push([x,y,z]);
   }
   for(const [x,y] of capCS.toPolygons()[0])points.push([x,y,e.woodThickness]);
   cap=keep(M.hull(points));
  }
  const holes=capHoles(p);
  for(const [y,z] of screwCenters(p)) {
   const rim=move(cyl(.1,holes.head/2+.75),[y,z,holes.countersunk?0:Math.max(0,holes.depth-.1)]);
   if(cut(rim,cap).volume()>.001)throw Error('Profile corners leave less than 0.75 mm around an end-cap screw recess. Reduce the corner treatment or increase cap overhang.');
   cap=cut(cap,move(cyl(e.woodThickness+2,holes.hole/2),[y,z,-1]));
   // Outside face is local z=0; cylindrical socket-head recess.
   cap=cut(cap,move(holes.countersunk?cyl(holes.depth+.01,holes.head/2+.01,holes.hole/2):cyl(holes.depth+.01,holes.head/2),[y,z,-.01]));
  }
  const left=move(yz(cap),[-e.woodThickness,0,0]);
  // Mirror through the width center so both recesses face outwards.
  const right=move(keep(left.mirror([1,0,0])),[d.width,0,0]);
  const printShell=rotate(shell,[180-deg,0,0]), bb=printShell.boundingBox();
  return {shell:mesh(shell),bottom:mesh(bottomFrame(bottom)),left:mesh(left),right:mesh(right),capOutline:capCS.toPolygons()[0],screwCenters:screwCenters(p),printBounds:bb.max.map((v,i)=>v-bb.min[i])};
 } finally {for(const o of objects.reverse())o.delete();}
}
export function stl(mesh:MeshData,transform?:(x:number,y:number,z:number)=>number[]):Uint8Array {
 const v=new Float32Array(mesh.positions), count=mesh.indices.length/3;
 if(transform){for(let i=0;i<v.length;i+=3)v.set(transform(v[i],v[i+1],v[i+2]),i);}
 const min=[Infinity,Infinity,Infinity];for(let i=0;i<v.length;i++)min[i%3]=Math.min(min[i%3],v[i]);
 const bytes=new Uint8Array(84+count*50),view=new DataView(bytes.buffer);view.setUint32(80,count,true);
 for(let t=0;t<count;t++) {
  const pts=[0,1,2].map(k=>{const i=mesh.indices[t*3+k]*3;return [v[i]-min[0],v[i+1]-min[1],v[i+2]-min[2]];});
  const u=pts[1].map((n,i)=>n-pts[0][i]),w=pts[2].map((n,i)=>n-pts[0][i]);let normal=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],len=Math.hypot(...normal);normal=normal.map(x=>x/(len||1));
  [...normal,...pts.flat()].forEach((n,i)=>view.setFloat32(84+t*50+i*4,n,true));
 }
 return bytes;
}


// UI constraint calculation uses the same solids as export, with component
// layouts omitted so a misplaced cutout cannot masquerade as a corner limit.
const cornerLimitCache=new Map<string,number|null>();
export function maximumSafeCornerSize(wasm:ManifoldToplevel,p:Project):number|null {
 const probe:Project={...p,enclosure:{...p.enclosure},layouts:{control:[],back:[],front:[],bottom:[]}};
 const {radius:unused,color:unusedColor,...keyFields}=probe.enclosure,key=JSON.stringify(keyFields);
 if(cornerLimitCache.has(key))return cornerLimitCache.get(key)!;
 const valid=(radius:number)=>{probe.enclosure.radius=radius;try{buildAssembly(wasm,probe);return true;}catch{return false;}};
 let result:number|null=null;
 if(valid(0)){
  let lo=0,hi=profileCornerLimit(probe);
  if(valid(hi))lo=hi;
  else for(let i=0;i<13;i++){const mid=(lo+hi)/2;if(valid(mid))lo=mid;else hi=mid;}
  result=Math.floor(lo*100)/100;
 }
 if(cornerLimitCache.size>30)cornerLimitCache.clear();cornerLimitCache.set(key,result);return result;
}
