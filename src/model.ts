import {PROJECT_BYTES} from './limits';
export const MIN_ENCLOSURE_WIDTH=34;
import {shapeBounds,guideShapes,groupFrames,selectionUnits} from './layout';
import {cutoutHitsCircle,guideHitsCircle,cutoutHitsBox,guideHitsBox,overlappingOutlines,outlinePoints,outlineContainsCutout,polygonError,postsError,fenceEnabled,guideReach} from './component-outline';
export type Face = 'control' | 'back' | 'front' | 'bottom';
export type Post = {x:number;y:number;diameter:number;bore:number;boreDepth:number;flatWall?:number};
export type Guide = {innerWidth:number;innerHeight:number;wall:number;height:number;offsetX:number;offsetY:number;fence?:boolean;distanceFromFace?:number;outline?:{kind:'rect'|'circle'|'polygon'|'posts';points?:[number,number][];posts?:Post[]}};
export const referencePoints=['top-left','top-right','center','bottom-left','bottom-right'] as const;
export type ReferencePoint=typeof referencePoints[number];
export type Shape = { referencePoint?:ReferencePoint; groupReferencePoint?:ReferencePoint; id: string; kind: 'rect' | 'circle' | 'internal'; x: number; y: number; w: number; h: number; group?: string; componentId?:string; corner?: 'sharp' | 'chamfer' | 'fillet'; radius?: number; taper?:number; guide?:Guide; groupGuide?:{rotation:number;guide:Guide}; name: string; rotation?:number; edgeTreatment?:{style:'none'|'chamfer'|'fillet';side:'internal'|'external';diameter?:number} };
export function internalFeature(p:Project,f:Face):Shape {
 const size=faceSize(p,f);
 return {id:uid(),kind:'internal',name:'Internal feature',x:(size.w-10)/2,y:(size.h-10)/2,w:10,h:10,
  guide:{innerWidth:10,innerHeight:10,offsetX:0,offsetY:0,wall:1,height:2,fence:false,distanceFromFace:faceThickness(p,f)+2,outline:{kind:'rect'}}};
}
export function edgeRelief(q:Shape,wall:number){return !q.edgeTreatment||q.edgeTreatment.style==='none'?0:q.kind==='circle'&&q.edgeTreatment.diameter!==undefined?(q.edgeTreatment.diameter-q.w)/2:wall;}
export type Component = { id: string; name: string; shapes: Shape[] };
export type Project = {
  version: 1; name: string;
  enclosure: { width: number; depth: number; height: number; angle: number; wall: number; plate: number; overhang: number; woodThickness: number; capHoleDiameter?: number; capHeadDiameter?: number; capRecessDepth?: number; capCountersunk?: boolean; capSameAsCase?: boolean; capEdge?: 'sharp' | 'chamfer' | 'fillet'; capRadius?: number; edge: 'sharp' | 'chamfer' | 'fillet'; radius: number; screws: 4 | 6; color: string; wood: 'walnut' | 'maple' | 'cherry' | 'oak' | 'plastic' };
  machining: { vBitDiameter?: number; vBitTip?: number; tool: number; feed: number; plunge: number; stepDown: number; safeZ: number; rpm: number; through: number; stockMargin: number; workholding: 'tape'; };
  layouts: Record<Face, Shape[]>; components: Component[];
};
/** Nominal USB-C receptacle clearance opening; adjust to the actual connector. */
export function defaultComponents():Component[]{return [
 {id:'builtin-usb-c-port',name:'USB-C port · 9.4 × 3.6 mm',shapes:[{id:'usb-c-opening',name:'USB-C port',kind:'rect',x:0,y:0,w:9.4,h:3.6,corner:'fillet',radius:1.8}]},
 // NorComp rear-mount DB-25 panel drawing; recess is an editable mounting assumption.
 {id:'builtin-db25-male',name:'DB-25 male · internal mount',shapes:[
  {id:'db25-opening',name:'DB-25 male opening',kind:'rect',x:3.785,y:0,w:42.52,h:10.67,corner:'fillet',radius:2.51,taper:10,guide:{innerWidth:54,innerHeight:14,wall:1,height:2,offsetX:0,offsetY:0,fence:false,distanceFromFace:1.6}},
  {id:'db25-mount-left',name:'DB-25 left mounting hole',kind:'circle',x:0,y:3.81,w:3.05,h:3.05},
  {id:'db25-mount-right',name:'DB-25 right mounting hole',kind:'circle',x:47.04,y:3.81,w:3.05,h:3.05}
 ],
 },
 // User drawing: 75 × 9 body, 60 travel, 71 mounting pitch, M2 threads.
 // Panel clearances and fence allowance are editable assumptions, not drawing dimensions.
 {id:'builtin-behringer-fader-60mm',name:'Behringer-style fader · 60 mm travel',shapes:[
  {id:'fader-slot',name:'Fader slot · 66 × 3 mm',kind:'rect',x:3,y:4.5,w:3,h:66,corner:'fillet',radius:1.5,guide:{innerWidth:9.4,innerHeight:75.4,wall:1,height:2,offsetX:0,offsetY:0}}
 ]},
 {id:'builtin-button-12mm',name:'12 mm button',shapes:[{id:'button-opening',name:'12 mm button',kind:'circle',x:0,y:0,w:7.2,h:7.2,guide:{innerWidth:12,innerHeight:12,wall:1,height:2,offsetX:0,offsetY:0,distanceFromFace:1.6}}]},
 {id:'builtin-joystick',name:'Joystick · 20 × 26.5 mm mounts',shapes:[{id:'joystick-opening',name:'Joystick',rotation:270,edgeTreatment:{style:'fillet',side:'internal'},kind:'circle',x:1.6,y:6.1,w:22.8,h:22.8,guide:{innerWidth:27,innerHeight:34,wall:1,height:2,offsetX:.8,offsetY:2.5,fence:false,distanceFromFace:16.5,outline:{kind:'posts',posts:[{x:-10,y:-13.25,diameter:5,bore:2.5,boreDepth:6,flatWall:-.5},{x:10,y:-13.25,diameter:5,bore:2.5,boreDepth:6,flatWall:.5},{x:-10,y:13.25,diameter:5,bore:2.5,boreDepth:6,flatWall:.5},{x:10,y:13.25,diameter:5,bore:2.5,boreDepth:6,flatWall:.5}]}}}]},
 {id:'builtin-oled-128x32',name:'OLED · 128×32 · 0.91 inch',shapes:[{id:'oled-opening',name:'OLED 128×32',kind:'rect',x:6,y:1.4,w:26,h:10,edgeTreatment:{style:'chamfer',side:'external'},guide:{innerWidth:38.8,innerHeight:12.9,wall:1,height:2,offsetX:.4,offsetY:.05,fence:true,outline:{kind:'rect'}}}]},
 {id:'builtin-potentiometer-20k',name:'20k potentiometer',shapes:[{id:'pot-opening',name:'20k potentiometer',kind:'circle',x:0,y:0,w:7.2,h:7.2,guide:{innerWidth:12,innerHeight:10,wall:1,height:2,offsetX:0,offsetY:0,fence:true,outline:{kind:'rect'}}}]}
];}
export function componentLibrary(p:Project):Component[]{const defaults=defaultComponents(),ids=new Set(defaults.map(c=>c.id));return [...defaults.map(c=>['builtin-oled-128x32','builtin-joystick','builtin-potentiometer-20k'].includes(c.id)?c:p.components.find(saved=>saved.id===c.id)??c),...p.components.filter(c=>!ids.has(c.id))].map(c=>c.id==='builtin-behringer-fader-60mm'?{...c,shapes:c.shapes.filter(q=>!['fader-mount-front','fader-mount-back'].includes(q.id))}:c.id==='builtin-joystick'?{...c,shapes:c.shapes.map(q=>q.id==='joystick-opening'&&!q.edgeTreatment?{...q,edgeTreatment:{style:'fillet' as const,side:'internal' as const}}:q)}:c.id==='builtin-button-12mm'?{...c,shapes:c.shapes.map(q=>q.id==='button-opening'&&q.guide&&q.guide.distanceFromFace===undefined&&q.guide.outline===undefined&&q.guide.fence===undefined?{...q,guide:{...q.guide,distanceFromFace:1.6}}:q)}:c);}
export const uid = () => crypto.randomUUID();
export function capHoles(p:Project){const e=p.enclosure,hole=e.capHoleDiameter??3.6,head=e.capHeadDiameter??6,countersunk=e.capCountersunk??false;return {hole,head,countersunk,depth:countersunk?(head-hole)/2:e.capRecessDepth??3};}
export function capEdgeProfile(p:Project){const e=p.enclosure;return e.capSameAsCase!==false?{edge:e.edge,radius:e.radius}:{edge:e.capEdge??e.edge,radius:e.capRadius??e.radius};}
export function newProject(): Project {
  return {version:1,name:'Untitled enclosure',enclosure:{width:180,depth:110,height:50,angle:10,wall:3,plate:3,overhang:1.5,woodThickness:6,edge:'chamfer',radius:2,screws:4,color:'#71808a',wood:'walnut'},machining:{tool:1.5875,feed:250,plunge:80,stepDown:0.5,safeZ:5,rpm:10000,through:0.2,stockMargin:8,workholding:'tape'},layouts:{control:[],back:[],front:[],bottom:[]},components:[]};
}
export const clone = <T>(x:T):T => structuredClone(x);
export function dimensions(p:Project) {
  const e=p.enclosure, a=e.angle*Math.PI/360, c=Math.cos(a), s=Math.sin(a), t=Math.tan(a);
  const width=e.width, depth=e.depth;
  return {width,depth,a,c,s,t,frontHeight:e.height-2*depth*t, rise:depth*t, surfaceDepth:depth/c};
}
export function faceSize(p:Project,f:Face) {const d=dimensions(p);if(f==='bottom'){const i=bottomInsets(p);return {w:d.width-.5,h:d.surfaceDepth-i.front-i.back-.5};}return {w:d.width,h:f==='control'?d.surfaceDepth:f==='front'?d.frontHeight:p.enclosure.height};}
/** Ø2.7 mm sideways bore in the retained Ø5.5 mm rail. */
export function screwRailRadius(_index:number) { return 2.75; }
/** Keep the lower support footprint for the perpendicular plate threads. */
export function bossSupportCenters(p:Project):[number,number][] {
 const d=dimensions(p),e=p.enclosure,inset=Math.max(5.5,e.wall+2.5,e.radius+2.5);
 const top=inset-Math.SQRT1_2; // 1 mm diagonal move toward each corner
 return [[inset,d.rise+inset],[d.depth-inset,inset],[d.depth-top,e.height-top],[top,e.height-d.rise-top]];
}
export function screwCenters(p:Project):[number,number][] {
 const d=dimensions(p),e=p.enclosure;
 const centers:[number,number][]=bossSupportCenters(p).map(([y,z],i)=>{
  if(i>=2)return [y,z];
  y+=i===0?-Math.SQRT1_2:Math.SQRT1_2;
  z-=Math.SQRT1_2;
  // Leave 0.75 mm between the end pilot and the plate seating plane.
  z=Math.max(z,d.rise+(e.plate+2-d.s*y)/d.c);
  return [y,z];
 });
 if(e.edge==='chamfer'&&e.radius>0){
  const vertices:[[number,number],[number,number],[number,number],[number,number]]=[[0,d.rise],[d.depth,0],[d.depth,e.height],[0,e.height-d.rise]];
  const corners=vertices.map((v,i)=>{
   const previous=vertices[(i+3)%4],next=vertices[(i+1)%4],lu=Math.hypot(previous[0]-v[0],previous[1]-v[1]),lw=Math.hypot(next[0]-v[0],next[1]-v[1]);
   const u=[(previous[0]-v[0])/lu,(previous[1]-v[1])/lu],w=[(next[0]-v[0])/lw,(next[1]-v[1])/lw],len=Math.hypot(u[0]+w[0],u[1]+w[1]);
   const normal=[(u[0]+w[0])/len,(u[1]+w[1])/len],half=Math.acos(u[0]*w[0]+u[1]*w[1])/2;
   const tangent=Math.min(e.radius/Math.tan(half),lu/2,lw/2);
   return {v,normal,offset:tangent*Math.cos(half),a:[v[0]+u[0]*tangent,v[1]+u[1]*tangent],b:[v[0]+w[0]*tangent,v[1]+w[1]*tangent]};
  });
  const clearance=(i:number)=>{const c=corners[i],p=centers[i];return (p[0]-c.v[0])*c.normal[0]+(p[1]-c.v[1])*c.normal[1]-c.offset;};
  const polygon=corners.flatMap(c=>[c.a,c.b]),rim=Math.max(2.005,3.755-e.overhang);
  const constraints=polygon.map((a,i)=>{const b=polygon[(i+1)%polygon.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=[-(b[1]-a[1])/len,(b[0]-a[0])/len];return {n,k:n[0]*a[0]+n[1]*a[1]+rim};});
  const place=(i:number,target:number):[number,number]|null=>{
   const c=corners[i],base=[c.v[0]+c.normal[0]*(c.offset+target),c.v[1]+c.normal[1]*(c.offset+target)],t=[-c.normal[1],c.normal[0]];
   const bounds=i<2?[...constraints,{n:[d.s,d.c],k:d.c*d.rise+e.plate+2.005}]:constraints;
   let lo=-Infinity,hi=Infinity;
   for(const {n,k} of bounds){const slope=n[0]*t[0]+n[1]*t[1],need=k-n[0]*base[0]-n[1]*base[1];if(Math.abs(slope)<1e-9){if(need>1e-7)return null;}else if(slope>0)lo=Math.max(lo,need/slope);else hi=Math.min(hi,need/slope);}
   if(lo>hi+1e-8)return null;
   const nearest=(centers[i][0]-base[0])*t[0]+(centers[i][1]-base[1])*t[1],along=Math.max(lo,Math.min(hi,nearest));
   return [base[0]+t[0]*along,base[1]+t[1]*along];
  };
  let target=Math.min(...centers.map((_,i)=>clearance(i)));
  if(!centers.every((_,i)=>place(i,target))){let lo=target,hi=Math.max(...centers.map((_,i)=>clearance(i)))+10;if(centers.every((_,i)=>place(i,hi))){for(let n=0;n<40;n++){const mid=(lo+hi)/2;if(centers.every((_,i)=>place(i,mid)))hi=mid;else lo=mid;}target=hi+1e-6;}}
  for(let i=0;i<4;i++){const point=place(i,target);if(point)centers[i]=point;}
 }
 return centers;
}
export function railCenters(p:Project):[number,number][] { return screwCenters(p); }
/** Bottom pocket stays inside both the wall and the exterior corner treatment. */
export function bottomInsets(p:Project) {
 const d=dimensions(p),e=p.enclosure,r=e.edge==='sharp'?0:e.radius;
 return {front:Math.max(e.wall/d.c,r/Math.tan(Math.PI/4+d.a/2)+1.5),
  back:Math.max(e.wall/d.c,r/Math.tan(Math.PI/4-d.a/2)+1.5)};
}
export function bottomCenters(p:Project):[number,number][] {
  const d=dimensions(p), inset=bottomInsets(p), rails=railCenters(p);
  const ys=[inset.front+3.75,d.surfaceDepth-inset.back-3.75].map((y,index)=>{
   // Keep the Ø2.5 bottom pilot/M3x6 shaft envelope separated from the Ø2.7
   // end-cap pilot by 0.2 mm, including compact zero-angle filleted profiles.
   const [ry,rz]=rails[index],t=d.c*ry-d.s*(rz-d.rise),n=d.s*ry+d.c*(rz-d.rise);
   const gap=n-Math.max(p.enclosure.plate,Math.min(6,n)),required=2.8;
   const offset=Math.sqrt(Math.max(0,required*required-gap*gap));
   return index===0?Math.max(y,t+offset):Math.min(y,t-offset);
  });
  const xs=p.enclosure.screws===6?[8,d.width/2,d.width-8]:[8,d.width-8];
  return xs.flatMap(x=>ys.map(y=>[x,y] as [number,number]));
}
/** End supports reach through the outer bottom boss, including its rounded edge. */
export function endSupportLength(p:Project,upper=false){return Math.min(dimensions(p).width/2,upper?8.25:10.25);}
const bottomBossRadius=2.25;
/** Shared 45-degree boss roof in print coordinates: v = sign*h + intercept. */
export function bottomBossRoof(p:Project,y:number) {
 const d=dimensions(p),radius=bottomBossRadius,sign=y<d.surfaceDepth/2?1:-1,index=sign===1?0:1;
 const [railY,railZ]=railCenters(p)[index],railRadius=screwRailRadius(index);
 const h=d.c*railY+d.s*railZ+sign*railRadius,v=d.s*railY-d.c*railZ-railRadius*(Math.SQRT2-1)-.02;
 // Retain only a 0.5 mm radial pilot surround and 0.2 mm tip at extreme slopes.
 const rimY=(y+sign*1.75)*d.c+(p.enclosure.plate+.2)*d.s,rimZ=d.rise-(y+sign*1.75)*d.s+(p.enclosure.plate+.2)*d.c;
 return {radius,sign,intercept:Math.min(v-sign*h,d.s*rimY-d.c*rimZ-sign*(d.c*rimY+d.s*rimZ))};
}
/** Rear boss projection at the inside of the back wall, in editor millimeters. */
export function backBossKeepouts(p:Project,front=false) {
 const d=dimensions(p),e=p.enclosure;
 return bottomCenters(p).filter(([,y])=>front?y<d.surfaceDepth/2:y>d.surfaceDepth/2).map(([x,y])=>{
  const {radius,sign,intercept}=bottomBossRoof(p,y);
  const top=((d.s-sign*d.c)*(front?e.wall:d.depth-e.wall)-intercept)/(d.c+sign*d.s);
  return {x:x-radius,y:0,w:radius*2,h:Math.max(0,Math.min(front?d.frontHeight:e.height,top-(front?d.rise:0)))};
 });
}
export function printRailGusset(p:Project,center:[number,number],radius=3.2):[number,number][] {
 const d=dimensions(p),front=center[0]<d.depth/2,sign=front?1:-1;
 // h is across the profile; v increases away from the bed with control face down.
 const h=d.c*center[0]+d.s*center[1],v=d.s*center[0]-d.c*center[1];
 const tangentH=h+sign*radius,tangentV=v-radius*(Math.SQRT2-1)-0.02;
 const wall=front?p.enclosure.wall-0.25:d.depth-p.enclosure.wall+0.25;
 const anchorV=(tangentV+sign*(wall/d.c-tangentH))/(1+sign*d.t);
 const at=(hh:number,vv:number):[number,number]=>[d.c*hh+d.s*vv,d.s*hh-d.c*vv];
 const points=[at(wall/d.c-d.t*anchorV,anchorV),at(tangentH,tangentV),at(tangentH,v),center,at(wall/d.c-d.t*v,v)];
 const area=points.reduce((sum,a,i)=>{const b=points[(i+1)%points.length];return sum+a[0]*b[1]-b[0]*a[1];},0);
 return area<0?points.reverse():points;
}

/** Half-millimeter clearance beyond the continuous shell and plate shelf. */
export function faceThickness(p:Project,f:Face){return f==='bottom'?p.enclosure.plate:p.enclosure.wall;}
// Exterior cuts clear the full countersink. Inside the plate the 45° cone
// narrows by 1 mm per mm of depth, but the boss still needs clearance.
export function bottomScrewZones(p:Project,depthFromOutside=0){
 const d=dimensions(p),i=bottomInsets(p),r=Math.max(bottomBossRadius,3.4-depthFromOutside)+.5;
 return bottomCenters(p).map(([x,y])=>({x:d.width-.25-x,y:y-i.front-.25,r}));
}
function bottomGuideHitsScrew(p:Project,q:Shape){
 const g=q.guide!,plate=p.enclosure.plate;
 if(bottomScrewZones(p,plate).some(c=>guideHitsCircle(q,c)))return true;
 // Only the recessed cavity reaches into the plate. The fence stays on top.
 return g.outline?.kind!=='posts'&&g.distanceFromFace!==undefined&&g.distanceFromFace<plate
  &&bottomScrewZones(p,g.distanceFromFace).some(c=>guideHitsCircle(q,c,false));
}
export function faceMargins(p:Project,f:Face){
 if(f==='bottom')return {bottom:2.5,top:2.5};
 const e=p.enclosure,d=dimensions(p),r=e.edge==='sharp'?0:e.radius;
 const front=r/Math.tan(Math.PI/4+d.a/2),back=r/Math.tan(Math.PI/4-d.a/2);
 if(f==='control')return {bottom:Math.max(e.wall/d.c,front)+.5,top:Math.max(e.wall/d.c,back)+.5};
 const isFront=f==='front',sign=isFront?1:-1;
 const t=isFront?bottomInsets(p).front+.25+2:d.surfaceDepth-bottomInsets(p).back-.25-2,n=isFront?Math.max(e.plate+.25,e.wall+.1):e.plate+.1;
 const y=t*d.c+n*d.s,z=d.rise-t*d.s+n*d.c,h=d.c*y+d.s*z,v=d.s*y-d.c*z-.02,wall=isFront?e.wall-.25:d.depth-e.wall+.25;
 const anchor=(v+sign*(wall/d.c-h))/(1+sign*d.t),shelfZ=(d.s*wall-anchor)/d.c,base=isFront?d.rise:0,corner=isFront?front:back;
 return {bottom:Math.max(shelfZ-base,z-base,(e.plate+.25)/d.c+(isFront?-1:1)*e.wall*d.t,corner)+.5,top:Math.max(e.wall/d.c+(isFront?-1:1)*e.wall*d.t,corner)+.5};
}
export function layoutMargin(p:Project){const m=faceMargins(p,'control');return Math.max(m.top,m.bottom);}
export function faceSupportKeepouts(p:Project,f:Face){
 if(f==='bottom'){
  const d=dimensions(p),i=bottomInsets(p),size=faceSize(p,f),length=endSupportLength(p)-.25,zones:{x:number;y:number;w:number;h:number}[]=[];
  for(const [index,center] of railCenters(p).slice(0,2).entries()){
   const r=screwRailRadius(index),points=printRailGusset(p,center,r);
   for(let k=0;k<64;k++){const a=k*Math.PI/32;points.push([center[0]+r*Math.cos(a),center[1]+r*Math.sin(a)]);}
   const ts=points.map(([y,z])=>d.c*y-d.s*(z-d.rise)-i.front-.25);
   const reach=index===0?Math.max(...ts)+.5:size.h-Math.min(...ts)+.5;
   for(const x of [0,size.w-length])zones.push({x,y:index===0?0:size.h-reach,w:length,h:reach});
  }
  return zones;
 }
 const e=p.enclosure,d=dimensions(p),rails=railCenters(p),zones:{x:number;y:number;w:number;h:number}[]=[];
 const add=(y:number,h:number,upper=false)=>{const length=endSupportLength(p,upper);for(const x of [0,d.width-length])zones.push({x,y,w:length,h});};
 const bounds=rails.map((center,i)=>{const r=screwRailRadius(i),points=printRailGusset(p,center,r);for(let j=0;j<64;j++){const a=j*Math.PI/32;points.push([center[0]+r*Math.cos(a),center[1]+r*Math.sin(a)]);}return points;});
 if(f==='control'){
 const along=(q:[number,number])=>d.c*q[0]+d.s*(q[1]-(e.height-d.rise));
 const front=Math.max(...bounds[3].map(along))+.5,back=d.surfaceDepth-Math.min(...bounds[2].map(along))+.5;
 add(0,front,true);add(d.surfaceDepth-back,back,true);
 }else{
 const front=f==='front',base=front?d.rise:0,height=front?d.frontHeight:e.height;
 const bottom=Math.max(...bounds[front?0:1].map(q=>q[1]))-base+.5,top=base+height-Math.min(...bounds[front?3:2].map(q=>q[1]))+.5;
 add(0,bottom);add(height-top,top,true);zones.push(...backBossKeepouts(p,front));
 }
 return zones;
}
export function guideBounds(q:Shape){const points=outlinePoints(q),pad=fenceEnabled(q)?q.guide!.wall:0,x=Math.min(...points.map(p=>p[0]))-pad,y=Math.min(...points.map(p=>p[1]))-pad;return {x,y,w:Math.max(...points.map(p=>p[0]))+pad-x,h:Math.max(...points.map(p=>p[1]))+pad-y};}
export function profileCornerLimit(p:Project){
 const d=dimensions(p),front=Math.tan(Math.PI/4+d.a/2),back=Math.tan(Math.PI/4-d.a/2);
 return Math.max(0,Math.min(d.frontHeight*front/2,p.enclosure.height*back/2,(d.surfaceDepth-17.9)/(1/front+1/back)));
}
export function minimumRearHeight(p:Project){
 const e=p.enclosure,d=dimensions(p),centers=railCenters(p);
 const rails=(centers[0][1]-d.rise)+(e.height-d.rise-centers[3][1])+screwRailRadius(0)+screwRailRadius(3)+1;
 const r=e.edge==='sharp'?0:e.radius;
 let minimum=Math.max(2*d.depth*d.t+rails,2*d.depth*d.t+2*r/Math.tan(Math.PI/4+d.a/2),2*r/Math.tan(Math.PI/4-d.a/2));
 for(const f of ['back','front'] as const)for(const q of p.layouts[f]){const b=shapeBounds(q),pad=edgeRelief(q,e.wall);minimum=Math.max(minimum,b.y+b.h+faceMargins(p,f).top+pad+(f==='front'?2*d.rise:0));}
 for(const face of ['control','back','front','bottom'] as const)for(const q of guideShapes(p.layouts[face]))if(q.guide){
  const b=guideBounds(q),reach=guideReach(q,faceThickness(p,face));
  if(face==='control'){const y=d.c*b.y+d.s*reach;minimum=Math.max(minimum,2*d.rise-y*d.t+(e.plate+.25)/d.c-d.s*b.y+d.c*reach);}
  else if(face==='bottom'){const t=bottomInsets(p).front+.25+b.y,y=d.c*t+d.s*reach,z=d.rise-d.s*t+d.c*reach;minimum=Math.max(minimum,z+d.rise-y*d.t+e.wall/d.c);}
  else {const base=face==='front'?d.rise:0,y=face==='front'?reach:d.depth-reach;minimum=Math.max(minimum,b.y+b.h+faceMargins(p,face).top+(face==='front'?2*d.rise:0),base+b.y+b.h+d.rise-y*d.t+e.wall/d.c);}
 }
 return minimum;
}
export function maximumTotalAngle(p:Project){
 const at=(angle:number)=>{const candidate={...p,enclosure:{...p.enclosure,angle}};return minimumRearHeight(candidate)<=p.enclosure.height+1e-8&& (candidate.enclosure.edge==='sharp'||candidate.enclosure.radius<=profileCornerLimit(candidate)+1e-8);};
 if(!at(0))return 0;if(at(30))return 30;
 let lo=0,hi=30;for(let i=0;i<40;i++){const mid=(lo+hi)/2;if(at(mid))lo=mid;else hi=mid;}return lo;
}
export function issues(p:Project):string[] {
 const e=p.enclosure,d=dimensions(p), out:string[]=[];
 const centers=railCenters(p),required=(centers[0][1]-d.rise)+(e.height-d.rise-centers[3][1])+screwRailRadius(0)+screwRailRadius(3)+1;
 if(d.frontHeight<required) out.push(`Front height must be at least ${required.toFixed(1)} mm for the screw rails. Increase rear height or reduce depth / total angle.`);
 if(d.width<MIN_ENCLOSURE_WIDTH||d.depth<35) out.push(`Case width must be at least ${MIN_ENCLOSURE_WIDTH} mm and depth at least 35 mm.`);
 if(e.wall<1||e.wall>6||e.plate<2||e.plate>5) out.push('Wall thickness must be 1–6 mm; bottom plate thickness must be 2–5 mm.');
 const holes=capHoles(p);
 if(![holes.hole,holes.head,holes.depth].every(Number.isFinite)||holes.hole<=0||holes.head<=holes.hole||holes.depth<=0||holes.depth>e.woodThickness-1)out.push("End-cap head diameter must exceed the hole diameter; recess depth must be positive and leave at least 1 mm of cap material.");
 const capProfile=capEdgeProfile(p);
 if((e.wood==='plastic'||capProfile.edge==='chamfer')&&capProfile.edge!=='sharp'&&capProfile.radius>e.woodThickness-1)out.push('Cap edge size must leave at least 1 mm of full-thickness rim.');
 if(e.edge!=='sharp'&&e.radius>profileCornerLimit(p)+1e-8)out.push(`Insufficient profile or bottom-plate space. Maximum corner size for these dimensions is ${profileCornerLimit(p).toFixed(2)} mm.`);
 for(const f of ['control','back','front','bottom'] as Face[]) {
  for(const [a,b] of overlappingOutlines(p.layouts[f]))out.push(`${f==='control'?'Top':f==='front'?'Front':f==='bottom'?'Bottom':'Back'}: insertion outlines for “${a.name}” and “${b.name}” overlap. Move the parts apart; fences may overlap.`);
  const margins=faceMargins(p,f),bossZones=faceSupportKeepouts(p,f);
  const size=faceSize(p,f);
  const frames=groupFrames(p.layouts[f]);
  for(const q of [...p.layouts[f],...frames]) {
    const shared=frames.includes(q);
    if(q.edgeTreatment?.diameter!==undefined&&(q.kind!=='circle'||!Number.isFinite(q.edgeTreatment.diameter)||q.edgeTreatment.diameter<=q.w||q.edgeTreatment.diameter>q.w+2*faceThickness(p,f)))out.push(`Face opening diameter for “${q.name}” must be greater than ${q.w} mm and at most ${q.w+2*faceThickness(p,f)} mm.`);
    const wall=faceThickness(p,f),bq=shapeBounds(q),edgePad=edgeRelief(q,wall),h=bq.h;
    if(!shared&&q.kind!=='internal'&&(bossZones.some(k=>cutoutHitsBox(q,k,edgePad))||(f==='bottom'&&bottomScrewZones(p).some(k=>cutoutHitsCircle(q,k,edgePad)))))out.push(`${f==='control'?'Top':f==='front'?'Front':f==='bottom'?'Bottom':'Back'}: “${q.name}” crosses a screw support exclusion zone.`);
    if(edgePad&&(bq.x-edgePad<0||bq.x+bq.w+edgePad>size.w||bq.y-edgePad<margins.bottom||bq.y+h+edgePad>size.h-margins.top))out.push(`Edge treatment for “${q.name}” crosses a face edge or hardware margin.`);
    if(q.taper!==undefined&&(!Number.isFinite(q.taper)||q.taper<0||q.taper>30||q.kind!=='rect'||q.w-2*(q.radius??0)-2*Math.max(0,q.h-2*(q.radius??0))*Math.tan(q.taper*Math.PI/180)<=0))out.push(`Cutout “${q.name}”: taper leaves no narrow edge. Increase width or reduce taper.`);
    if(q.kind==='rect'&&q.corner&&q.corner!=='sharp'&&(!Number.isFinite(q.radius)||q.radius!<0||q.radius!>Math.min(q.w,q.h)/2))out.push(`Rectangle “${q.name}”: corner size must be between 0 and half the smaller dimension.`);
    if(q.guide){const g=q.guide;
      if(g.outline?.kind==='posts'){const error=postsError(g,q);if(error){out.push(`Posts for “${q.name}”: ${error}`);continue;}}
      if(g.outline?.kind==='polygon'){const error=polygonError(g.outline.points??[]);if(error){out.push(`Outline for “${q.name}”: ${error}`);continue;}}
      if(g.distanceFromFace!==undefined&&(!Number.isFinite(g.distanceFromFace)||g.distanceFromFace<.2||g.distanceFromFace>100)){out.push(`Distance from face for “${q.name}” must be 0.2–100 mm.`);continue;}
      const b=guideBounds(q);
      if(bossZones.some(k=>guideHitsBox(q,k))||(f==='bottom'&&bottomGuideHitsScrew(p,q)))out.push(`Guide for “${q.name}” crosses a screw support exclusion zone.`);
      if(b.x< -1e-6||b.x+b.w>size.w+1e-6)out.push(`Guide for “${q.name}” extends beyond a side edge.`);
      if(b.y<margins.bottom-1e-6||b.y+b.h>size.h-margins.top+1e-6)out.push(`Guide for “${q.name}” crosses the top/bottom hardware margin.`);
      if(q.kind!=='internal'&&g.outline?.kind!=='posts'&&(shared?p.layouts[f].some(member=>member.kind!=='internal'&&member.group===q.group&&!outlineContainsCutout(member,q)):!outlineContainsCutout(q)))out.push(`Guide for “${q.name}”: the cutout must fit inside its guide opening / outline. Increase dimensions or reduce the offset.`);
      const reach=guideReach(q,wall);
      if(f==='control'){if(d.c*b.y+d.s*reach<e.wall||d.c*(b.y+b.h)+d.s*reach>d.depth-e.wall)out.push(`Guide for “${q.name}” reaches a front or back wall. Reduce guide height or move it.`);const y=d.c*b.y+d.s*reach,z=e.height-d.rise+d.s*b.y-d.c*reach;if(z<d.rise-y*d.t+(e.plate+.25)/d.c)out.push(`Guide for “${q.name}” reaches the bottom plate. Reduce guide height.`);}
      else if(f==='bottom'){const i=bottomInsets(p),t=i.front+.25+b.y,y=d.c*t+d.s*reach,z=d.rise-d.s*t+d.c*reach;if(y<e.wall||d.c*(i.front+.25+b.y+b.h)+d.s*reach>d.depth-e.wall)out.push(`Guide for “${q.name}” reaches a front or back wall.`);if(z>e.height-d.rise+y*d.t-e.wall/d.c)out.push(`Guide for “${q.name}” reaches the top. Reduce guide height.`);}
      else {if(reach>d.depth-e.wall)out.push(`Guide for “${q.name}” reaches the opposite wall. Reduce guide height.`);const y=f==='front'?reach:d.depth-reach,base=f==='front'?d.rise:0;if(base+b.y<d.rise-y*d.t+(e.plate+.25)/d.c||base+b.y+b.h>e.height-d.rise+y*d.t-e.wall/d.c)out.push(`Guide for “${q.name}” reaches the top or bottom. Reduce guide height or move it.`);}
    }
    if(shared||q.kind==='internal')continue;
    // Rails protect the top/bottom strips; the open extrusion ends have no side hardware margin.
    if(bq.x< -1e-6||bq.x+bq.w>size.w+1e-6)out.push(`${f==='control'?'Top':f==='front'?'Front':f==='bottom'?'Bottom':'Back'}: “${q.name}” extends beyond a side edge.`);
    if(bq.y<margins.bottom-1e-6||bq.y+h>size.h-margins.top+1e-6)out.push(`${f==='control'?'Top':f==='front'?'Front':f==='bottom'?'Bottom':'Back'}: “${q.name}” crosses the top/bottom hardware margin.`);
  }
 }
 return [...new Set(out)];
}
export function parseProject(text:string):Project {
 if(new TextEncoder().encode(text).length>PROJECT_BYTES)throw Error('Project file exceeds 2 MB.');
 const raw=JSON.parse(text);
 if(raw?.version!==1)throw Error('Unsupported project version. Expected version 1.');
 const base=newProject();
 if(typeof raw.name!=='string'||raw.name.length>100)throw Error('Invalid project name.');
 const num=(o:Record<string,unknown>, k:string,lo:number,hi:number)=>{if(typeof o?.[k]!=='number'||!Number.isFinite(o[k])||(o[k] as number)<lo||(o[k] as number)>hi)throw Error(`Invalid ${k}.`);return o[k] as number;};
 const e=raw.enclosure,m=raw.machining;
 for(const k of ['width','depth','height'] as const)base.enclosure[k]=num(e,k,10,1000);
 for(const [k,lo,hi] of [['angle',0,30],['wall',1,6],['plate',2,5],['overhang',0,10],['woodThickness',4,25],['radius',0,1000]] as const)base.enclosure[k]=num(e,k,lo,hi);
 if(!['sharp','chamfer','fillet'].includes(e.edge)||![4,6].includes(e.screws)||!['walnut','maple','cherry','oak','plastic'].includes(e.wood)||!/^#[0-9a-f]{6}$/i.test(e.color))throw Error('Invalid enclosure options.');
 Object.assign(base.enclosure,{edge:e.edge,screws:e.screws,wood:e.wood,color:e.color});
 for(const [key,lo,hi] of [['capHoleDiameter',.1,20],['capHeadDiameter',.1,30],['capRecessDepth',.1,24]] as const)if(e[key]!==undefined)base.enclosure[key]=num(e,key,lo,hi);
 if(e.capCountersunk!==undefined){if(typeof e.capCountersunk!=='boolean')throw Error('Invalid cap screw type.');base.enclosure.capCountersunk=e.capCountersunk;}
 if(e.capSameAsCase!==undefined){if(typeof e.capSameAsCase!=='boolean')throw Error('Invalid cap profile link.');base.enclosure.capSameAsCase=e.capSameAsCase;}
 if(e.capEdge!==undefined){if(!['sharp','chamfer','fillet'].includes(e.capEdge))throw Error('Invalid cap edge profile.');base.enclosure.capEdge=e.capEdge;}
 if(e.capRadius!==undefined)base.enclosure.capRadius=num(e,'capRadius',0,1000);
 for(const [k,lo,hi] of [['tool',1,4],['feed',10,1000],['plunge',10,300],['stepDown',0.1,1],['safeZ',2,20],['rpm',1000,10000],['through',0,0.5],['stockMargin',5,30]] as const)base.machining[k]=num(m,k,lo,hi);
 if(![1.5875,3.175].includes(m.tool)||m.workholding!=='tape')throw Error('Unsupported cutter or workholding.');
 const readGuide=(q:any):Guide=>{if(!q.guide)throw Error('Missing guide.');if(q.guide?.fence!==undefined&&typeof q.guide.fence!=='boolean')throw Error('Invalid fence.');if(q.guide?.outline){const o=q.guide.outline;if(!['rect','circle','polygon','posts'].includes(o.kind))throw Error('Invalid outline.');if(o.kind==='posts'){const error=postsError(q.guide,q);if(error)throw Error(error);}if(o.kind==='polygon'&&(!Array.isArray(o.points)||o.points.some((p:unknown)=>!Array.isArray(p))||polygonError(o.points)))throw Error('Invalid outline polygon.');}return {innerWidth:num(q.guide,'innerWidth',.5,500),innerHeight:num(q.guide,'innerHeight',.5,500),wall:num(q.guide,'wall',.4,10),height:num(q.guide,'height',.2,100),offsetX:num(q.guide,'offsetX',-500,500),offsetY:num(q.guide,'offsetY',-500,500),...(q.guide.fence!==undefined?{fence:q.guide.fence}:{}),...(q.guide.distanceFromFace!==undefined?{distanceFromFace:num(q.guide,'distanceFromFace',.2,100)}:{}),...(q.guide.outline?{outline:structuredClone(q.guide.outline)}:{})};};
 const shapes=(arr:unknown):Shape[]=>{
 if(!Array.isArray(arr))throw Error('A layout must be an array of cutouts.');
 const ids=new Set<string>();
 const parsed:Shape[]=arr.map(q=>{if(!q||!['rect','circle','internal'].includes(q.kind)||typeof q.id!=='string'||ids.has(q.id)||typeof q.name!=='string'||q.name.length>100||(q.group!==undefined&&typeof q.group!=='string'))throw Error('Invalid cutout.');if(q.componentId!==undefined&&(typeof q.componentId!=='string'||q.componentId.length>100))throw Error('Invalid component reference.');if(q.edgeTreatment&&(!['none','chamfer','fillet'].includes(q.edgeTreatment.style)||!['internal','external'].includes(q.edgeTreatment.side)))throw Error('Invalid cutout edge treatment.');if(q.corner!==undefined&&!['sharp','chamfer','fillet'].includes(q.corner))throw Error('Invalid cutout corner.');if(q.radius!==undefined)num(q,'radius',0,250);if(q.taper!==undefined){num(q,'taper',0,30);if(q.kind!=='rect')throw Error('Only rectangular cutouts support taper.');}for(const point of [q.referencePoint,q.groupReferencePoint])if(point!==undefined&&!referencePoints.includes(point))throw Error('Invalid registration point.');
 ids.add(q.id);return {id:q.id,kind:q.kind,...(q.referencePoint?{referencePoint:q.referencePoint}:{}),...(q.groupReferencePoint?{groupReferencePoint:q.groupReferencePoint}:{}),x:num(q,'x',-1000,1000),y:num(q,'y',-1000,1000),w:num(q,'w',0.5,500),h:num(q,'h',0.5,500),name:q.name,...(q.edgeTreatment?{edgeTreatment:{style:q.edgeTreatment.style,side:q.edgeTreatment.side,...(q.edgeTreatment.diameter!==undefined?{diameter:num(q.edgeTreatment,'diameter',.5,512)}:{})}}:{}),...(q.rotation!==undefined?{rotation:num(q,'rotation',-1e9,1e9)}:{}),...(q.corner!==undefined?{corner:q.corner}:{}),...(q.radius!==undefined?{radius:q.radius}:{}),...(q.taper!==undefined?{taper:q.taper}:{}),...(q.guide?{guide:readGuide(q)}:{}),...(q.groupGuide?{groupGuide:{rotation:num(q.groupGuide,'rotation',-1e9,1e9),guide:readGuide({guide:q.groupGuide.guide})}}:{}),...(q.componentId?{componentId:q.componentId}:{}),...(q.group?{group:q.group}:{})};});
 for(const q of parsed)if(q.kind==='internal'){
  const g=q.guide;
  if(!g||g.distanceFromFace===undefined||g.offsetX||g.offsetY||q.edgeTreatment||q.corner||q.radius!==undefined)
   throw Error('An internal feature requires distance from face, zero guide offsets and no opening treatment.');
  if(g.outline?.kind==='circle'?(q.w!==g.innerWidth||q.h!==q.w):(!g.outline||g.outline.kind==='rect')&&(q.w!==g.innerWidth||q.h!==g.innerHeight))
   throw Error('Internal feature dimensions must match its outline.');
 }
 for(const unit of selectionUnits(parsed)){
  const owners=unit.filter(q=>q.groupReferencePoint);
  if(owners.length>1||owners.length&&unit.length<2)throw Error('A group registration needs one owner in a group of at least two objects.');
 }
 for(const unit of selectionUnits(parsed))if(unit.some(q=>q.groupGuide)&&(unit.length<2||unit.filter(q=>q.groupGuide).length!==1))throw Error('A shared outline needs one group of at least two cutouts.');
 return parsed;};
 if(m.vBitDiameter!==undefined)base.machining.vBitDiameter=num(m,'vBitDiameter',1,50);
 if(m.vBitTip!==undefined)base.machining.vBitTip=num(m,'vBitTip',0,10);
 base.layouts={control:shapes(raw.layouts?.control),back:shapes(raw.layouts?.back),front:shapes(raw.layouts?.front??[]),bottom:shapes(raw.layouts?.bottom??[])};
 if(!Array.isArray(raw.components)||raw.components.length>100)throw Error('Invalid component library.');
 base.components=raw.components.map((c:Component)=>{if(typeof c.name!=='string'||c.name.length>100||typeof c.id!=='string')throw Error('Invalid component.');return {id:c.id,name:c.name,shapes:shapes(c.shapes)};});base.name=raw.name;return base;
}
