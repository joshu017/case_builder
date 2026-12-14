import type {Shape,Guide} from './model';
import {guideShapes,rectangleOutline,rotatePoint} from './layout';
export type Point=[number,number];
export function outlinePoints(q:Shape):Point[]{
 const g=q.guide!,cx=q.x+q.w/2+g.offsetX,cy=q.y+(q.kind==='circle'?q.w:q.h)/2+g.offsetY;
 const points:Point[]=g.outline?.kind==='posts'?g.outline.posts!.flatMap(p=>[[-p.diameter/2,-p.diameter/2],[p.diameter/2,-p.diameter/2],[p.diameter/2,p.diameter/2],[-p.diameter/2,p.diameter/2]].map(([x,y])=>[p.x+x,p.y+y] as Point)):g.outline?.kind==='polygon'?g.outline.points!:
  g.outline?.kind==='circle'?Array.from({length:96},(_,i)=>{const a=i*Math.PI/48;return [g.innerWidth/2*Math.cos(a),g.innerWidth/2*Math.sin(a)] as Point;}):
  [[-g.innerWidth/2,-g.innerHeight/2],[g.innerWidth/2,-g.innerHeight/2],[g.innerWidth/2,g.innerHeight/2],[-g.innerWidth/2,g.innerHeight/2]];
 const result:Point[]=points.map(([x,y])=>rotatePoint(q,[x+cx,y+cy]));
 if(result.reduce((a,p,i)=>{const n=result[(i+1)%result.length];return a+p[0]*n[1]-n[0]*p[1];},0)<0)result.reverse();
 return result;
}
export function fenceEnabled(q:Shape){return !!q.guide&&q.guide.outline?.kind!=='posts'&&q.guide.fence!==false;}
export function guideReach(q:Shape,wall:number){const g=q.guide!;return Math.max(wall,g.distanceFromFace??wall)+(fenceEnabled(q)?(g.distanceFromFace===undefined?g.height:2):0);}
const cross=(a:Point,b:Point,c:Point)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function onSegment(p:Point,a:Point,b:Point){return Math.abs(cross(a,b,p))<1e-7&&p[0]>=Math.min(a[0],b[0])-1e-7&&p[0]<=Math.max(a[0],b[0])+1e-7&&p[1]>=Math.min(a[1],b[1])-1e-7&&p[1]<=Math.max(a[1],b[1])+1e-7;}
function crosses(a:Point,b:Point,c:Point,d:Point){return cross(a,b,c)*cross(a,b,d)<-1e-12&&cross(c,d,a)*cross(c,d,b)<-1e-12;}
export function polygonError(points:Point[]):string|undefined{
 if(points.length<3||points.length>128||points.some(p=>p.length!==2||p.some(n=>!Number.isFinite(n)||Math.abs(n)>500)))return 'Use 3–128 finite X/Y points within ±500 mm.';
 let area=0;
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length];if(Math.hypot(a[0]-b[0],a[1]-b[1])<.001)return 'Outline edges must be at least 0.001 mm long.';
  area+=a[0]*b[1]-b[0]*a[1];
  for(let j=i+1;j<points.length;j++){if(j===i+1||(i===0&&j===points.length-1))continue;const c=points[j],d=points[(j+1)%points.length];if(crosses(a,b,c,d)||onSegment(a,c,d)||onSegment(b,c,d)||onSegment(c,a,b)||onSegment(d,a,b))return 'Outline must not cross or touch itself.';}
 }
 if(Math.abs(area)<.001)return 'Outline must enclose an area.';
}
function contains(p:Point,poly:Point[]){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){
 const a=poly[j],b=poly[i];if(onSegment(p,a,b))return true;
 if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
}return inside;}
export function outlineContainsCutout(q:Shape,frame=q){
 const poly=outlinePoints(frame),cut:Point[]=q.kind==='circle'?Array.from({length:96},(_,i)=>{const a=i*Math.PI/48;return [q.x+q.w/2*(1+Math.cos(a)),q.y+q.w/2*(1+Math.sin(a))] as Point;}):rectangleOutline(q);
 return cut.every(p=>contains(p,poly))&&cut.every((a,i)=>poly.every((c,j)=>!crosses(a,cut[(i+1)%cut.length],c,poly[(j+1)%poly.length])));
}

export function postsError(g:Guide,q?:Shape):string|undefined {
 const posts=g.outline?.posts,d=g.distanceFromFace;
 if(!Array.isArray(posts)||!posts.length||posts.length>32)return 'Use 1–32 posts.';
 if(d===undefined||!Number.isFinite(d)||d<.2||d>100)return 'Posts require a distance from face.';
 for(const [i,p] of posts.entries()){
  const label=`Post ${i+1}`;
  if(!p||![p.x,p.y,p.diameter,p.bore,p.boreDepth].every(Number.isFinite))return `${label}: enter finite numbers for X, Y, diameter, pilot diameter and pilot depth.`;
  if(Math.abs(p.x)>500||Math.abs(p.y)>500)return `${label}: X and Y must be between -500 and 500 mm.`;
  if(p.diameter<2||p.diameter>50)return `${label}: outside diameter must be 2–50 mm.`;
  if(p.bore<.5||p.bore>p.diameter-1)return `${label}: pilot diameter must be at least 0.5 mm and at most ${+(p.diameter-1).toFixed(3)} mm to leave 0.5 mm of wall.`;
  if(p.flatWall!==undefined&&(!Number.isFinite(p.flatWall)||p.flatWall<-.5||p.flatWall>(p.diameter-p.bore)/2))return `${label}: flat wall must be -0.5 to ${(p.diameter-p.bore)/2} mm; negative values open the pilot side.`;
  // A bore entirely inside a circular through-opening already has no closed floor.
  const through=q?.kind==='circle'&&Number.isFinite(q.w)&&Math.hypot(g.offsetX+p.x,g.offsetY+p.y)+p.bore/2<=q.w/2+1e-7;
  const max=through?d:d-.8;
  if(p.boreDepth<.2||p.boreDepth>max+1e-7)return `${label}: pilot depth must be 0.2–${+max.toFixed(3)} mm at distance from face ${d} mm.${through?' The aligned opening passes through the post.':' Leave 0.8 mm of closed pilot floor, or increase Distance from face.'}`;
 }

 for(let i=0;i<posts.length;i++)for(let j=i+1;j<posts.length;j++)if(Math.hypot(posts[i].x-posts[j].x,posts[i].y-posts[j].y)<(posts[i].diameter+posts[j].diameter)/2)return 'Posts must not overlap.';
}
export function postCenters(q:Shape){const g=q.guide!;return g.outline!.posts!.map(p=>{const [x,y]=rotatePoint(q,[q.x+q.w/2+g.offsetX+p.x,q.y+(q.kind==='circle'?q.w:q.h)/2+g.offsetY+p.y]);return {...p,x,y};});}

/** Insertion footprints exclude fence thickness; posts remain separate footprints. */
export function insertionFootprints(q:Shape):Point[][]{
 if(!q.guide)return [];
 return q.guide.outline?.kind==='posts'?postCenters(q).map(p=>postOutline(q,p)):[outlinePoints(q)];
}
export function footprintsOverlap(a:Point[],b:Point[]):boolean{
 const inside=(p:Point,poly:Point[])=>{
  if(poly.some((v,i)=>onSegment(p,v,poly[(i+1)%poly.length])))return false;
  let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const u=poly[i],v=poly[j];if((u[1]>p[1])!==(v[1]>p[1])&&p[0]<(v[0]-u[0])*(p[1]-u[1])/(v[1]-u[1])+u[0])hit=!hit;}return hit;
 };
 if(a.some((v,i)=>b.some((w,j)=>crosses(v,a[(i+1)%a.length],w,b[(j+1)%b.length]))))return true;
 if(a.some(p=>inside(p,b))||b.some(p=>inside(p,a)))return true;
 // Coincident edges / identical polygons: sample just inside either side of an edge.
 for(const poly of [a,b])for(let i=0;i<poly.length;i++){const u=poly[i],v=poly[(i+1)%poly.length],len=Math.hypot(v[0]-u[0],v[1]-u[1]);if(!len)continue;for(const sign of [-1,1]){const p:Point=[(u[0]+v[0])/2-sign*(v[1]-u[1])/len*1e-5,(u[1]+v[1])/2+sign*(v[0]-u[0])/len*1e-5];if(inside(p,a)&&inside(p,b))return true;}}
 return false;
}
export function overlappingOutlines(shapes:Shape[]):[Shape,Shape][]{
 const entries=guideShapes(shapes).map(q=>({q,parts:insertionFootprints(q)})),pairs:[Shape,Shape][]=[];
 for(let i=0;i<entries.length;i++)for(let j=i+1;j<entries.length;j++){const a=entries[i],b=entries[j];if(a.q.group&&a.q.group===b.q.group&&(!shapes.includes(a.q)||!shapes.includes(b.q)))continue;if(a.parts.some(pa=>b.parts.some(pb=>footprintsOverlap(pa,pb))))pairs.push([a.q,b.q]);}
 return pairs;
}

/** Clip the post side facing the cutout center; flatWall is signed material beyond the pilot; negative values open its side. */
export function postOutline(q:Shape,p:ReturnType<typeof postCenters>[number]):Point[]{
 let points:Point[]=Array.from({length:64},(_,i)=>[p.x+p.diameter/2*Math.cos(i*Math.PI/32),p.y+p.diameter/2*Math.sin(i*Math.PI/32)]);
 if(p.flatWall===undefined)return points;
 const cx=q.x+q.w/2,cy=q.y+(q.kind==='circle'?q.w:q.h)/2,dx=cx-p.x,dy=cy-p.y,length=Math.hypot(dx,dy);
 if(length<1e-8)return points;
 const nx=dx/length,ny=dy/length,limit=p.bore/2+p.flatWall,result:Point[]=[];
 const distance=(v:Point)=>(v[0]-p.x)*nx+(v[1]-p.y)*ny-limit;
 for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length],da=distance(a),db=distance(b);if(da<=0)result.push(a);if((da<=0)!==(db<=0)){const t=da/(da-db);result.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);}}
 return result;
}

export type ExclusionBox={x:number;y:number;w:number;h:number};
/** Test occupied contours, not their bounding boxes. Tangent contact is allowed. */
export function polygonHitsBox(points:Point[],box:ExclusionBox,pad=0):boolean{
 if(box.w<=0||box.h<=0)return false;
 const rect:Point[]=[[box.x,box.y],[box.x+box.w,box.y],[box.x+box.w,box.y+box.h],[box.x,box.y+box.h]];
 if(footprintsOverlap(points,rect))return true;
 if(pad<=0)return false;
 const distance=(p:Point,a:Point,b:Point)=>{const dx=b[0]-a[0],dy=b[1]-a[1],len=dx*dx+dy*dy,t=len?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/len)):0;return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);};
 return points.some((a,i)=>{const b=points[(i+1)%points.length];return rect.some((c,j)=>{const d=rect[(j+1)%rect.length];return Math.min(distance(a,c,d),distance(b,c,d),distance(c,a,b),distance(d,a,b))<pad-1e-7;});});
}
export function cutoutHitsBox(q:Shape,box:ExclusionBox,pad=0):boolean{
 if(box.w<=0||box.h<=0)return false;
 if(q.kind==='circle'){
  const cx=q.x+q.w/2,cy=q.y+q.w/2,x=Math.max(box.x,Math.min(cx,box.x+box.w)),y=Math.max(box.y,Math.min(cy,box.y+box.h));
  return Math.hypot(cx-x,cy-y)<q.w/2+pad-1e-7;
 }
 return polygonHitsBox(rectangleOutline(q),box,pad);
}
export function guideHitsBox(q:Shape,box:ExclusionBox):boolean{
 return insertionFootprints(q).some(points=>polygonHitsBox(points,box,fenceEnabled(q)?q.guide!.wall:0));
}

export type ExclusionCircle={x:number;y:number;r:number};
function polygonHitsCircle(points:Point[],circle:ExclusionCircle,pad=0){
 const {x,y}=circle,r=circle.r+pad;let inside=false;
 for(let i=0,j=points.length-1;i<points.length;j=i++){
  const a=points[j],b=points[i],dx=b[0]-a[0],dy=b[1]-a[1],len=dx*dx+dy*dy,t=len?Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/len)):0;
  if(Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)<r-1e-7)return true;
  if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;
 }
 return inside;
}
export function cutoutHitsCircle(q:Shape,c:ExclusionCircle,pad=0){return q.kind==='circle'?Math.hypot(q.x+q.w/2-c.x,q.y+q.w/2-c.y)<q.w/2+c.r+pad-1e-7:polygonHitsCircle(rectangleOutline(q),c,pad);}
export function guideHitsCircle(q:Shape,c:ExclusionCircle,includeFence=true){return insertionFootprints(q).some(points=>polygonHitsCircle(points,c,includeFence&&fenceEnabled(q)?q.guide!.wall:0));}
