import { capEdgeProfile, capHoles, screwCenters, type Project } from './model';
export type Point=[number,number];
export type Toolpath={ code:string; paths:Point[][]; width:number; height:number; origin:Point };
export function offsetConvex(input:number[][], distance:number):Point[] {
 let pts=input.map(p=>[p[0],p[1]] as Point);
 const area=pts.reduce((s,a,i)=>{const b=pts[(i+1)%pts.length];return s+a[0]*b[1]-b[0]*a[1];},0);if(area<0)pts=pts.reverse();
 return pts.map((v,i)=>{
  const a=pts[(i+pts.length-1)%pts.length],b=pts[(i+1)%pts.length];
  const u=[v[0]-a[0],v[1]-a[1]],w=[b[0]-v[0],b[1]-v[1]],lu=Math.hypot(...u),lw=Math.hypot(...w);
  const n=[u[1]/lu,-u[0]/lu],m=[w[1]/lw,-w[0]/lw],den=1+n[0]*m[0]+n[1]*m[1];
  return [v[0]+distance*(n[0]+m[0])/den,v[1]+distance*(n[1]+m[1])/den];
 });
}
export function makeToolpath(p:Project,outline:number[][],holes:number[][]):Toolpath {
 const m=p.machining, thick=p.enclosure.woodThickness,h=capHoles(p);
 if(![1.5875,3.175].includes(m.tool))throw Error('Choose a 1/16 or 1/8 inch flat end mill.');
 if(m.workholding!=='tape')throw Error('This toolpath requires double-sided tape workholding.');
 if(m.stepDown<=0||m.stepDown>1||m.safeZ<2||m.safeZ>20||m.feed<=0||m.plunge<=0)throw Error('Invalid machining settings.');
 if(h.head<=h.hole||h.depth<=0||h.depth>thick-1)throw Error('Cap screw recess must leave at least 1 mm of material and head diameter must exceed hole diameter.');
 const minX=Math.min(...outline.map(q=>q[0])),minY=Math.min(...outline.map(q=>q[1]));
 const origin:Point=[m.stockMargin-minX,m.stockMargin-minY];
 const outlineTool=offsetConvex(outline,m.tool/2).map(q=>[q[0]+origin[0],q[1]+origin[1]] as Point);
 const width=Math.max(...outline.map(q=>q[0]))-minX+2*m.stockMargin,height=Math.max(...outline.map(q=>q[1]))-minY+2*m.stockMargin;
 if(width>400||height>380||thick+m.safeZ>55)throw Error('End-cap setup exceeds the Masuter 400 × 380 × 55 mm working envelope.');
 const f=(n:number)=>n.toFixed(4),lines=[
 '(Case Builder - FoxAlien Masuter stock 60W - GRBL 1.1h)',
 '(ONE cap per setup - outside face up - run twice for a pair)',
 '(G54 X0 Y0 = lower-left stock corner; Z0 = stock top)',
 '(Double-sided tape on spoilboard. No clamp keepouts or tabs.)',
 '(Confirm tool, stock, feeds, spindle scaling and work offsets before running.)',
 '(No machine homing or automatic unlock in this program.)',
 'G21 G17 G90 G94 G54','G40 G49 G80','G92.1','M5','M9',`G0 Z${f(m.safeZ)}`,`M3 S${Math.round(m.rpm)}`,'G4 P2'];
 const paths:Point[][]=[];
 const safe=()=>lines.push(`G0 Z${f(m.safeZ)}`);
 const rapid=(q:Point)=>lines.push(`G0 X${f(q[0])} Y${f(q[1])}`);
 const point=(q:Point)=>lines.push(`G1 X${f(q[0])} Y${f(q[1])} F${f(m.feed)}`);
 const depths=(depth:number)=>Array.from({length:Math.ceil(depth/m.stepDown)},(_,i)=>-Math.min((i+1)*m.stepDown,depth));
 const pocket=(center:Point,diameter:number,depth:number)=>{
  const maxRadius=(diameter-m.tool)/2;
  if(maxRadius<0)throw Error('Cutter cannot fit the screw hole.');
  const rings=Math.max(1,Math.ceil(maxRadius/(m.tool*0.4)));
  safe();rapid(center);
  for(const z of depths(depth)){
   lines.push(`G1 Z${f(z)} F${f(m.plunge)}`);
   for(let j=1;j<=rings;j++){
    const r=maxRadius*j/rings,loop:Point[]=[];
    for(let n=0;n<=64;n++){const a=n*Math.PI/32;loop.push([center[0]+r*Math.cos(a),center[1]+r*Math.sin(a)]);}
    loop.forEach(point);if(z===depths(depth)[0])paths.push(loop);
   }
   point(center);
  }
  safe();
 };
 if(!h.countersunk){
 lines.push(`(Screw head recesses - diameter ${h.head} mm, depth ${h.depth} mm)`);
 for(const q of holes)pocket([q[0]+origin[0],q[1]+origin[1]],h.head,h.depth);
 }
 lines.push(`(Screw clearance holes - diameter ${h.hole} mm)`);
 for(const q of holes)pocket([q[0]+origin[0],q[1]+origin[1]],h.hole,thick+m.through);
 lines.push('(Outside contour - tool radius compensated in coordinates)');
 safe();rapid(outlineTool[0]);
 const loop=[...outlineTool,outlineTool[0]];paths.push(loop);
 for(const z of depths(thick+m.through)){
  lines.push(`G1 Z${f(z)} F${f(m.plunge)}`);loop.slice(1).forEach(point);
 }
 safe();lines.push('M5','M9','M2');
 return {code:lines.join('\n')+'\n',paths,width,height,origin};
}

/** Outside-face 45-degree bevel, cut with a 90-degree included-angle V-bit.
 * With a flat tip, offset the tool center outward by tipRadius; at depth d
 * its inner flank then intersects the original edge at d and the top at -d.
 * Run before the through contour so tape is backed by the intact stock.
 */
export function makeChamferToolpath(p:Project,outline:number[][]):Toolpath|null {
 const profile=capEdgeProfile(p),h=capHoles(p);
 const depth=profile.edge==='chamfer'?profile.radius:0;
 if(depth<=0&&!h.countersunk)return null;
 const base=makeToolpath(p,outline,[]),m=p.machining;
 const diameter=m.vBitDiameter??6.35,tip=m.vBitTip??0;
 if(!Number.isFinite(diameter)||!Number.isFinite(tip)||diameter<=0||tip<0||tip>=diameter)throw Error('V-bit tip diameter must be smaller than its cutting diameter.');
 if(depth>p.enclosure.woodThickness-1)throw Error('Cap chamfer must leave at least 1 mm of full-thickness rim.');
 if(2*depth+tip>diameter+1e-8)throw Error(`A ${depth} mm chamfer requires a 90° V-bit cutting diameter of at least ${+(2*depth+tip).toFixed(4)} mm. Increase V-bit diameter or reduce cap edge size.`);
 if(h.countersunk&&tip>=h.hole)throw Error('V-bit tip diameter must be smaller than the cap through hole.');
 if(h.countersunk&&(h.head-tip)/2>=p.enclosure.woodThickness)throw Error('Countersink V-bit tip would pass through the cap. Increase cap thickness or reduce head diameter.');
 if(h.countersunk&&h.head>diameter+1e-8)throw Error('V-bit cutting diameter must be at least the cap head diameter for countersinking.');
 const path=offsetConvex(outline,tip/2).map(q=>[q[0]+base.origin[0],q[1]+base.origin[1]] as Point),loop=[...path,path[0]];
 if(path.some(([x,y])=>x<0||x>base.width||y<0||y>base.height))throw Error('Increase stock margin to contain the V-bit center path.');
 const f=(v:number)=>v.toFixed(4),lines=[
 '(Case Builder - end-cap outside chamfer - RUN FIRST)',
 '(ONE cap per setup - outside face up - repeat both programs for a pair)',
 `(90 degree included-angle V-bit; cutting diameter ${f(diameter)} mm; tip diameter ${f(tip)} mm)`,
 `(45 degree chamfer; width and depth ${f(depth)} mm)`,
 '(G54 X0 Y0 = lower-left stock corner; Z0 = uncut stock top at physical tool tip)',
 '(Double-sided tape on spoilboard; stock must remain fixed between programs.)',
 '(Then stop spindle, change to flat end mill, re-probe G54 Z on uncut stock top.)',
 '(Keep G54 XY unchanged; run end-cap.nc SECOND. Do not probe the chamfer.)',
 'G21 G17 G90 G94 G54','G40 G49 G80','G92.1','M5','M9',`G0 Z${f(m.safeZ)}`,`M3 S${Math.round(m.rpm)}`,'G4 P2',
 `G0 X${f(path[0][0])} Y${f(path[0][1])}`];
 for(let i=1;i<=Math.ceil(depth/m.stepDown);i++){
  lines.push(`G1 Z${f(-Math.min(i*m.stepDown,depth))} F${f(m.plunge)}`);
  for(const [x,y] of loop.slice(1))lines.push(`G1 X${f(x)} Y${f(y)} F${f(m.feed)}`);
 }
 const paths:Point[][]=depth>0?[loop]:[];
 if(h.countersunk){
  // Plunge the 90-degree V-bit before drilling: mouth = tip + 2*tip depth.
  const sinkDepth=(h.head-tip)/2;
  for(const [x,y] of screwCenters(p)){
   lines.push(`G0 Z${f(m.safeZ)}`,`G0 X${f(x+base.origin[0])} Y${f(y+base.origin[1])}`);
   for(let i=1;i<=Math.ceil(sinkDepth/m.stepDown);i++){
    lines.push(`G1 Z${f(-Math.min(i*m.stepDown,sinkDepth))} F${f(m.plunge)}`,`G0 Z${f(m.safeZ)}`);
   }
   paths.push(Array.from({length:65},(_,i)=>[x+base.origin[0]+h.head/2*Math.cos(i*Math.PI/32),y+base.origin[1]+h.head/2*Math.sin(i*Math.PI/32)] as Point));
  }
 }
 lines.push(`G0 Z${f(m.safeZ)}`,'M5','M9','M2');
 return {code:lines.join('\n')+'\n',paths,width:base.width,height:base.height,origin:base.origin};
}
