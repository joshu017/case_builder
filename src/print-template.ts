import type {ManifoldToplevel} from 'manifold-3d';
import {guideLoops} from './face-preview';
import {postCenters,postOutline,type Point} from './component-outline';
import {faceSize,bottomScrewZones,type Face,type Project} from './model';
import {faceViewX,rectangleOutline,guideShapes} from './layout';

export const faceTitles={control:'Top',back:'Back',front:'Front',bottom:'Bottom'};
export const printTitle=(f:Face,mirrorBottom:boolean)=>f==='bottom'&&mirrorBottom?'Bottom / Inside':faceTitles[f];
export type Paper='Letter'|'A4';
const n=(v:number)=>String(+v.toFixed(6));
const pt=72/25.4,overlap=10;
export function templatePlan(p:Project,f:Face,paper:Paper){
 const {w,h}=faceSize(p,f),[short,long]=paper==='Letter'?[215.9,279.4]:[210,297];
 function plan(width:number,height:number){
  const availableW=width-28,availableH=height-52;
  const cols=Math.max(1,Math.ceil((w-overlap)/(availableW-overlap)));
  const rows=Math.max(1,Math.ceil((h-overlap)/(availableH-overlap)));
  return {width,height,cols,rows,count:cols*rows,tileW:(w+(cols-1)*overlap)/cols,tileH:(h+(rows-1)*overlap)/rows};
 }
 const portrait=plan(short,long),landscape=plan(long,short);
 return landscape.count<portrait.count||landscape.count===portrait.count&&w>h?landscape:portrait;
}
const line=(x:number,y:number,X:number,Y:number)=>`${n(x)} ${n(y)} m ${n(X)} ${n(Y)} l S\n`;
function circle(x:number,y:number,r:number){
 // Cubic arcs split into eighths to keep radial error below 0.002 mm.
 const k=4/3*Math.tan(Math.PI/16)*r;
 const point=(a:number,t:number)=>n(x+r*Math.cos(a)-t*Math.sin(a))+' '+n(y+r*Math.sin(a)+t*Math.cos(a));
 let path=point(0,0)+' m\n';
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4,b=(i+1)*Math.PI/4;
  path+=point(a,k)+' '+point(b,-k)+' '+point(b,0)+' c\n';
 }
 return path+'h S\n';
}
function drawing(p:Project,f:Face,kernel:ManifoldToplevel,mirrorBottom:boolean,svg=false){
 const {w,h}=faceSize(p,f),X=(x:number)=>faceViewX(f,w,x,mirrorBottom);
 let paths=svg?`<rect width="${n(w)}" height="${n(h)}" stroke-width="0.16"/>`:`0.16 w 0 0 ${n(w)} ${n(h)} re S\n0.12 w\n`;
 function ring(x:number,y:number,r:number,dashed=false){
  if(svg)return `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}"${dashed?' stroke-dasharray="0.7 0.6"':''}/>`;
  return dashed?'q [0.7 0.6] 0 d '+circle(x,y,r)+'Q\n':circle(x,y,r);
 }
 function polygon(loop:Point[]){
  const points=loop.map(([x,y])=>n(X(x))+' '+n(y));
  return svg?`<polygon points="${points.join(' ')}"/>`:points.map((v,i)=>v+(i?' l':' m')).join('\n')+' h S\n';
 }
 const guides=guideShapes(p.layouts[f]);
 if(guides.length){
  paths+=svg?'<g stroke="#555" stroke-width="0.15" stroke-dasharray="1.2 0.65">':'q 0.33 G 0.15 w [1.2 0.65] 0 d\n';
  for(const q of guides){
   if(q.guide?.outline?.kind==='posts'){
    for(const post of postCenters(q)){
     paths+=polygon(postOutline(q,post))+ring(X(post.x),post.y,post.bore/2);
    }
   }else for(const loop of guideLoops(q,kernel))paths+=polygon(loop);
  }
  paths+=svg?'</g>':'Q\n';
 }
 for(const q of p.layouts[f]){
  if(q.kind==='internal')continue;
  paths+=q.kind==='circle'?ring(X(q.x+q.w/2),q.y+q.w/2,q.w/2):polygon(rectangleOutline(q));
 }
 if(f==='bottom')for(const {x,y} of bottomScrewZones(p))paths+=ring(X(x),y,1.8)+ring(X(x),y,3.4,true);
 return paths;
}

// All drawing commands use millimeters. Convert to PDF points once per page.
const legend=(f:Face)=>'Solid: through cuts. Dashed: internal outlines, fences and posts'+(f==='bottom'?', plus countersinks.':'.');
export function layoutPDF(p:Project,faces:Face[],paper:Paper,kernel:ManifoldToplevel,mirrorBottom=false){
 const objects=['<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>','',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'];
 const pages:number[]=[];
 for(const f of faces){
  const {w,h}=faceSize(p,f),{width:W,height:H,rows,cols,tileW:tw,tileH:th,count}=templatePlan(p,f,paper);
  const x=(W-tw)/2,y=(H-th)/2,art=drawing(p,f,kernel,mirrorBottom);
  const form=objects.push(stream(art,`/Type /XObject /Subtype /Form /BBox [-1 -1 ${n(w+1)} ${n(h+1)}]`));
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
   let s=`${n(pt)} 0 0 ${n(pt)} 0 0 cm\n`;
   // Fixed ASCII labels keep stream lengths and xref offsets byte-exact.
   const label=(a:number,b:number,size:number,value:string,bold=false)=>{
    s+=`BT /F${bold?2:1} ${size} Tf ${n(a)} ${n(b)} Td (${value}) Tj ET\n`;
   };
   label(14,H-15,4.6,printTitle(f,mirrorBottom)+'   /   1:1',true);
   label(14,H-20,3,`${+w.toFixed(3)} x ${+h.toFixed(3)} mm    /    ${f==='control'||f==='bottom'?'Back edge':'Top edge'} above`);
   label(W-68,H-15,3.1,count===1?'CASE BUILDER    /    '+paper:`Row ${row+1} of ${rows}   /   Column ${col+1} of ${cols}`,true);
   if(count>1)label(W-68,H-20,2.8,'Overlap 10 mm. Match the crosses.');
   s+=`q ${n(x-.2)} ${n(y-.2)} ${n(tw+.4)} ${n(th+.4)} re W n 1 0 0 1 ${n(x-col*(tw-overlap))} ${n(y-(rows-1-row)*(th-overlap))} cm /Face Do Q\n`;
   s+='0.13 w\n';
   function cross(a:number,b:number){s+=line(a-1.5,b,a+1.5,b)+line(a,b-1.5,a,b+1.5);}
   for(const a of [x+5,x+tw-5])for(const b of [y+5,y+th-5]){
    if((a<x+tw/2?col>0:col<cols-1)||(b<y+th/2?row<rows-1:row>0))cross(a,b);
   }
   label(14,16,3.3,'Print at actual size / 100%. Turn off Fit to page.',true);
   label(14,11,2.8,legend(f));
   label(W-64,16,2.8,'50 mm scale check');
   s+=line(W-64,12,W-14,12);
   for(let i=0;i<=5;i++)s+=line(W-64+i*10,10.5,W-64+i*10,13.5);
   const content=objects.push(stream(s));
   pages.push(objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(W*pt)} ${n(H*pt)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << /Face ${form} 0 R >> >> /Contents ${content} 0 R >>`));
  }
 }
 objects[1]=`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map(id=>id+' 0 R').join(' ')}] >>`;
 let pdf='%PDF-1.7\n',xref='xref\n0 '+(objects.length+1)+'\n0000000000 65535 f \n';
 objects.forEach((obj,i)=>{xref+=String(pdf.length).padStart(10,'0')+' 00000 n \n';pdf+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';});
 return new TextEncoder().encode(pdf+xref+`trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${pdf.length}\n%%EOF\n`);
}
function stream(data:string,attrs=''){return `<< ${attrs} /Length ${data.length} >>\nstream\n${data}endstream`;}

// Native print fallback for browsers without an embedded PDF viewer.
// Coordinates are millimeters, with page rows ordered from the top.
export function printPages(p:Project,f:Face,paper:Paper,kernel:ManifoldToplevel,mirrorBottom=false){
 const {width:W,height:H,rows,cols,tileW:w,tileH:h,count}=templatePlan(p,f,paper);
 const x=(W-w)/2,y=(H-h)/2,art=drawing(p,f,kernel,mirrorBottom,true);
 const pages=[];
 for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
  const left=col*(w-overlap),top=row*(h-overlap);
  let marks='';
  for(const a of [x+5,x+w-5])for(const b of [y+5,y+h-5]){
   if((a<x+w/2?col>0:col<cols-1)||(b<y+h/2?row>0:row<rows-1))
    marks+=`M${a-1.5} ${b}h3 M${a} ${b-1.5}v3 `;
  }
  pages.push(`<svg width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}" font-family="sans-serif" font-size="3">
   <text x="14" y="15" font-size="4.6">${printTitle(f,mirrorBottom)} / 1:1</text>
   <text x="${W-70}" y="15">${count===1?paper:`Row ${row+1} of ${rows} / Column ${col+1} of ${cols}`}</text>
   <svg x="${x-.2}" y="${y-.2}" width="${w+.4}" height="${h+.4}" overflow="hidden">
    <g transform="translate(${.2-left} ${.2+faceSize(p,f).h-top}) scale(1 -1)" fill="none" stroke="black" stroke-width="0.12">${art}</g>
   </svg>
   <text x="14" y="${H-15}">Print at 100% / Actual size</text>
   <text x="14" y="${H-10}" font-size="2.8">${legend(f)}</text>
   <text x="${W-64}" y="${H-16}">50 mm scale check</text>
   <path d="${marks}M${W-64} ${H-12}h50m0 -1.5v3m-50 0v-3" stroke="black" stroke-width="0.13" fill="none"/>
  </svg>`);
 }
 return `<style>@page{size:${W}mm ${H}mm;margin:0}body{margin:0}body>svg{display:block;break-after:page}body>svg:last-child{break-after:auto}</style>`+pages.join('');
}
