import {MIN_ENCLOSURE_WIDTH,bottomInsets,newProject,type Shape,type Face} from './model';
import {insertionFootprints} from './component-outline';
export const shapeHeight=(q:Shape)=>q.kind==='circle'?q.w:q.h;
export function rotatePoint(q:Shape,p:[number,number]):[number,number]{const a=(q.rotation??0)*Math.PI/180,cx=q.x+q.w/2,cy=q.y+shapeHeight(q)/2,x=p[0]-cx,y=p[1]-cy;return [cx+x*Math.cos(a)-y*Math.sin(a),cy+x*Math.sin(a)+y*Math.cos(a)];}
export function shapeBounds(q:Shape){const pts=q.kind==='internal'?insertionFootprints(q).flat():q.kind==='circle'?[[q.x,q.y],[q.x+q.w,q.y+q.w]]:rectangleOutline(q),x=Math.min(...pts.map(p=>p[0])),y=Math.min(...pts.map(p=>p[1]));return {x,y,w:Math.max(...pts.map(p=>p[0]))-x,h:Math.max(...pts.map(p=>p[1]))-y};}
export function bounds(items:Shape[]){const boxes=items.map(shapeBounds),x=Math.min(...boxes.map(q=>q.x)),y=Math.min(...boxes.map(q=>q.y));return {x,y,w:Math.max(...boxes.map(q=>q.x+q.w))-x,h:Math.max(...boxes.map(q=>q.y+q.h))-y};}
/** Positioning uses standalone profiles and nominal cutouts, excluding attached outlines,
 * fences, posts or the enlarged mouth of an edge treatment. */
export function cutoutCenter(items:Shape[]){
 if(items.length===1&&items[0].kind!=='internal'){const q=items[0];return {x:q.x+q.w/2,y:q.y+shapeHeight(q)/2};}
 const b=bounds(items);return {x:b.x+b.w/2,y:b.y+b.h/2};
}
/** Rotate the selection as one rigid assembly; positive angles turn counterclockwise. */
export function rotateSelection(items:Shape[],degrees:number){
 if(!items.length)return;if(!Number.isFinite(degrees))throw Error('Rotation must be a finite number.');
 const b=bounds(items),cx=b.x+b.w/2,cy=b.y+b.h/2,a=degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
 const updates=items.map(q=>{const x=q.x+q.w/2-cx,y=q.y+shapeHeight(q)/2-cy;return {x:cx+x*c-y*s-q.w/2,y:cy+x*s+y*c-shapeHeight(q)/2,rotation:(((q.rotation??0)+degrees)%360+360)%360};});
 if(updates.some(q=>q.x< -1000||q.y< -1000||q.x>1000||q.y>1000))throw Error('Rotation would move an anchor outside the coordinate range. Move the selection inward first.');
 if(items.length>1)for(const q of items)if(q.groupGuide)q.groupGuide.rotation=(q.groupGuide.rotation+degrees)%360;
 items.forEach((q,i)=>Object.assign(q,updates[i],{x:Math.abs(updates[i].x-q.x)<1e-10?q.x:Number(updates[i].x.toFixed(12)),y:Math.abs(updates[i].y-q.y)<1e-10?q.y:Number(updates[i].y.toFixed(12))}));
}
/** Input order is selection order; a group is one layout unit. */
export function selectionUnits(items:Shape[]):Shape[][] {const units:Shape[][]=[],groups=new Map<string,Shape[]>();for(const q of items){if(q.group&&groups.has(q.group))groups.get(q.group)!.push(q);else{const unit=[q];units.push(unit);if(q.group)groups.set(q.group,unit);}}return units;}
function arrangeUnchecked(items:Shape[],action:string,size:{w:number;h:number}) {
 if(!items.length)return;
 const axis=action.endsWith('horizontal')?'x':'y',extent=axis==='x'?'w':'h';
 const move=(unit:Shape[],delta:number)=>unit.forEach(q=>q[axis]+=delta);
 if(action.startsWith('center')){move(items,size[extent]/2-cutoutCenter(items)[axis]);return;}
 const units=selectionUnits(items);if(units.length<2)return;
 // Align horizontally means same Y; vertical alignment means same X.
 if(action.startsWith('align')){
  const edge=action.slice(6),a=['left','right','vertical'].includes(edge)?'x':'y';
  const anchor=(unit:Shape[])=>{const b=bounds(unit);return edge==='left'?b.x:edge==='right'?b.x+b.w:edge==='bottom'?b.y:edge==='top'?b.y+b.h:cutoutCenter(unit)[a];};
  const target=anchor(units[0]);for(const unit of units.slice(1)){const delta=target-anchor(unit);unit.forEach(q=>q[a]+=delta);}return;
 }
 if(units.length<3)return;
 const center=(u:Shape[])=>cutoutCenter(u)[axis];
 units.sort((a,b)=>center(a)-center(b));const lo=center(units[0]),hi=center(units.at(-1)!);
 units.slice(1,-1).forEach((u,i)=>move(u,lo+(hi-lo)*(i+1)/(units.length-1)-center(u)));
}
export function arrange(items:Shape[],action:string,size:{w:number;h:number}){
 const before=items.map(q=>[q.x,q.y]);arrangeUnchecked(items,action,size);
 if(items.some(q=>shapeBounds(q).x< -1e-6||shapeBounds(q).y< -1e-6||q.x>1000||q.y>1000)){items.forEach((q,i)=>{q.x=before[i][0];q.y=before[i][1];});throw Error('This arrangement would move cutouts outside the coordinate range. Move the anchor or increase the face size first.');}
}
export function marqueeSelection(items:Shape[],box:{x:number;y:number;w:number;h:number}):string[]{
 const hits=items.filter(item=>{const q=shapeBounds(item);return q.x<box.x+box.w&&q.x+q.w>box.x&&q.y<box.y+box.h&&q.y+q.h>box.y;}),groups=new Set(hits.map(q=>q.group).filter(Boolean));
 return items.filter(q=>hits.includes(q)||(q.group&&groups.has(q.group))).map(q=>q.id);
}
/** Shared tessellation for CAD, editor and vector exports. Radius is never silently clamped. */
export function rectangleOutline(q:Shape):[number,number][] {return unrotatedRectangle(q).map(p=>rotatePoint(q,p));}
function unrotatedRectangle(q:Shape):[number,number][] {
 const {x,y,w,h}=q,r=q.corner&&q.corner!=='sharp'?(q.radius??0):0;
 if(q.taper){
  const a=q.taper*Math.PI/180,inset=(h-2*r)*Math.tan(a);
  if(!r)return [[x+inset,y],[x+w-inset,y],[x+w,y+h],[x,y+h]];
  const points:[number,number][]=[];
  for(const [cx,cy,start,end] of [[x+w-r-inset,y+r,-90,-q.taper],[x+w-r,y+h-r,-q.taper,90],[x+r,y+h-r,90,180+q.taper],[x+r+inset,y+r,180+q.taper,270]]){
   const steps=q.corner==='chamfer'?1:20;
   for(let i=0;i<=steps;i++){const angle=(start+(end-start)*i/steps)*Math.PI/180;points.push([cx+r*Math.cos(angle),cy+r*Math.sin(angle)]);}
  }
  return points;
 }
 if(!r)return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
 if(q.corner==='chamfer')return [[x+r,y],[x+w-r,y],[x+w,y+r],[x+w,y+h-r],[x+w-r,y+h],[x+r,y+h],[x,y+h-r],[x,y+r]];
 const points:[number,number][]=[];
 for(const [cx,cy,start] of [[x+w-r,y+r,-90],[x+w-r,y+h-r,0],[x+r,y+h-r,90],[x+r,y+r,180]])for(let i=0;i<=16;i++){const a=(start+i*90/16)*Math.PI/180;points.push([cx+r*Math.cos(a),cy+r*Math.sin(a)]);}
 return points;
}

export type PatternOptions={kind:'rectangular';columns:number;rows:number;dx:number;dy:number}|{kind:'circular';count:number;centerX:number;centerY:number;angle:number};
/** Return independent copies only; original selection is the first occurrence. */
export function patternCopies(source:Shape[],options:PatternOptions,faceSize?:{w:number;h:number}):Shape[]{
 if(!source.length)throw Error('Select at least one cutout.');
 const offsets:[number,number][]=[];
 const b=bounds(source),size=faceSize??{w:1000,h:1000};
 const check=(dx:number,dy:number)=>{if(b.x+dx< -1e-7||b.y+dy< -1e-7||b.x+b.w+dx>size.w+1e-7||b.y+b.h+dy>size.h+1e-7)throw Error('Pattern extends beyond this face. Reduce the count or spacing, or move the selection.');};
 if(faceSize)check(0,0);
 const add=(dx:number,dy:number)=>{if(faceSize)check(dx,dy);offsets.push([dx,dy]);};
 if(options.kind==='rectangular'){
  const {columns,rows,dx,dy}=options;
  if(!Number.isSafeInteger(columns)||!Number.isSafeInteger(rows)||!Number.isSafeInteger(columns*rows)||columns<1||rows<1||!Number.isFinite(dx)||!Number.isFinite(dy)||dx===0||dy===0)throw Error('Use positive whole-number rows and columns with nonzero spacing.');
  if(faceSize)check((columns-1)*dx,(rows-1)*dy);
  for(let y=0;y<rows;y++)for(let x=0;x<columns;x++)if(x||y)add(x*dx,y*dy);
 }else{
  const {count,centerX,centerY,angle}=options;
  if(!Number.isSafeInteger(count)||count<2||![centerX,centerY,angle].every(Number.isFinite)||angle===0||Math.abs(angle)>360)throw Error('Use at least two whole-number instances and an angle between −360° and 360° (excluding zero).');
  const b=bounds(source),vx=b.x+b.w/2-centerX,vy=b.y+b.h/2-centerY;
  if(Math.hypot(vx,vy)<1e-6)throw Error('Move the pattern center away from the selection center to set a radius.');
  const divisor=Math.abs(angle)===360?count:count-1;
  for(let i=1;i<count;i++){const a=angle*Math.PI/180*i/divisor;add(vx*Math.cos(a)-vy*Math.sin(a)-vx,vx*Math.sin(a)+vy*Math.cos(a)-vy);}
 }
 if(!offsets.length)throw Error('Choose a pattern with at least two instances.');
 const result=offsets.flatMap(([dx,dy])=>{const groups=new Map<string,string>();return source.map(q=>{const copy=structuredClone(q);copy.id=crypto.randomUUID();copy.x+=dx;copy.y+=dy;if(q.group){if(!groups.has(q.group))groups.set(q.group,crypto.randomUUID());copy.group=groups.get(q.group)!;}return copy;});});
 if(result.some(q=>q.x< -1000||q.y< -1000||q.x>1000||q.y>1000))throw Error('Pattern exceeds the coordinate range. Adjust the center, angle or spacing.');
 return result;
}

/** Resize a standalone cutout in its local axes, keeping the opposite corner fixed. */
export function resizeCutout(q:Shape,corner:number,point:{x:number;y:number}):Shape {
 const angle=(q.kind==='circle'?0:q.rotation??0)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
 const sx=corner===1||corner===2?1:-1,sy=corner>=2?1:-1,h=shapeHeight(q);
 const cx=q.x+q.w/2,cy=q.y+h/2;
 const ax=cx-sx*q.w/2*c+sy*h/2*s,ay=cy-sx*q.w/2*s-sy*h/2*c;
 const dx=point.x-ax,dy=point.y-ay,min=Math.max(.5,q.kind==='rect'&&q.corner!=='sharp'?(q.radius??0)*2:0);
 let w=Math.max(min,Math.min(500,sx*(dx*c+dy*s))),height=Math.max(min,Math.min(500,sy*(-dx*s+dy*c)));
 if(q.kind==='circle')w=height=Math.max(.5,Math.min(500,(sx*dx+sy*dy)/2));
 const x=ax+sx*w/2*c-sy*height/2*s-w/2,y=ay+sx*w/2*s+sy*height/2*c-height/2;
 if(x< -1000||y< -1000||x>1000||y>1000)return structuredClone(q);
 return {...structuredClone(q),x,y,w,h:height};
}

/** Movement clamps the visible, rotated cutout bounds, not its stored anchor. */
export function cutoutMoveDelta(items:Shape[],dx:number,dy:number){
 const b=bounds(items);return {dx:Math.max(dx,-b.x),dy:Math.max(dy,-b.y)};
}

/** Rear external view reverses case X; this mapping is its own inverse. */
export function reflectedView(face:Face,mirrorBottom=false){return face==='back'||(face==='bottom'&&mirrorBottom);}
export function faceViewX(face:Face,width:number,x:number,mirrorBottom=false){return reflectedView(face,mirrorBottom)?width-x:x;}

/** Screen-space edge drag; control height is measured along the sloped face. */
export function resizeFaceDimensions(e:{width:number;depth:number;height:number;angle:number},face:'control'|'back'|'front'|'bottom',edge:string,dx:number,dy:number){
 if(face==='bottom'){const p=newProject();Object.assign(p.enclosure,e);const inset=bottomInsets(p),c=Math.cos(e.angle*Math.PI/360),oldW=e.width-.5,oldH=e.depth/c-inset.front-inset.back-.5;const width=Math.max(MIN_ENCLOSURE_WIDTH,Math.min(1000,e.width+(edge.includes('w')?-dx:edge.includes('e')?dx:0))),depth=Math.max(35,Math.min(1000,e.depth+(edge.includes('n')?-dy:edge.includes('s')?dy:0)*c)),h=depth/c-inset.front-inset.back-.5;return {width,depth,height:e.height,w:width-.5,h,x:edge.includes('w')?oldW-(width-.5):0,y:edge.includes('n')?oldH-h:0};}
 const c=Math.cos(e.angle*Math.PI/360),rise=e.depth*Math.tan(e.angle*Math.PI/360),h=face==='control'?e.depth/c:face==='front'?e.height-2*rise:e.height;
 const w=Math.max(MIN_ENCLOSURE_WIDTH,Math.min(1000,e.width+(edge.includes('w')?-dx:edge.includes('e')?dx:0)));
 const newH=Math.max(face==='control'?35/c:10,Math.min(face==='control'?1000/c:face==='front'?1000-2*rise:1000,h+(edge.includes('n')?-dy:edge.includes('s')?dy:0)));
 return {width:w,depth:face==='control'?newH*c:e.depth,height:face==='back'?newH:face==='front'?newH+2*rise:e.height,
  x:edge.includes('w')?e.width-w:0,y:edge.includes('n')?h-newH:0,w,h:newH};
}

/** Boundary loops of an orthogonal rectangle union, without internal seams. */
export function exclusionOutline(rects:{x:number;y:number;w:number;h:number}[]):[number,number][][]{
 const boxes=rects.filter(r=>r.w>0&&r.h>0),xs=[...new Set(boxes.flatMap(r=>[r.x,r.x+r.w]))].sort((a,b)=>a-b),ys=[...new Set(boxes.flatMap(r=>[r.y,r.y+r.h]))].sort((a,b)=>a-b);
 const cells=ys.slice(1).map((_,j)=>xs.slice(1).map((_,i)=>boxes.some(r=>(xs[i]+xs[i+1])/2>r.x&&(xs[i]+xs[i+1])/2<r.x+r.w&&(ys[j]+ys[j+1])/2>r.y&&(ys[j]+ys[j+1])/2<r.y+r.h)));
 const edges=new Map<string,[number,number][]>(),key=(p:[number,number])=>p.join(',');
 const add=(a:[number,number],b:[number,number])=>{const list=edges.get(key(a))??[];list.push(b);edges.set(key(a),list);};
 for(let j=0;j<ys.length-1;j++)for(let i=0;i<xs.length-1;i++)if(cells[j][i]){
  const x=xs[i],xx=xs[i+1],y=ys[j],yy=ys[j+1];
  if(!cells[j-1]?.[i])add([x,y],[xx,y]);
  if(!cells[j]?.[i+1])add([xx,y],[xx,yy]);
  if(!cells[j+1]?.[i])add([xx,yy],[x,yy]);
  if(!cells[j]?.[i-1])add([x,yy],[x,y]);
 }
 const loops:[number,number][][]=[];
 while(edges.size){
  const start=edges.keys().next().value!,loop:[number,number][]=[];let current=start;
  do{const point=current.split(',').map(Number) as [number,number];loop.push(point);const next=edges.get(current)!;const target=next.pop()!;if(!next.length)edges.delete(current);current=key(target);}while(current!==start);
  loops.push(loop.filter((p,i)=>{const a=loop[(i+loop.length-1)%loop.length],b=loop[(i+1)%loop.length];return (p[0]-a[0])*(b[1]-p[1])!==(p[1]-a[1])*(b[0]-p[0]);}));
 }
 return loops;
}

/** Set each cutout's local dimension, retaining its center and mounting geometry. */
export function setSelectionDimension(items:Shape[],key:'w'|'h',value:number){
 if(!Number.isFinite(value)||value<0.5||value>500)throw Error('Cutout dimensions must be between 0.5 and 500 mm.');
 if(items.some(q=>q.kind==='internal'))throw Error('Edit internal dimensions in the feature outline.');
 if(items.some(q=>q.kind!==items[0].kind)||key==='h'&&items.some(q=>q.kind==='circle'))throw Error('Select only rectangles or only circles to edit shared dimensions.');
 const updates=items.map(q=>{const w=key==='w'?value:q.w,h=q.kind==='circle'?w:key==='h'?value:q.h;
 if(q.kind==='rect'&&q.corner&&q.corner!=='sharp'&&(q.radius??0)>Math.min(w,h)/2)throw Error(`Keep dimensions at least ${2*(q.radius??0)} mm for “${q.name}” or reduce its corner size first.`);
 const x=q.x+(q.w-w)/2,y=q.y+(shapeHeight(q)-h)/2;
 if(Math.abs(x)>1000||Math.abs(y)>1000)throw Error('Resizing would move a cutout anchor outside the coordinate range.');
 return {w,h,x,y};});
 items.forEach((q,i)=>Object.assign(q,updates[i]));
}

/** Convert an unrotated cutout anchor between stored and exterior-view X. */
export function faceAnchorX(face:Face,width:number,cutoutWidth:number,x:number,mirrorBottom=false){return reflectedView(face,mirrorBottom)?width-cutoutWidth-x:x;}

export function pasteAcrossFaces(source:Shape[],from:Face,to:Face,size:{w:number;h:number}):Shape[]{
 const copies=structuredClone(source);
 if((from==='back')!==(to==='back'))for(const q of copies){
  q.x=-q.x-q.w;q.rotation=-(q.rotation??0);
  if(q.groupGuide)q.groupGuide.rotation*=-1;
  for(const g of [q.guide,q.groupGuide?.guide])if(g){g.offsetX=-g.offsetX;if(g.outline?.points)g.outline.points=g.outline.points.map(([x,y])=>[-x,y] as [number,number]).reverse();if(g.outline?.posts)g.outline.posts.forEach(p=>p.x=-p.x);}
 }
 if(!copies.length)return copies;const b=bounds(copies);
 const x=Math.max(0,(size.w-b.w)/2),y=Math.max(0,(size.h-b.h)/2);
 copies.forEach(q=>{q.x+=x-b.x;q.y+=y-b.y;});return copies;
}

// One member carries the shared guide. Derive its frame from all cutouts in
// guide-local axes so rotations and asymmetric selections retain their center.
export function groupFrame(items:Shape[]):Shape {
 const owner=items.find(q=>q.groupGuide)??items[0],rotation=owner.groupGuide?.rotation??0;
 const a=rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
 const local=items.map(q=>{
  const x=q.x+q.w/2,y=q.y+shapeHeight(q)/2;
  return {...q,x:c*x+s*y-q.w/2,y:c*y-s*x-shapeHeight(q)/2,rotation:(q.rotation??0)-rotation};
 });
 const b=bounds(local),x=b.x+b.w/2,y=b.y+b.h/2;
 return {id:owner.id,group:owner.group,name:'Group outline',kind:'rect',rotation,
  x:c*x-s*y-b.w/2,y:s*x+c*y-b.h/2,w:b.w,h:b.h,guide:owner.groupGuide?.guide};
}
export function groupFrames(items:Shape[]){
 return selectionUnits(items).filter(unit=>unit.some(q=>q.groupGuide)).map(groupFrame);
}
export function guideShapes(items:Shape[]){
 return [...items.filter(q=>q.guide),...groupFrames(items)];
}
