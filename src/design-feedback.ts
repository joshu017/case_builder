import {selectionUnits} from './layout';
import {overlappingOutlines} from './component-outline';
import {clone,issues,minimumRearHeight,type Project,type Face,type Shape} from './model';
export function structuralProject(p:Project):Project{return {...p,enclosure:{...p.enclosure},layouts:{control:[],back:[],front:[],bottom:[]}};}
export function structuralMinimumHeight(p:Project){return minimumRearHeight(structuralProject(p));}
export type DesignConflict={face:Face;shape:Shape;messages:string[]};
export function designConflicts(p:Project):DesignConflict[]{
 const base=structuralProject(p),structural=new Set(issues(base)),result:DesignConflict[]=[];
 for(const face of ['control','back','front','bottom'] as const)for(const unit of selectionUnits(p.layouts[face]))for(const members of unit.some(q=>q.groupGuide)?[unit]:unit.map(q=>[q])){
  const one={...base,layouts:{control:[],back:[],front:[],bottom:[],[face]:members}};
  const messages=issues(one).filter(s=>!structural.has(s));
  if(messages.length)for(const shape of members)result.push({face,shape,messages});
 }
 for(const face of ['control','back','front','bottom'] as const)for(const [a,b] of overlappingOutlines(p.layouts[face]))for(const [shape,other] of [[a,b],[b,a]]){
  const message=`${face==='control'?'Top':face==='front'?'Front':face==='bottom'?'Bottom':'Back'}: insertion outline for “${shape.name}” overlaps “${other.name}”. Fences may overlap, insertion outlines may not.`;
  const existing=result.find(c=>c.face===face&&c.shape.id===shape.id);if(existing)existing.messages.push(message);else result.push({face,shape,messages:[message]});
 }
 return result;
}
/** Diagnostic solids omit invalid features; never use this project for manufacturing. */
export function previewProject(p:Project){const result=clone(p),bad=new Set(designConflicts(p).map(c=>c.shape.id));for(const face of ['control','back','front','bottom'] as const){
 const groups=new Set(selectionUnits(result.layouts[face]).filter(unit=>unit.some(q=>q.groupGuide)&&unit.some(q=>bad.has(q.id))).map(unit=>unit[0].group));
 result.layouts[face]=result.layouts[face].filter(q=>!bad.has(q.id)&&!groups.has(q.group));
}return result;}
export function anchorBackToTop(p:Project,previousHeight:number){const delta=p.enclosure.height-previousHeight;for(const q of [...p.layouts.back,...p.layouts.front])q.y+=delta;}
