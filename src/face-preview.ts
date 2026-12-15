import type {ManifoldToplevel} from 'manifold-3d';
import {type Project,type Face,type Shape,faceSize,faceMargins,faceSupportKeepouts,bottomScrewZones} from './model';
import {exclusionOutline} from './layout';
import {postCenters,postOutline,outlinePoints,fenceEnabled} from './component-outline';
const esc=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function guideLoops(q:Shape,outlineKernel?:ManifoldToplevel){
 const points=outlinePoints(q),loops=[points];
 if(fenceEnabled(q)&&outlineKernel){
  const section=new outlineKernel.CrossSection([points]);
  try{
   const rounded=q.guide!.outline?.kind==='polygon'||q.guide!.outline?.kind==='circle';
   const outer=section.offset(q.guide!.wall,rounded?'Round':'Miter');
   try{loops.push(...outer.toPolygons());}finally{outer.delete();}
  }finally{section.delete();}
 }
 return loops;
}
export function guideMarkup(q:Shape,height:number,outlineKernel?:ManifoldToplevel,selected?:boolean){
 const attrs=q.kind==='internal'&&selected!==undefined
  ?`class="cutout internal-feature ${selected?'selected':''}" data-id="${esc(q.id)}"`
  :`class="guide-outline" data-guide-id="${esc(q.id)}" pointer-events="none"`;
 if(q.guide?.outline?.kind==='posts')return `<g ${attrs}>${postCenters(q).map(p=>`<polygon points="${postOutline(q,p).map(([x,y])=>x+','+(height-y)).join(' ')}"/><circle cx="${p.x}" cy="${height-p.y}" r="${p.bore/2}"/>`).join('')}</g>`;
 const loops=guideLoops(q,outlineKernel);
 return `<g ${attrs}>${loops.map(loop=>`<polygon points="${loop.map(([x,y])=>`${x},${height-y}`).join(' ')}"/>`).join('')}</g>`;
}
export function faceExclusionPath(p:Project,face:Face,outlineKernel?:ManifoldToplevel,depthFromOutside=0){
 const size=faceSize(p,face),margins=faceMargins(p,face);
 const exclusionBoxes=[{x:0,y:0,w:size.w,h:margins.top},{x:0,y:size.h-margins.bottom,w:size.w,h:margins.bottom},...faceSupportKeepouts(p,face).map(k=>({x:face==='back'?size.w-k.x-k.w:k.x,y:size.h-k.y-k.h,w:k.w,h:k.h}))].map(r=>{const x=Math.max(0,r.x),y=Math.max(0,r.y);return {x,y,w:Math.min(size.w,r.x+r.w)-x,h:Math.min(size.h,r.y+r.h)-y};});
 let exclusionLoops=exclusionOutline(exclusionBoxes);
 if(face==='bottom'&&outlineKernel){const loops=exclusionBoxes.filter(r=>r.w>0&&r.h>0).map(r=>[[r.x,r.y],[r.x+r.w,r.y],[r.x+r.w,r.y+r.h],[r.x,r.y+r.h]] as [number,number][]);for(const c of bottomScrewZones(p,depthFromOutside))loops.push(Array.from({length:96},(_,i)=>[c.x+c.r*Math.cos(i*Math.PI/48),size.h-c.y+c.r*Math.sin(i*Math.PI/48)] as [number,number]));const section=new outlineKernel.CrossSection(loops),clip=new outlineKernel.CrossSection([[[0,0],[size.w,0],[size.w,size.h],[0,size.h]]]),region=section.intersect(clip);exclusionLoops=region.toPolygons();region.delete();section.delete();clip.delete();}
 return exclusionLoops.map(loop=>'M '+loop.map(p=>p.join(' ')).join(' L ')+' Z').join(' ');
}
