/** Editing semantics shared by the browser and stateless MCP adapters. */
import {anchorBackToTop} from './design-feedback';
import {reflectedView,bounds,faceAnchorX,arrange,rotateSelection,setSelectionDimension,pasteAcrossFaces,patternCopies,type PatternOptions} from './layout';
import {type ReferencePoint,faceSize,uid,type Project,type Face,type Shape} from './model';
import {PROJECT_BYTES} from './limits';
export {PROJECT_BYTES} from './limits';
export function finishEnclosureChange(p:Project,before:Project['enclosure']){
 anchorBackToTop(p,before.height);
 if(p.enclosure.capSameAsCase===false&&before.capSameAsCase!==false){p.enclosure.capEdge??=before.edge;p.enclosure.capRadius??=before.radius;}
}
export function arrangeOnFace(items:Shape[],command:string,p:Project,face:Face,mirrorBottom=false){
 const mapped=reflectedView(face,mirrorBottom)&&command==='align-left'?'align-right':reflectedView(face,mirrorBottom)&&command==='align-right'?'align-left':command;
 arrange(items,mapped,faceSize(p,face));
}
export function rotateOnFace(items:Shape[],degrees:number,face:Face,mirrorBottom=false){rotateSelection(items,degrees*(reflectedView(face,mirrorBottom)?-1:1));}
export function setSelectionRotation(items:Shape[],degrees:number){if(!Number.isFinite(degrees)||!items.length)throw Error('Enter a rotation in degrees.');rotateSelection(items,degrees-(items[0].rotation??0));}
export {setSelectionDimension};
export function duplicateShapes(source:Shape[],dx=5,dy=5){const groups=new Map<string,string>();return source.map(q=>({...structuredClone(q),id:uid(),x:q.x+dx,y:q.y+dy,...(q.group?{group:groups.get(q.group)??(groups.set(q.group,uid()),groups.get(q.group))}:{})}));}
export function pasteSelection(source:Shape[],from:Face,to:Face,p:Project){return duplicateShapes(from===to?source:pasteAcrossFaces(source,from,to,faceSize(p,to)),from===to?5:0,from===to?5:0);}
export function patternOnFace(source:Shape[],options:PatternOptions,p:Project,face:Face,mirrorBottom=false){
 const count=options.kind==='rectangular'?options.columns*options.rows:options.count;
 // Bound allocation by the same portable-project byte budget, not an arbitrary shape count.
 if(Number.isFinite(count)&&count*JSON.stringify(source).length>PROJECT_BYTES)throw Error('Pattern exceeds the 2 MB portable-project size limit.');
 const mapped=options.kind==='rectangular'?{...options,dx:options.dx*(reflectedView(face,mirrorBottom)?-1:1)}:{...options,angle:options.angle*(reflectedView(face,mirrorBottom)?-1:1)};
 return patternCopies(source,mapped,faceSize(p,face));
}
export function selectedShapes(p:Project,face:Face,ids:string[]){
 const result:Shape[]=[];for(const id of ids){const q=p.layouts[face].find(q=>q.id===id);if(!q)throw Error(`Cutout not found on ${face}: ${id}`);for(const member of q.group?p.layouts[face].filter(x=>x.group===q.group):[q])if(!result.includes(member))result.push(member);}
 if(!result.length)throw Error('Select at least one cutout.');return result;
}
export function groupSelection(items:Shape[],grouped:boolean){if(grouped&&isGroup(items))return;
 if(grouped&&items.some(q=>q.groupGuide)){
  throw Error('Ungroup first to remove the shared outline before combining groups.');
 }
 const group=uid();for(const q of items){delete q.groupReferencePoint;if(grouped){if(items.length>1)q.group=group;}else {delete q.group;delete q.groupGuide;}}}

export function isGroup(items:Shape[]){
 return items.length>1&&!!items[0].group&&items.every(q=>q.group===items[0].group);
}
export function registration(items:Shape[]):ReferencePoint{
 return (items.length===1?items[0].referencePoint:isGroup(items)?items.find(q=>q.groupReferencePoint)?.groupReferencePoint:undefined)??'bottom-left';
}
export function setRegistration(items:Shape[],point:ReferencePoint){
 if(items.length===1)items[0].referencePoint=point;
 else if(isGroup(items))(items.find(q=>q.groupReferencePoint)??items[0]).groupReferencePoint=point;
 else throw Error('Select one object or one group to set registration.');
}

export function selectionPosition(items:Shape[],face:Face,width:number,mirrorBottom=false){
 if(!items.length)throw Error('Select at least one cutout.');
 const box=bounds(items),point=registration(items);
 const left=faceAnchorX(face,width,box.w,box.x,mirrorBottom);
 return {x:left+box.w*(point==='center'?.5:point.endsWith('right')?1:0),
         y:box.y+box.h*(point==='center'?.5:point.startsWith('top')?1:0)};
}

export function setSelectionPosition(items:Shape[],face:Face,width:number,target:{x?:number;y?:number},mirrorBottom=false){
 const pos=selectionPosition(items,face,width,mirrorBottom);
 if(target.x===undefined&&target.y===undefined)throw Error('Supply X or Y.');
 const dx=((target.x??pos.x)-pos.x)*(reflectedView(face,mirrorBottom)?-1:1),dy=(target.y??pos.y)-pos.y;
 const next=items.map(q=>({x:q.x+dx,y:q.y+dy}));
 if(next.some(({x,y})=>!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>1000||Math.abs(y)>1000))
  throw Error('The move would put a cutout coordinate outside −1000 to 1000 mm.');
 items.forEach((q,i)=>Object.assign(q,next[i]));
}

// Keep one visible point fixed while changing local dimensions. A loose
// multi-selection keeps the existing per-item center behavior.
export function resizeAtRegistration(items:Shape[],face:Face,width:number,mirrorBottom:boolean,edit:()=>void){
 if(items.length!==1&&!isGroup(items))return edit();
 const anchor=selectionPosition(items,face,width,mirrorBottom);
 edit();
 setSelectionPosition(items,face,width,anchor,mirrorBottom);
}

// A click within the only selected group can drill down. Defer that change
// until pointer-up so a drag still moves the original selection.
export function memberClick(items:Shape[],selection:Set<string>,id:string){
 const group=items.find(q=>q.id===id)?.group;
 if(!group||!selection.size)return false;
 const unit=items.filter(q=>q.group===group);
 return unit.length>1&&(selection.size===1||selection.size===unit.length)
  &&unit.filter(q=>selection.has(q.id)).length===selection.size;
}
export function detachedSelection(items:Shape[]){
 const copy=structuredClone(items);
 if(copy.length===1){delete copy[0].groupReferencePoint;delete copy[0].groupGuide;delete copy[0].group;}
 return copy;
}
export function deleteSelection(items:Shape[],selection:Set<string>){
 const remaining=items.filter(q=>!selection.has(q.id));
 if(selection.size===1){
  const removed=items.find(q=>selection.has(q.id));
  if(removed?.group){
   const siblings=remaining.filter(q=>q.group===removed.group);
   if(siblings.length===1){
    if(removed.groupGuide||siblings[0].groupGuide)throw Error('The shared outline needs two cutouts. Remove the shared outline before deleting this cutout.');
    delete siblings[0].groupReferencePoint;delete siblings[0].group;
    }else if(siblings.length){
    if(removed.groupGuide)siblings[0].groupGuide=removed.groupGuide;
    if(removed.groupReferencePoint)siblings[0].groupReferencePoint=removed.groupReferencePoint;
   }
  }
 }
 return remaining;
}
