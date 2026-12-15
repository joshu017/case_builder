import {referencePoints} from './model';
import {isPrintShortcut,printFace} from './print-face';
import {arithmetic} from './arithmetic';
import {layoutPDF,templatePlan,faceTitles,type Paper} from './print-template';
import {assertProjectSize} from './limits';
import {faceExclusionPath,guideMarkup as sharedGuideMarkup} from './face-preview';
import {registration,setRegistration,isGroup,resizeAtRegistration,memberClick,detachedSelection,deleteSelection,finishEnclosureChange,arrangeOnFace,rotateOnFace,selectionPosition,setSelectionPosition,setSelectionRotation,setSelectionDimension,duplicateShapes,pasteSelection,patternOnFace,groupSelection,PROJECT_BYTES} from './editing';
import {structuralMinimumHeight,designConflicts,previewProject} from './design-feedback';
import {postOutline,outlinePoints,fenceEnabled,guideReach,polygonError,postsError,postCenters} from './component-outline';
import {groupFrame,guideShapes,exclusionOutline,resizeFaceDimensions,reflectedView,faceViewX,cutoutMoveDelta,resizeCutout,rotatePoint,selectionUnits,marqueeSelection,rectangleOutline,shapeHeight} from './layout';
import Module from 'manifold-3d';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import { internalFeature, MIN_ENCLOSURE_WIDTH, capHoles, bottomScrewZones, faceThickness, newProject, faceMargins, faceSupportKeepouts, componentLibrary, parseProject, dimensions, faceSize, guideBounds, profileCornerLimit, minimumRearHeight, maximumTotalAngle, backBossKeepouts, layoutMargin, clone, uid, issues, type Component, type Project, type Shape, type Face } from './model';
import { buildAssembly, maximumSafeCornerSize, type Assembly } from './geometry';
import { Preview } from './preview';
import { download, projectFileStem, exportPackage, layoutDXF, layoutSVG, escape as esc } from './export';
import { makeToolpath, makeChamferToolpath } from './cam';
import './style.css';
const $=<T extends Element=HTMLElement>(s:string)=>document.querySelector<T>(s)!;
let project=newProject(),face:Face='control',tab='control',selected=new Set<string>(),clipboard:Shape[]=[],clipboardFace:Face='control',undo:Project[]=[],redo:Project[]=[],assembly:Assembly|null=null,exploded=false,showPlate=true,showEndCaps=true,showExtrusion=true,preview:Preview|null=null;
let geometryError='',safeCornerLimit:number|null=null;
type LimitRepair={key:'height'|'angle'|'radius'|'width';value:number;unit:string;pending?:Partial<Project['enclosure']>};
let editError='',limitRepair:LimitRepair|null=null;
class LimitError extends Error {constructor(message:string,public repair:LimitRepair){super(message);}}
let mirrorBottom=false;
try{mirrorBottom=localStorage.getItem('case-builder-bottom-mirror')==='true';}catch{/* Session only. */}
const insideBottom=()=>face==='bottom'&&mirrorBottom;
let startup='';try{const saved=localStorage.getItem('case-builder-v1');if(saved)project=parseProject(saved);}catch{startup='Saved project could not be loaded. Import a project JSON or start a new design.';}
const app=$('#app');
app.innerHTML=`<header><div class="brand"><span class="brand-icon">▱</span><span>Case Builder</span></div><div class="project-title"><div class="project-name-input"><input id="project-name" aria-label="Project name" title="Click to rename project" maxlength="100"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 16 12-12 4 4L8 20H4zM14 6l4 4"/></svg></div><span id="save-state" role="status" aria-label="Saved on this device" title="Saved on this device">Saved on this device</span></div><div class="header-actions"><button data-action="new">New</button><button data-action="open">Open project</button><button data-action="save">Save project</button><button class="primary" data-action="package">Export package <span>↗</span></button></div><input type="file" id="import-file" accept=".json,application/json" hidden></header>
<nav aria-label="Design views"><button data-tab="control" class="active">01 <span>Top</span></button><button data-tab="back">02 <span>Back</span></button><button data-tab="front">03 <span>Front</span></button><button data-tab="bottom">04 <span>Bottom</span></button><button data-tab="assembly">05 <span>Assembly</span></button><button data-tab="manufacturing">06 <span>Manufacturing</span></button><div class="units">All dimensions in mm</div></nav>
<main><aside id="left-panel"></aside><section class="workspace"><div class="workspace-heading"><div><span class="eyebrow" id="scope"></span><h1 id="view-title"></h1></div><div id="notice" role="status" aria-live="polite"></div><div id="view-actions"></div></div><div id="editor-wrap"><div class="editor-toolbar"><div class="shape-tools"><button class="icon-button" data-action="add-rect" title="Rectangle" aria-label="Rectangle"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="6" width="16" height="12" fill="none" stroke="currentColor" stroke-width="2.4"/></svg></button><button class="icon-button" data-action="add-circle" title="Circle" aria-label="Circle"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="2"/></svg></button><button class="icon-button" data-action="add-internal" title="Internal feature" aria-label="Internal feature"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path fill="#b5d6e9" d="m3 9 9-5 9 5-9 5z"/><path d="M3 9v6l9 5 9-5V9m-9 5v6"/></svg></button><button data-action="mirror-bottom" aria-pressed="false" title="Mirror left-right for the inside view and PDF" hidden>Mirror</button></div><div class="position-tools"><div id="layout-tools"></div><button data-action="pattern" aria-haspopup="dialog" aria-expanded="false">Pattern</button></div><div id="align-dialog" role="dialog" aria-label="Alignment" hidden></div><div id="pattern-dialog" role="dialog" aria-label="Pattern selection" hidden></div><div class="editor-actions"><button data-action="undo" title="Undo (⌘Z)">↶ Undo</button><button data-action="redo" title="Redo (⌘⇧Z)">↷</button><button data-action="fit">Fit view</button><button data-action="export-menu" aria-haspopup="dialog" aria-controls="export-dialog" aria-expanded="false">Export <span aria-hidden="true">▾</span></button></div><div id="export-dialog" role="dialog" aria-label="Export" hidden>
<h3 id="export-title">Export face</h3>
<div class="button-row"><button data-action="svg">SVG</button><button data-action="dxf">DXF</button></div>
<h3>Print template</h3>
<div><label class="wide-field">Paper<select id="export-paper"><option>Letter</option><option>A4</option></select></label></div>
<div class="button-row"><button data-action="pdf">PDF</button><button data-action="print" aria-keyshortcuts="Control+p Meta+p" title="Print at 100% (Ctrl+P / ⌘P)">Print</button></div>
<p id="print-info" class="hint"></p>
</div></div><div class="drawing"><svg id="canvas" tabindex="0" role="img" aria-label="Cutout layout editor"></svg></div><div class="canvas-footer"><span id="canvas-size"></span><span>Drag to move · Drag empty space to select · Shift adds · Arrow keys nudge 1 mm</span></div></div><div id="assembly-wrap"><div id="preview"></div><div class="preview-controls"><div class="preview-navigation"><button data-action="spacemouse" title="Connect using the installed 3DxWare driver" aria-pressed="false">Connect SpaceMouse</button><span>Drag to rotate · Scroll to zoom</span></div><div class="preview-actions"><button data-action="explode">Exploded view</button><button data-action="extrusion">Hide enclosure</button><button data-action="plate">Hide plate</button><button data-action="end-caps">Hide end caps</button><button data-action="fit3d">Reset view</button></div></div></div><div id="manufacturing-wrap"></div><div id="bottom-info"></div></section><aside id="right-panel"></aside></main><div id="toast" role="status"></div>`;
$('#project-name').setAttribute('value',project.name);
try{preview=new Preview($('#preview'),()=>tab==='assembly',(message,state)=>{const button=$<HTMLButtonElement>('[data-action="spacemouse"]');button.textContent=state==='connected'?'Disconnect SpaceMouse':state==='connecting'?'Cancel SpaceMouse':'Connect SpaceMouse';button.title=message;button.setAttribute('aria-pressed',String(state==='connected'));});}catch{ $('#preview').textContent='3D preview is unavailable: WebGL could not start. Geometry and file exports remain available.'; }
let outlineKernel:Awaited<ReturnType<typeof Module>>|undefined;
const wasmPromise=Module({locateFile:()=>wasmUrl}).then(w=>{w.setup();outlineKernel=w;return w;});
let geometryTimer:ReturnType<typeof setTimeout>,revision=0;
function setSaveState(message:string){const el=$('#save-state');el.textContent=message;el.setAttribute('aria-label',message);el.title=message;el.classList.toggle('save-error',message!=='Saved on this device');}
function persist(){try{localStorage.setItem('case-builder-v1',JSON.stringify(project));setSaveState('Saved on this device');}catch{setSaveState('Local save unavailable — download project');}}
function checkpoint(){undo.push(clone(project));if(undo.length>50)undo.shift();redo=[];}
function change(fn:()=>void){
 editError='';limitRepair=null;const previous=project,before=clone(project),beforeSelected=new Set(selected);
 try{fn();if(project===previous)finishEnclosureChange(project,before.enclosure);assertProjectSize(project);}catch(error){project=before;selected=beforeSelected;throw error;}
 undo.push(before);if(undo.length>50)undo.shift();redo=[];persist();render();queueGeometry();
}
function commitProjectName(){const input=$<HTMLInputElement>('#project-name'),name=input.value.trim()||'Untitled enclosure';if(name!==project.name){checkpoint();project.name=name;persist();}input.value=name;}
$('#project-name').addEventListener('blur',commitProjectName);
$('#project-name').addEventListener('keydown',event=>{if((event as KeyboardEvent).key==='Enter'){event.preventDefault();$<HTMLInputElement>('#project-name').blur();}});
function toast(text:string){$('#toast').textContent=text;$('#toast').classList.add('show');setTimeout(()=>$('#toast').classList.remove('show'),4500);}
function shapes(){return project.layouts[face];}
function picked(){return [...selected].map(id=>shapes().find(q=>q.id===id)).filter((q):q is Shape=>Boolean(q));}
function queueGeometry(){const rev=++revision;assembly=null;geometryError='';clearTimeout(geometryTimer);geometryTimer=setTimeout(async()=>{try{
 const w=await wasmPromise;if(rev!==revision)return;
 safeCornerLimit=maximumSafeCornerSize(w,project);renderInspector();if(face==='bottom')renderCanvas();
 const result=buildAssembly(w,previewProject(project));if(rev!==revision)return;
 assembly=result;preview?.set(result,project,exploded,showPlate,showEndCaps,showExtrusion);renderStatus();
 if(tab==='manufacturing')renderManufacturing();
 }catch(err){geometryError=String(err instanceof Error?err.message:err);preview?.invalid(project);renderStatus();}},180);renderStatus();}

const field=(label:string,key:string,value:number,min:number,max:number,step=1)=>`<label class="field"><span>${label}</span><div><input type="text" data-numeric autocomplete="off" spellcheck="false" title="Enter a number or expression, e.g. 6+(17/2)" data-e="${key}" value="${value}" min="${min}" ${max===undefined?'':`max="${max}"`} step="any" aria-label="${label}"><span>mm</span></div></label>`;
const mfield=(label:string,key:string,value:number,min:number,max:number,step=1,unit='mm')=>`<label class="field"><span>${label}</span><div><input type="text" data-numeric autocomplete="off" spellcheck="false" title="Enter a number or expression, e.g. 6+(17/2)" data-m="${key}" value="${value}" min="${min}" ${max===undefined?'':`max="${max}"`} step="any" aria-label="${label}"><span>${unit}</span></div></label>`;
function render(){
 closeExport();closeAlign();closePattern(false);
 $('.workspace').dataset.view=tab;
 document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',(b as HTMLElement).dataset.tab===tab));
 const editing=tab==='control'||tab==='back'||tab==='front'||tab==='bottom';
 $('#editor-wrap').hidden=!editing;$('#assembly-wrap').hidden=tab!=='assembly';$('#manufacturing-wrap').hidden=tab!=='manufacturing';
 $('#scope').textContent=editing?'LAYOUT · '+(face==='control'?'UPPER SLOPED FACE':face==='front'?'NARROW FRONT FACE':face==='bottom'?'REMOVABLE BOTTOM PLATE':'WIDE REAR FACE'):tab==='assembly'?'ASSEMBLED ENCLOSURE':'FABRICATION SETUP';
 $('#view-title').textContent=tab==='control'?'Top':tab==='back'?'Back':tab==='front'?'Front':tab==='bottom'?'Bottom':tab==='assembly'?'Assembly':'Manufacturing';
 $('.workspace-heading').hidden=editing;
 $(editing?'.editor-toolbar':'.workspace-heading').append($('#notice'));
 $('#view-actions').innerHTML='<span class="badge">SYMMETRIC PROFILE</span>';
 const d=dimensions(project),e=project.enclosure;
 $('#left-panel').innerHTML=`<div class="section-title"><h2>${editing?'Objects':'Parts'}</h2><span>${editing?shapes().length:4}</span></div>${editing?(shapes().length?`<div class="object-list">${shapes().map(q=>`<button data-select="${esc(q.id)}" class="object ${selected.has(q.id)?'chosen':''}"><span>${q.kind==='internal'?'◇':q.kind==='circle'?'○':'▭'}</span><span>${esc(q.name)}${q.group?'<small>Grouped</small>':''}</span></button>`).join('')}</div>`:'<p class="muted empty-copy">Add a rectangle, circle or internal feature from the toolbar.</p>'):'<ul class="parts-list"><li>Enclosure</li><li>Bottom plate</li><li>Left end cap</li><li>Right end cap</li></ul>'}<div class="section-title"><h2>Component library</h2><span>${componentLibrary(project).length}</span></div><p class="muted">Custom components travel with this project and work on any face.</p>${componentLibrary(project).map(c=>`<button class="library-item" data-component="${esc(c.id)}"><span>⊞</span><div>${esc(c.name)}<small>${c.shapes.length} ${c.shapes.length===1?'object':'objects'}</small></div><span>+</span></button>`).join('')}${componentLibrary(project).length?'':'<div class="empty-library">Select cutouts, then save them as a component.</div>'}<div class="left-foot"><span class="status-dot"></span> Local-first project<small>Saved in this browser. Download a project file to keep a portable copy.</small></div>`;
 renderInspector();renderCanvas();renderToolbar();renderStatus();if(tab==='manufacturing')renderManufacturing();
 $('#bottom-info').innerHTML=`<div><span>PLASTIC FOOTPRINT</span><strong>${d.width.toFixed(1)} × ${d.depth.toFixed(1)} mm</strong></div><div><span>REAR / FRONT HEIGHT</span><strong>${e.height.toFixed(1)} / ${d.frontHeight.toFixed(1)} mm</strong></div><div><span>TOTAL INCLUDED ANGLE</span><strong>${e.angle}° <small>(±${e.angle/2}°)</small></strong></div><div><span>END CAPS</span><strong>${e.woodThickness} mm ${e.wood}</strong></div>`;
}
const toolIcons:Record<string,string>={
 'rotate-left':'<path d="M7 7a8 8 0 1 1-2 9M7 3v5H2"/>',
 'rotate-right':'<path d="M17 7a8 8 0 1 0 2 9M17 3v5h5"/>',
 'align-horizontal':'<path d="M2 12h20"/><rect x="5" y="5" width="4" height="14"/><rect x="15" y="8" width="4" height="8"/>',
 'align-vertical':'<path d="M12 2v20"/><rect x="5" y="5" width="14" height="4"/><rect x="8" y="15" width="8" height="4"/>',
 'distribute-horizontal':'<path d="M3 3v18M21 3v18"/><rect x="6" y="7" width="3" height="10"/><rect x="15" y="7" width="3" height="10"/><path d="M10 12h4"/>',
 'distribute-vertical':'<path d="M3 3h18M3 21h18"/><rect x="7" y="6" width="10" height="3"/><rect x="7" y="15" width="10" height="3"/><path d="M12 10v4"/>',
 'center-horizontal':'<path d="M3 3v18M21 3v18M3 12h5m8 0h5"/><rect x="9" y="7" width="6" height="10"/>',
 'center-vertical':'<path d="M3 3h18M3 21h18M12 3v5m0 8v5"/><rect x="7" y="9" width="10" height="6"/>'};
function renderToolbar(){
 const mirror=$('[data-action="mirror-bottom"]');
 mirror.hidden=face!=='bottom';
 mirror.setAttribute('aria-pressed',String(mirrorBottom));
 mirror.title=insideBottom()?'Show outside of bottom plate':'Mirror left-right to show inside of bottom plate';
 const ps=picked();$<HTMLButtonElement>('[data-action="pattern"]').disabled=!ps.length;$('#layout-tools').innerHTML=Object.entries(toolIcons).filter(([action])=>action.startsWith('rotate')).map(([action,icon])=>`<button class="icon-button" data-action="${action}" title="${action.replace('-',' ')} 90°" aria-label="${action.replace('-',' ')} 90°" ${!ps.length?'disabled':''}><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg></button>`).join('')+`<button data-action="align-menu" aria-haspopup="dialog" aria-expanded="false" ${!ps.length?'disabled':''}>Alignment</button>`;}
const exportDialog=$('#export-dialog'),exportButton=$('[data-action="export-menu"]');
const exportPaper=()=>$<HTMLSelectElement>('#export-paper').value as Paper;
function updatePrintInfo(){
 const {count}=templatePlan(project,face,exportPaper());
 $('#print-info').textContent=`${insideBottom()?'Inside view · ':''}1:1 · ${count===1?'1 page':count+' pages with 10 mm overlap'}. Print at 100% and check the 50 mm scale.`;
}
function closeExport(focus=false){
 exportDialog.hidden=true;exportButton.setAttribute('aria-expanded','false');if(focus)exportButton.focus();
}
function positionExport(){positionDialog('#export-dialog','export-menu');}
exportDialog.addEventListener('change',updatePrintInfo);
window.addEventListener('resize',()=>{if(!exportDialog.hidden)positionExport();});
document.addEventListener('pointerdown',ev=>{if(!exportDialog.hidden&&!(ev.target as Element).closest('#export-dialog,[data-action="export-menu"]'))closeExport();},true);
function closeAlign(focus=false){const dialog=$('#align-dialog');if(dialog.hidden)return;dialog.hidden=true;$('[data-action="align-menu"]').setAttribute('aria-expanded','false');if(focus)$<HTMLButtonElement>('[data-action="align-menu"]').focus();}
function positionDialog(id:string,action:string){const dialog=$<HTMLElement>(id),bar=$('.editor-toolbar').getBoundingClientRect(),button=$(`[data-action="${action}"]`).getBoundingClientRect();dialog.style.left=`${Math.max(0,Math.min(button.left+button.width/2-bar.left-dialog.offsetWidth/2,bar.width-dialog.offsetWidth))}px`;dialog.style.top=`${button.bottom-bar.top+6}px`;}
function openAlign(){
 closePattern(false);const count=selectionUnits(picked()).length,dialog=$('#align-dialog');
 const button=(label:string,action:string,min=2)=>`<button data-action="${action}" title="${label}" ${count<min?'disabled':''}>${label}</button>`;
 dialog.innerHTML=`<h3>Alignment</h3><p class="hint">Relative to the first selected object. Groups stay together.</p><div class="alignment-grid">${button('Left','align-left')}${button('Center','align-vertical')}${button('Right','align-right')}${button('Top','align-top')}${button('Middle','align-horizontal')}${button('Bottom','align-bottom')}</div><h4>Distribute centers</h4><div class="alignment-pair">${button('Horizontal','distribute-horizontal',3)}${button('Vertical','distribute-vertical',3)}</div><h4>Center on face</h4><div class="alignment-pair">${button('Horizontal','center-horizontal',1)}${button('Vertical','center-vertical',1)}</div>`;
 dialog.hidden=false;positionDialog('#align-dialog','align-menu');$('[data-action="align-menu"]').setAttribute('aria-expanded','true');dialog.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
}

function guideTarget(items=picked()){return items.length===1?items[0]:groupFrame(items);}
// The outline drives the standalone object's local frame. Preserve its center
// when changing dimensions, including on a mirrored face.
function resizeSelection(edit:()=>void){
 resizeAtRegistration(picked(),face,faceSize(project,face).w,mirrorBottom,edit);
}
function syncFeatureFrame(q:Shape){
 if(q.kind!=='internal')return;
 const g=q.guide!,kind=g.outline?.kind??'rect';
 if(kind==='polygon'||kind==='posts')return;
 const w=g.innerWidth,h=kind==='circle'?w:g.innerHeight;
 q.x+=(q.w-w)/2;q.y+=(q.h-h)/2;q.w=w;q.h=h;
 if(Math.abs(q.x)>1000||Math.abs(q.y)>1000)throw Error('Resizing would put the feature outside the coordinate range.');
}
function guideInspector(q:Shape,shared=false){
 const internal=q.kind==='internal',g=q.guide,kind=g?.outline?.kind??'rect';
 const field=(label:string,key:'innerWidth'|'innerHeight'|'wall'|'offsetX'|'offsetY',min:number,max?:number)=>`<label class="field">${label}<input aria-label="${label}" data-guide="${key}" type="text" data-numeric autocomplete="off" spellcheck="false" title="Enter a number or expression, e.g. 6+(17/2)" step="any" min="${min}" ${max===undefined?'':`max="${max}"`} value="${g![key]}"></label>`;
 return `<section class="settings-section">${internal?'<h3>Internal feature</h3>':`<h3>${shared?'Group':'Internal'} outline & fence</h3>${shared?'<p class="hint">Offsets start at the group center. Ungrouping removes this shared feature.</p>':''}<label class="check"><input type="checkbox" id="guide-enabled" ${g?'checked':''}> Enable outline / fence</label>`}${g?`
 <label class="wide-field">Outline shape<select id="outline-kind"><option value="rect" ${kind==='rect'?'selected':''}>Rectangle</option><option value="circle" ${kind==='circle'?'selected':''}>Circle</option><option value="polygon" ${kind==='polygon'?'selected':''}>Custom polygon</option><option value="posts" ${kind==='posts'?'selected':''}>Screw posts</option></select></label>
 <div class="field-grid">${kind!=='polygon'&&kind!=='posts'?field(kind==='circle'?'Outline diameter':'Outline width','innerWidth',.5,500):''}${kind==='rect'?field('Outline height','innerHeight',.5,500):''}${internal?'':field('X offset','offsetX',-500,500)+field('Y offset','offsetY',-500,500)}</div>
 ${kind==='polygon'?`<label class="wide-field">Outline points<textarea id="outline-points" rows="5" aria-label="Outline points">${esc((g.outline?.points??[]).map(p=>p.join(', ')).join('\n'))}</textarea></label><p class="hint">One X, Y pair per line, in mm relative to the outline center. Simple closed outline; last point connects to first.</p>`:''}
 ${kind==='posts'?`<label class="wide-field">Posts<textarea id="outline-posts" rows="4" aria-label="Posts">${esc((g.outline?.posts??[]).map(p=>[p.x,p.y,p.diameter,p.bore,p.boreDepth,...(p.flatWall===undefined?[]:[p.flatWall])].join(', ')).join('\n'))}</textarea></label><p class="hint">One post per line: X, Y, diameter, pilot diameter, pilot depth, optional inward flat wall (mm). ${internal?'X/Y relative to feature center. Keep at least 0.8 mm of material under each blind pilot.':'X/Y relative to opening center plus offset. Use one line with X=0, Y=0 and offsets 0 for a centered post. A matching circular opening goes through the post; other pilots open inward and need a 0.8 mm floor.'}</p>`:''}
 <label class="field">Distance from face<input id="outline-distance" aria-label="Distance from face" type="text" data-numeric autocomplete="off" spellcheck="false" title="Enter a number or expression, e.g. 6+(17/2)" min=".2" max="100" step="any" ${internal?'required':'placeholder="No outline extrusion"'} value="${g.distanceFromFace??''}"></label>
 ${kind!=='posts'?`<label class="check"><input id="fence-enabled" type="checkbox" ${fenceEnabled(q)?'checked':''}> Internal fence</label>`:''}
 ${fenceEnabled(q)?field('Fence wall thickness','wall',.4,10):''}
 <p class="hint">${g.distanceFromFace===undefined?'Distance is optional. Leave blank to keep the existing inside face.':`${Number(Math.abs(g.distanceFromFace-faceThickness(project,face)).toFixed(3))} mm ${g.distanceFromFace<faceThickness(project,face)?'cut toward the face':g.distanceFromFace>faceThickness(project,face)?'added inward':'change'}. Distance is measured from the outside face.`} ${fenceEnabled(q)?`Fence ends ${guideReach(q,faceThickness(project,face))} mm from the outside face.`:''}</p>`:''}</section>`;
}
const guideMarkup=(q:Shape,height:number)=>sharedGuideMarkup(q,height,outlineKernel);
function focusKey(el:Element|null):string {
 if(!el)return '';for(const key of ['id','data-shape','data-selection-size','data-guide','data-e','data-m','data-corner','data-action'])if(el.hasAttribute(key))return `${key}:${el.getAttribute(key)}`;return '';
}
function inspectorControls(){return [...document.querySelectorAll<HTMLElement>('#right-panel input,#right-panel select,#right-panel textarea,#right-panel button')].filter(el=>!el.hasAttribute('disabled')&&el.getClientRects().length>0);}
function selectionFields(ps:Shape[]){
 const pos=selectionPosition(ps,face,faceSize(project,face).w,mirrorBottom);
 const field=(label:string,k:'x'|'y'|'w'|'h')=>{
  const coordinate=k==='x'||k==='y';
  return `<label class="field"><span>${label}</span><input type="text" data-numeric autocomplete="off" spellcheck="false" title="Enter a number or expression, e.g. 6+(17/2)" data-shape="${k}" value="${coordinate?Number(pos[k].toPrecision(15)):ps[0][k]}" min="${coordinate?-1000:0.5}" max="${coordinate?1000:500}" step="any"></label>`;
 };
 const active=registration(ps);
 const picker=ps.length===1||isGroup(ps)?`<div class="registration" role="group" aria-label="Registration point">${referencePoints.map(point=>{
  const label='Registration point: '+point.replace('-',' ');
  return `<button data-action="register-${point}" title="${label}" aria-label="${label}" aria-pressed="${point===active}"></button>`;
 }).join('')}</div>`:'';
 const q=ps[0],dimensions=ps.length!==1||q.kind==='internal'?'':q.kind==='circle'?field('Diameter','w'):field('Width','w')+field('Height','h');
 return `<div class="position-row">${picker}<div class="field-grid">${field('X','x')}${field('Y','y')}</div></div>${dimensions?`<div class="field-grid">${dimensions}</div>`:''}`;
}
function selectionSizeFields(ps:Shape[]){
 if(ps.length<2||ps[0].kind==='internal'||!ps.every(q=>q.kind===ps[0].kind))return '';
 const fields=ps[0].kind==='rect'?[['Width','w'],['Height','h']]:[['Diameter','w']];
 return `<div class="field-grid">${fields.map(([label,key])=>{const k=key as 'w'|'h',same=ps.every(q=>q[k]===ps[0][k]);return `<label class="field">${label}<input aria-label="Selected cutouts ${label.toLowerCase()}" data-selection-size="${key}" type="text" data-numeric autocomplete="off" spellcheck="false" title="Enter a number or expression, e.g. 6+(17/2)" min="0.5" max="500" step="any" placeholder="Mixed" value="${same?ps[0][k]:''}"></label>`;}).join('')}</div><p class="hint">Sets each cutout’s size. ${isGroup(ps)?'Group registration and spacing stay fixed.':'Centers stay fixed.'}</p>`;
}
function renderInspector(){
 const focused=$('#right-panel').contains(document.activeElement)?focusKey(document.activeElement):'';

 const e=project.enclosure,minRear=Math.ceil(structuralMinimumHeight(project)*100)/100,maxAngle=30,ps=picked(),editing=tab==='control'||tab==='back'||tab==='front'||tab==='bottom';
 const member=editing&&selectedMember();
 const wholeGroup=isGroup(ps);
 const selection=editing?`<div class="section-title"><h2>Selection</h2>${member?'<button data-action="select-group" title="Select group (Esc)">Select group</button>':`<span>${ps.length}</span>`}</div>${member?'<p class="hint">Editing one object in the group. Press Esc to select the group.</p>':''}${ps.length?`${ps.length===1?`<label class="wide-field">Name<input id="shape-name" value="${esc(ps[0].name)}" maxlength="100"></label>${selectionFields(ps)}${ps[0].kind==='rect'?`<div class="field-grid"><label class="wide-field">Cutout corners<select data-corner>${['sharp','chamfer','fillet'].map(v=>`<option ${(ps[0].corner??'sharp')===v?'selected':''}>${v}</option>`).join('')}</select></label>${ps[0].corner&&ps[0].corner!=='sharp'?`<label class="field">Corner radius / size<input aria-label="Cutout corner size" data-shape="radius" type="text" data-numeric autocomplete="off" spellcheck="false" title="Enter a number or expression, e.g. 6+(17/2)" step="any" min="0" max="${Math.min(ps[0].w,ps[0].h)/2}" value="${ps[0].radius??0}"></label>`:''}${ps[0].taper!==undefined?`<label class="field">Side taper (degrees)<input data-shape="taper" type="text" data-numeric autocomplete="off" spellcheck="false" title="Enter a number or expression, e.g. 6+(17/2)" step="any" min="0" max="30" value="${ps[0].taper}"></label>`:''}</div>`:''}`:`<p class="muted">${ps.length} objects selected. ${wholeGroup?'Click an object again to edit it individually.':`Alignment uses cutout edges or centers. Anchor: ${esc(ps[0].name)}${ps[0].group?' group':''}.`}</p>${selectionFields(ps)}<p class="hint">${wholeGroup?'X and Y locate the group registration point.':'X and Y locate the lower-left corner of the selection.'}</p>`}${selectionSizeFields(ps)}<label class="field">Rotation (degrees)<input id="selection-rotation" aria-label="Rotation (degrees)" type="text" data-numeric autocomplete="off" spellcheck="false" title="Enter a number or expression, e.g. 6+(17/2)" step="any" value="${ps[0].rotation??0}"></label>${ps.length>1?'<p class="hint">Rotates the selection around its center; angle follows the first selected item.</p>':''}${ps.length===1&&ps[0].kind!=='internal'?`<div class="field-grid"><label class="wide-field">Opening edge<select id="opening-edge" aria-label="Opening edge">${['none','chamfer','fillet'].map(v=>`<option value="${v}" ${(ps[0].edgeTreatment?.style??'none')===v?'selected':''}>${v==='none'?'None':v==='chamfer'?'Chamfer · 45°':'Fillet'}</option>`).join('')}</select></label>${ps[0].edgeTreatment&&ps[0].edgeTreatment.style!=='none'?`<label class="wide-field">Edge side<select id="opening-edge-side" aria-label="Edge side"><option value="internal" ${ps[0].edgeTreatment.side==='internal'?'selected':''}>Internal</option><option value="external" ${ps[0].edgeTreatment.side==='external'?'selected':''}>External</option></select></label>`:''}</div>${ps[0].edgeTreatment&&ps[0].edgeTreatment.style!=='none'?`${ps[0].kind==='circle'?`<label class="field">Face opening diameter (optional)<input id="edge-diameter" type="text" data-numeric autocomplete="off" spellcheck="false" title="Enter a number or expression, e.g. 6+(17/2)" min="${ps[0].w}" max="${ps[0].w+2*faceThickness(project,face)}" step="any" placeholder="Full wall thickness" value="${ps[0].edgeTreatment.diameter??''}"></label>`:''}<p class="hint">Depth${ps[0].edgeTreatment.style==='fillet'?' and radius':''}: ${ps[0].edgeTreatment.diameter!==undefined?(ps[0].edgeTreatment.diameter-ps[0].w)/2:faceThickness(project,face)} mm. Opening widens on the ${ps[0].edgeTreatment.side==='internal'?'inside':'outside'} face.</p>`:''}`:''}${ps.length===1?guideInspector(ps[0]):wholeGroup?guideInspector(groupFrame(ps),true):'<p class="hint">Group cutouts to add a shared outline or fence.</p>'}<div class="button-row"><button data-action="copy">Copy</button><button data-action="paste">Paste</button><button data-action="delete" class="danger">Delete</button></div>${member?'':'<div class="button-row"><button data-action="group">Group</button><button data-action="ungroup">Ungroup</button></div>'}<label class="wide-field">Component name<input id="component-name" placeholder="e.g. Slider with mounting holes" maxlength="100"></label><button data-action="save-component" class="full">Save selection to library</button>`:`<p class="muted">Select an object to edit. Shift-click for multiple.</p>${clipboard.length?'<button data-action="paste" class="full">Paste objects</button>':''}`}<hr>`:'';
 $('#right-panel').innerHTML=selection+`<div class="section-title"><h2>Enclosure</h2><span>mm</span></div><div class="field-grid">${field('Width','width',e.width,MIN_ENCLOSURE_WIDTH,1000)+field('Depth','depth',e.depth,35,1000)}${field('Rear height','height',e.height,10,1000)}<label class="field"><span>Total angle</span><div><input type="text" data-numeric autocomplete="off" spellcheck="false" title="Enter a number or expression, e.g. 6+(17/2)" data-e="angle" aria-label="Total angle" value="${e.angle}" min="0" max="${maxAngle}" step="any"><span>°</span></div></label></div><p class="hint profile-limits">Structural rear height ≥ ${minRear.toFixed(2)} mm at ${e.angle}°. Layout conflicts are highlighted in red.</p><p class="hint">Symmetric slopes: +${e.angle/2}° / −${e.angle/2}°.</p><section class="settings-section"><h3>Walls & bottom plate</h3><div class="field-grid">${field('Wall','wall',e.wall,1,6,0.5)}${field('Plate','plate',e.plate,2,5,0.5)}</div><label class="wide-field">Bottom screws<select data-e="screws"><option value="4" ${e.screws===4?'selected':''}>4 × M3×6 flathead</option><option value="6" ${e.screws===6?'selected':''}>6 × M3×6 flathead</option></select></label><p class="hint">Ø2.5 mm tap bores · 45° print gussets. Bottom: Ø3.6 / 6.8 mm, 90° countersinks, 1.6 mm deep. M3×6 engagement: ~ ${(6-e.plate).toFixed(2)} mm.${e.plate>3?' Use longer screws for thicker plates.':''}</p></section><section class="settings-section"><h3>End caps & profile</h3><div class="field-grid">${field('Cap thickness','woodThickness',e.woodThickness,4,25,0.5)}${field('Overhang','overhang',e.overhang,0,10,0.5)}</div><div class="field-grid profile-fields"><label class="wide-field">Case edge profile<select data-e="edge">${['sharp','chamfer','fillet'].map(v=>`<option ${e.edge===v?'selected':''}>${v}</option>`).join('')}</select></label>${e.edge!=='sharp'?field(e.edge==='fillet'?'Radius':'Corner size','radius',e.radius,0,1000,0.5):''}</div>${`<label class="check"><input type="checkbox" data-e="capSameAsCase" ${e.capSameAsCase!==false?'checked':''}> Same as case edge profile</label>${e.capSameAsCase===false?`<div class="field-grid"><label class="wide-field">Cap outside edges<select data-e="capEdge">${['sharp','chamfer','fillet'].map(v=>`<option ${(e.capEdge??e.edge)===v?'selected':''}>${v}</option>`).join('')}</select></label>${(e.capEdge??e.edge)!=='sharp'?field('Cap edge size','capRadius',e.capRadius??e.radius,0,1000):''}</div>`:''}`}
<p class="hint">Outside cap edges: chamfer for wood or plastic; fillet for plastic. Size 0 leaves them sharp. The mating profile follows the case.</p><div class="field-grid">${field('Cap hole diameter','capHoleDiameter',e.capHoleDiameter??3.6,.1,20)}${field('Head diameter','capHeadDiameter',e.capHeadDiameter??6,.1,30)}</div><label class="check"><input type="checkbox" data-e="capCountersunk" ${e.capCountersunk?'checked':''}> Countersunk screws (90°)</label>${e.capCountersunk?'<p class="hint">Countersink depth: '+capHoles(project).depth.toFixed(2)+' mm.</p>':field('Head recess depth','capRecessDepth',e.capRecessDepth??3,.1,24)}<p class="hint">Four screws per cap. Rail pilots remain Ø2.7 mm; bottom boss pilots remain Ø2.5 mm.</p>${e.edge!=='sharp'?'<p class="hint">Case corner size: 0–'+(safeCornerLimit===null?'unavailable for this profile':safeCornerLimit.toFixed(2)+' mm')+' for this profile.</p>':''}</section><section class="settings-section"><h3>Appearance</h3><div class="field-grid appearance-fields"><label class="wide-field">Plastic color<input type="color" data-e="color" value="${e.color}"></label><label class="wide-field">Wood<select data-e="wood">${['walnut','maple','cherry','oak','plastic'].map(v=>`<option ${e.wood===v?'selected':''}>${v}</option>`).join('')}</select></label></div></section>`;
 if(focused)inspectorControls().find(el=>focusKey(el)===focused)?.focus({preventScroll:true});
}
function renderStatus(){
 const errs=[...new Set([...issues(project),...(geometryError?[geometryError]:[])])],notice=$('#notice');notice.className=editError||errs.length?'error':assembly?'':'loading';
 notice.textContent=editError||(errs.length?errs.join(' '):assembly?(startup||''):'Updating solid geometry…');
 if(editError&&limitRepair){const fix=document.createElement('button');fix.dataset.action='fix-limit';fix.textContent=limitRepair.key==='width'?`Set width to ${limitRepair.value} mm`:`Use ${limitRepair.value.toFixed(2)}${limitRepair.unit}`;notice.append(' ',fix);}
 if(!editError&&geometryError&&safeCornerLimit!==null&&project.enclosure.edge!=='sharp'&&project.enclosure.radius>safeCornerLimit){
  const fix=document.createElement('button');fix.dataset.action='fix-corner';fix.textContent=`Use ${safeCornerLimit.toFixed(2)} mm`;notice.append(' ',fix);
 }
 if(geometryError&&!editError)notice.append(' Red wireframe shows the requested enclosure; a solid cannot be built. Package export is disabled.');
 const conflicts=designConflicts(project);
 if(!editError&&conflicts.length){notice.append(' Red outlines mark conflicting features; preview omits those features. Package export is disabled.');for(const c of conflicts){const button=document.createElement('button');button.dataset.conflict=c.shape.id;button.dataset.face=c.face;button.textContent=`Select ${c.shape.name}`;notice.append(' ',button);}}
 document.querySelectorAll<HTMLButtonElement>('[data-action="package"]').forEach(b=>{b.disabled=!assembly||errs.length>0;});
}
function mirrorViewGeometry(el:Element){if(reflectedView(face,mirrorBottom))el.setAttribute('transform',`translate(${faceSize(project,face).w} 0) scale(-1 1)`);}
function renderCanvas(){
 const svg=$<SVGSVGElement>('#canvas'),size=faceSize(project,face),m=16,margins=faceMargins(project,face);
 const member=face==='bottom'&&selectedMember();
 const selectedGuides=face==='bottom'?guideShapes(member?shapes().filter(q=>q.group===member.group):picked()):[];
 const depth=selectedGuides.length?project.enclosure.plate:0;
 const exclusionPath=faceExclusionPath(project,face,outlineKernel,depth);
 svg.setAttribute('viewBox',`${-m} ${-m} ${size.w+2*m} ${size.h+2*m}`);
 svg.innerHTML=`<defs><pattern id="grid" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M 5 0 L 0 0 0 5" fill="none" stroke="#ccd6de" stroke-width="0.15"/></pattern></defs><rect x="0" y="0" width="${size.w}" height="${size.h}" rx="1.5" fill="#eef3f6" stroke="#607482" stroke-width="0.35"/><rect width="${size.w}" height="${size.h}" fill="url(#grid)"/><path class="exclusion-region" d="${exclusionPath}" fill="#bd9181" fill-opacity=".18" fill-rule="evenodd" stroke="#8c9eac" stroke-dasharray="1.2 1.5" stroke-width=".3" pointer-events="none"><title>Hardware exclusion zones</title></path><text class="face-label" x="${size.w/2}" y="-3" text-anchor="middle">${face==='control'||face==='bottom'?'BACK EDGE':'TOP EDGE'}</text><text class="face-label" x="${size.w/2}" y="${size.h+6}" text-anchor="middle">${face==='control'||face==='bottom'?'FRONT EDGE':'BOTTOM EDGE'}</text>${guideShapes(patternDisplayShapes()).map(q=>sharedGuideMarkup(q,size.h,outlineKernel,selected.has(q.id))).join('')}${patternDisplayShapes().filter(q=>q.kind!=='internal').map(q=>{const attrs=`data-id="${esc(q.id)}" class="cutout ${selected.has(q.id)?'selected':''}" fill="${selected.has(q.id)?'#f8c6b9':'#c4cfd7'}" stroke="${selected.has(q.id)?'#bd341a':'#4a5661'}" stroke-width="${selected.has(q.id)?0.8:0.4}"`;return q.kind==='circle'?`<circle ${attrs} cx="${q.x+q.w/2}" cy="${size.h-q.y-q.w/2}" r="${q.w/2}"><title>${esc(q.name)} · Ø${q.w} mm</title></circle>`:`<polygon ${attrs} points="${rectangleOutline(q).map(([x,y])=>`${x},${size.h-y}`).join(' ')}"><title>${esc(q.name)} · ${q.w} × ${q.h} mm</title></polygon>`;}).join('')}`;
 if(face==='bottom')svg.insertAdjacentHTML('beforeend',bottomScrewZones(project).map(c=>`<g pointer-events="none"><circle cx="${c.x}" cy="${size.h-c.y}" r="3.4" fill="none" stroke-opacity="${depth ? 0.45 : 1}" stroke="#8c9eac" stroke-width=".2"/><circle cx="${c.x}" cy="${size.h-c.y}" r="1.8" fill="#d8e1e7" stroke="#607482" stroke-width=".2"/><title>Bottom screw: Ø3.6 bore / Ø6.8 countersink</title></g>`).join(''));
 const invalidIds=new Set(designConflicts(project).filter(c=>c.face===face).map(c=>c.shape.id));
 for(const el of svg.querySelectorAll<SVGElement>('[data-id]'))if(invalidIds.has(el.dataset.id!)){el.classList.add('conflict');el.setAttribute('stroke','#df251b');el.setAttribute('fill',selected.has(el.dataset.id!)?'#f8c6b9':'#c4cfd7');el.setAttribute('stroke-width',selected.has(el.dataset.id!)?'0.9':'0.4');}
 for(const el of svg.querySelectorAll<SVGElement>('[data-guide-id]'))if(invalidIds.has(el.dataset.guideId!))el.classList.add('conflict');
 renderPatternPreview();
 const resizeShape=resizeState?.preview??picked()[0];
 if(picked().length===1&&resizeShape&&resizeShape.kind!=='internal'&&!resizeShape.group&&!resizeShape.componentId&&$('#pattern-dialog').hidden){
  const q=resizeShape,h=shapeHeight(q),r=3/Math.max(.1,svg.getScreenCTM()?.a??1);
  const corners:[[number,number],[number,number],[number,number],[number,number]]=[[q.x,q.y],[q.x+q.w,q.y],[q.x+q.w,q.y+h],[q.x,q.y+h]];
  svg.insertAdjacentHTML('beforeend',corners.map((point,i)=>{const [x,y]=q.kind==='circle'?point:rotatePoint(q,point);return `<g data-resize-corner="${i}" class="resize-handle" style="cursor:${(i%2)^(reflectedView(face,mirrorBottom)?1:0)?'nesw':'nwse'}-resize"><title>Drag to resize cutout</title><rect x="${x-r*2.5}" y="${size.h-y-r*2.5}" width="${r*5}" height="${r*5}" fill="transparent"/><rect x="${x-r}" y="${size.h-y-r}" width="${r*2}" height="${r*2}" fill="#eef3f6" stroke="#bd341a" stroke-width="${r/3}" pointer-events="none"/></g>`;}).join(''));
 }
 for(const el of svg.querySelectorAll(':scope > .cutout, :scope > .guide-outline, :scope > .boss-exclusion, :scope > .resize-handle'))mirrorViewGeometry(el);
 if($('#pattern-dialog').hidden){
 const items=resizeState?[resizeState.preview]:picked();
 if(items.length===1||isGroup(items)){
  const pos=selectionPosition(items,face,size.w,mirrorBottom),scale=1/Math.max(.1,Math.abs(svg.getScreenCTM()?.a??1));
  svg.insertAdjacentHTML('beforeend',`<g class="registration-marker" pointer-events="none" transform="translate(${pos.x} ${size.h-pos.y}) scale(${scale})"><path d="M-6 0H6M0 -6V6" stroke="white" stroke-width="3.5"/><path d="M-6 0H6M0 -6V6" stroke="#101418" stroke-width="1.5"/></g>`);
 }
 const edges=[['n',0,0,size.w,0],['s',0,size.h,size.w,size.h],['w',0,0,0,size.h],['e',size.w,0,size.w,size.h]] as const;
 svg.insertAdjacentHTML('beforeend',edges.map(([edge,x,y,x2,y2])=>`<line class="face-resize-edge" data-face-resize="${edge}" x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" style="cursor:${edge==='n'||edge==='s'?'ns':'ew'}-resize"><title>Drag to resize ${edge==='n'||edge==='s'?(face==='control'||face==='bottom'?'depth':face==='front'?'front height':'rear height'):'width'}</title></line>`).join(''));
 const r=7/Math.max(.1,Math.abs(svg.getScreenCTM()?.a??1));
 svg.insertAdjacentHTML('beforeend',([['nw',0,0],['ne',size.w,0],['sw',0,size.h],['se',size.w,size.h]] as const).map(([edge,x,y])=>`<rect data-face-resize="${edge}" class="face-resize-corner" x="${x-r}" y="${y-r}" width="${r*2}" height="${r*2}" style="cursor:${edge==='nw'||edge==='se'?'nwse':'nesw'}-resize"><title>Drag to resize enclosure</title></rect>`).join(''));
 }
 $('#canvas-size').textContent=`${size.w.toFixed(1)} × ${size.h.toFixed(1)} mm · ${shapes().length} ${shapes().length===1?'object':'objects'}${face==='bottom'?(mirrorBottom?' · Inside view':' · Outside view'):''}`;
}
function renderManufacturing(){
 const m=project.machining;let cam,chamfer,camError='';try{if(assembly&&!issues(project).length&&!geometryError){cam=makeToolpath(project,assembly.capOutline,assembly.screwCenters);chamfer=makeChamferToolpath(project,assembly.capOutline);}}catch(err){camError=err instanceof Error?err.message:String(err);}
 $('#manufacturing-wrap').innerHTML=`<div class="manufacturing-grid"><div class="setup-card"><div class="eyebrow">3-AXIS MILL</div><h2>FoxAlien Masuter</h2><p>Stock 60 W spindle · GRBL 1.1h</p><label class="wide-field">Flat end mill<select data-m="tool"><option value="1.5875" ${m.tool===1.5875?'selected':''}>1/16 inch · 1.5875 mm</option><option value="3.175" ${m.tool===3.175?'selected':''}>1/8 inch · 3.175 mm</option></select></label><div class="field-grid">${mfield('Feed','feed',m.feed,10,1000,10,'mm/min')}${mfield('Plunge','plunge',m.plunge,10,300,10,'mm/min')}${mfield('Stepdown','stepDown',m.stepDown,0.1,1,0.1)}${mfield('Safe Z','safeZ',m.safeZ,2,20,1)}${mfield('Spindle','rpm',m.rpm,1000,10000,100,'S')}${mfield('Through cut','through',m.through,0,0.5,0.1)}${mfield('Stock margin','stockMargin',m.stockMargin,5,30,1)}</div><h3>90° V-bit · cap chamfer</h3><div class="field-grid">${mfield('Cutting diameter','vBitDiameter',m.vBitDiameter??6.35,1,50,.01)}${mfield('Tip diameter','vBitTip',m.vBitTip??0,0,10,.01)}</div><p class="hint">Machines cap outside-edge chamfers and countersunk screw holes. Run end-cap-chamfer.nc first, then change to the flat end mill and re-probe Z on uncut stock top. Keep G54 XY and stock fixed. Feed, plunge and stepdown settings apply to both tools. Filleted outside edges are not machined by this program.</p>${camError?`<p class="error">${esc(camError)}</p>`:''}<div class="setup-note"><strong>Double-sided tape setup</strong><p>One cap per setup, outside face up. G54 XY zero: lower-left stock corner. Z zero: top of wood. Repeat for the second cap.</p><p>Feeds are provisional. Verify spindle scaling, work offset and tool clearance; simulate and air-cut before machining. Clamp fixtures are not supported yet.</p></div></div><div><div class="toolpath-card"><div class="eyebrow">END-CAP TOOLPATH · TOP VIEW</div>${cam?`<svg viewBox="-3 -3 ${cam.width+6} ${cam.height+6}" role="img" aria-label="End cap milling toolpath"><g transform="translate(0 ${cam.height}) scale(1 -1)"><rect width="${cam.width}" height="${cam.height}" fill="#e8ddc4" stroke="#ad9b7b" stroke-width="0.3"/>${[...cam.paths,...(chamfer?.paths??[])].map(path=>`<polyline points="${path.map(q=>q.join(',')).join(' ')}" fill="none" stroke="#36414b" stroke-width="0.18"/>`).join('')}<circle r="1.2" fill="#f04424"/></g></svg><p>Minimum stock: ${cam.width.toFixed(1)} × ${cam.height.toFixed(1)} × ${project.enclosure.woodThickness} mm</p><p class="hint">Lines show cutter-center paths. ${chamfer?'V-bit chamfer first; then change tools. ':''}Flat end mill: head recesses → clearance holes → outside contour.</p>`:'<p>Resolve geometry errors to preview the toolpath.</p>'}</div><div class="setup-card"><div class="eyebrow">FDM PRINTING</div><h2>Bambu P1S</h2><p>Configured usable volume: 250 × 250 × 250 mm.</p><p>${assembly?'Control-surface-down shell: '+assembly.printBounds.map(n=>n.toFixed(1)).join(' × ')+' mm':'Calculating print envelope…'}</p>${assembly?.printBounds.some(n=>n>250)?'<p class="error">Shell exceeds the printer envelope. Reduce case size before exporting.</p>':''}<p class="hint">The package includes enclosure, bottom plate, left cap and right cap STLs, plus end-cap G-code. Print the enclosure top down. Straight 45° gussets support the local end screw supports. Inspect rear openings, small horizontal bores and outer edge details in the slicer; these may still need bridging or local support. Caps export flat with screw-head recesses upward. Cap thickness uses the wood thickness setting.</p></div></div></div>`;
}
function addShape(kind:'rect'|'circle'){
 const q:Shape={id:uid(),kind,x:20,y:20,w:kind==='circle'?7:20,h:kind==='circle'?7:8,name:kind==='circle'?'Circle cutout':'Rectangle cutout'};
 change(()=>{shapes().push(q);selected=new Set([q.id]);});
}
function selectedMember(){
 const ps=picked();
 return ps.length===1&&memberClick(shapes(),selected,ps[0].id)?ps[0]:undefined;
}
function returnToGroup(){
 const member=selectedMember();
 if(member){select(member.id);render();}
}
function expandMember(){
 const member=selectedMember();
 if(member)select(member.id);
}
function select(id:string,extend=false){if(extend)expandMember();const q=shapes().find(x=>x.id===id);if(!q)return;const ids=q.group?shapes().filter(x=>x.group===q.group).map(x=>x.id):[id];if(!extend)selected.clear();const remove=extend&&selected.has(id);ids.forEach(x=>remove?selected.delete(x):selected.add(x));}
const duplicate=duplicateShapes;
function insertCopies(copy:Shape[],component?:Component){if(component&&!project.components.some(c=>c.id===component.id)&&project.components.length>=100)return toast('Maximum 100 components per project.');change(()=>{if(component){const i=project.components.findIndex(c=>c.id===component.id);if(i<0)project.components.push(clone(component));else project.components[i]=clone(component);}for(const q of copy)shapes().push(q);selected=new Set(copy.map(q=>q.id));});}
let patternCenterClick=false,patternSource:Shape[]=[];
let patternSourceDrag:null|{pointerId:number;x:number;y:number;items:Shape[]}=null;
function patternDisplayShapes(){
 return shapes().map(q=>{
  if(resizeState?.preview.id===q.id)return resizeState.preview;
  const moved=patternSource.find(d=>d.id===q.id);
  return moved?{...q,x:moved.x,y:moved.y}:q;
 });
}
function circularPatternActive(){return !$('#pattern-dialog').hidden&&$('#pattern-dialog').dataset.kind==='circular';}
let patternCenterDrag:null|{pointerId:number;dx:number;dy:number;x:number;y:number}=null;
function inRange(input:HTMLInputElement|HTMLSelectElement,value=Number(input.value)){
 if(!(input instanceof HTMLInputElement)||!input.hasAttribute('data-numeric'))return input.checkValidity();
 return Number.isFinite(value)&&(!input.min||value>=Number(input.min))&&(!input.max||value<=Number(input.max));
}
// Circular center fields use displayed X in the mirrored Bottom view.
function patternX(x:number){return insideBottom()?faceSize(project,face).w-x:x;}
function patternPoint(ev:PointerEvent){const p=svgPoint(ev);return {x:patternX(p.x),y:p.y};}
function readPatternOptions(){
  const val=(id:string)=>{const el=$<HTMLInputElement>('#'+id);const value=arithmetic(el.value);if(!inRange(el,value))throw Error('Enter valid pattern values.');return value;};
  const kind=$('#pattern-dialog').dataset.kind;
  return kind==='rectangular'?{kind:'rectangular' as const,columns:val('columns'),rows:val('rows'),dx:val('pitch-x'),dy:val('pitch-y')}:{kind:'circular' as const,count:val('pattern-count'),centerX:patternX(val('pattern-x')),centerY:val('pattern-y'),angle:val('pattern-angle')};
}
function renderPatternPreview(){
 $('#pattern-preview')?.remove();const dialog=$('#pattern-dialog');if(dialog.hidden)return;
 const h=faceSize(project,face).h;let markup='';
 try{const options=readPatternOptions();
 if(options.kind==='circular'){const {centerX:x,centerY:y}=options;markup+=`<g data-pattern-center pointer-events="all"><circle cx="${x}" cy="${h-y}" r="3" fill="transparent" stroke="none"/><path class="pattern-center" d="M ${x-2} ${h-y} h 4 M ${x} ${h-y-2} v 4"/><title>Drag pattern center</title></g>`;}
 const copies=patternOnFace(patternSource,options,project,face,mirrorBottom);for(const q of copies){if(q.kind==='internal')continue;markup+=q.kind==='circle'?`<circle cx="${q.x+q.w/2}" cy="${h-q.y-q.w/2}" r="${q.w/2}"/>`:`<polygon points="${rectangleOutline(q).map(([x,y])=>`${x},${h-y}`).join(' ')}"/>`;}for(const guide of guideShapes(copies))markup+=guideMarkup(guide,h);
 $('#pattern-error').hidden=true;$<HTMLButtonElement>('[data-action="pattern-apply"]').disabled=false;
 }catch(error){$('#pattern-error').textContent=error instanceof Error?error.message:String(error);$('#pattern-error').hidden=false;$<HTMLButtonElement>('[data-action="pattern-apply"]').disabled=true;}
 const group=document.createElementNS('http://www.w3.org/2000/svg','g');group.id='pattern-preview';group.setAttribute('pointer-events','none');group.innerHTML=markup;mirrorViewGeometry(group);$('#canvas').append(group);
}
app.addEventListener('input',event=>{if((event.target as HTMLElement).closest('#pattern-dialog'))renderPatternPreview();});
function endPatternSourceDrag(restore=false){if(!patternSourceDrag)return;const state=patternSourceDrag;patternSourceDrag=null;const canvas=$<SVGSVGElement>('#canvas');if(canvas.hasPointerCapture(state.pointerId))canvas.releasePointerCapture(state.pointerId);canvas.classList.remove('drag-pattern-source');if(restore){patternSource=state.items;renderCanvas();}}
function endPatternCenterDrag(restore=false){
 if(!patternCenterDrag)return;const state=patternCenterDrag;patternCenterDrag=null;
 const canvas=$<SVGSVGElement>('#canvas');if(canvas.hasPointerCapture(state.pointerId))canvas.releasePointerCapture(state.pointerId);canvas.classList.remove('drag-pattern-center');
 if(restore){$<HTMLInputElement>('#pattern-x').value=String(state.x);$<HTMLInputElement>('#pattern-y').value=String(state.y);renderPatternPreview();}
}
function positionPattern(){positionDialog('#pattern-dialog','pattern');}
window.addEventListener('resize',()=>{if(!$('#pattern-dialog').hidden)positionPattern();if(!$('#align-dialog').hidden)positionDialog('#align-dialog','align-menu');});
function closePattern(focus=true){endPatternSourceDrag();endPatternCenterDrag();$('#canvas').classList.remove('pick-center');$('#pattern-dialog').style.visibility='';const dialog=$('#pattern-dialog');if(dialog.hidden)return;dialog.hidden=true;patternSource=[];$('#canvas').classList.remove('pattern-active');renderCanvas();$('[data-action="pattern"]').setAttribute('aria-expanded','false');if(focus)$<HTMLButtonElement>('[data-action="pattern"]').focus({preventScroll:true});}
function openPattern(){
 closeAlign(); if(!picked().length)return;patternSource=detachedSelection(picked());$('#canvas').classList.add('pattern-active');const size=faceSize(project,face),dialog=$('#pattern-dialog');
 const input=(label:string,id:string,value:number,min:number,max?:number)=>`<label class="field">${label}<input id="${id}" type="text" data-numeric autocomplete="off" spellcheck="false" title="Enter a number or expression, e.g. 6+(17/2)" step="any" value="${value}" min="${min}" ${max===undefined?'':`max="${max}"`}></label>`;
 dialog.innerHTML=`<div class="pattern-heading"><h3>Pattern</h3><button class="icon-button" data-action="pattern-rectangular" title="Rectangular pattern" aria-label="Rectangular pattern" aria-pressed="true"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="6" width="16" height="12" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></button><button class="icon-button" data-action="pattern-circular" title="Circular pattern" aria-label="Circular pattern" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></button></div><div id="pattern-rect" class="field-grid">${input('Columns','columns',4,1)}${input('Rows','rows',1,1)}${input('Column pitch (mm)','pitch-x',25,.001,500)}${input('Row pitch (mm)','pitch-y',25,.001,500)}</div><div id="pattern-circle" hidden><div class="field-grid">${input('Instances','pattern-count',6,2)}${input('Sweep angle (°)','pattern-angle',360,-360,360)}</div><div class="pattern-center-fields">${input('Center X (mm)','pattern-x',size.w/2,0,1000)}${input('Center Y (mm)','pattern-y',size.h/2,0,1000)}<button id="pattern-pick" class="icon-button pick-center-button" data-action="pattern-pick-center" title="Pick center on canvas" aria-label="Pick center on canvas"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="3" width="12" height="18" rx="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M12 3v7" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></button></div><p class="hint">Click field or drag cross to set center. Copies stay upright.</p></div><p class="hint">Counts include the original.</p><p id="pattern-error" class="hint error" role="status" hidden></p><div class="button-row"><button data-action="pattern-cancel">Cancel</button><button data-action="pattern-apply" class="primary">Apply</button></div>`;
 dialog.dataset.kind='rectangular';dialog.hidden=false;positionPattern();renderPatternPreview();$('[data-action="pattern"]').setAttribute('aria-expanded','true');$<HTMLButtonElement>('[data-action="pattern-rectangular"]').focus({preventScroll:true});
}
async function action(name:string){
 try{
 if(name.startsWith('register-')){
  const point=referencePoints.find(p=>'register-'+p===name),items=picked();
  if(point&&point!==registration(items))change(()=>setRegistration(items,point));
  return;
 }
 if(name==='mirror-bottom'&&tab==='bottom'){
  mirrorBottom=!mirrorBottom;
  try{localStorage.setItem('case-builder-bottom-mirror',String(mirrorBottom));}catch{/* Session only. */}
  render();$('#canvas').focus({preventScroll:true});return;
 }
 if(name==='export-menu'){
  if(!exportDialog.hidden){closeExport(true);return;}
  $('#export-title').textContent='Export '+faceTitles[face];
  updatePrintInfo();exportDialog.hidden=false;positionExport();exportButton.setAttribute('aria-expanded','true');exportDialog.querySelector('button')?.focus();return;
 }
 if(['svg','dxf','pdf','print','package'].includes(name))closeExport(true);
 if(name==='print')return printFace(project,face,exportPaper(),outlineKernel??await wasmPromise,toast,mirrorBottom);
 if(name==='spacemouse'&&preview){if(preview.spaceMouse.state==='idle')await preview.spaceMouse.connect();else preview.spaceMouse.disconnect();return;}
 if((name==='rotate-left'||name==='rotate-right')&&selected.size)change(()=>rotateOnFace(picked(),name==='rotate-left'?90:-90,face,mirrorBottom));
 if(name==='align-menu'){if($('#align-dialog').hidden)openAlign();else closeAlign(true);return;}
 if(/^(align|distribute|center)-(horizontal|vertical|left|right|top|bottom)$/.test(name)&&selected.size){change(()=>arrangeOnFace(picked(),name,project,face,mirrorBottom));$<HTMLButtonElement>('[data-action="align-menu"]').focus();}
 if(name==='fix-limit'&&limitRepair){
  const repair=limitRepair,candidate=clone(project);
  if(repair.key==='width'){change(()=>project.enclosure.width=repair.value);return;}
  Object.assign(candidate.enclosure,repair.pending,{[repair.key]:repair.value});
  const limit=candidate.enclosure.edge==='sharp'?null:maximumSafeCornerSize(await wasmPromise,candidate);
  if(limit!==null&&candidate.enclosure.radius>limit){
   const pending={...repair.pending,[repair.key]:repair.value};
   editError=`To use ${repair.key==='height'?'rear height':repair.key==='angle'?'total angle':'corner size'} ${repair.value.toFixed(2)}${repair.unit}, Corner size must also be ${limit.toFixed(2)} mm or smaller. Use this correction to apply both values.`;
   limitRepair={key:'radius',value:limit,unit:' mm',pending};renderStatus();return;
  }
  const errors=issues(candidate);if(errors.length){editError=errors.join(' ');limitRepair=null;renderStatus();return;}
  try{buildAssembly(await wasmPromise,candidate);}catch(err){editError=err instanceof Error?err.message:String(err);limitRepair=null;renderStatus();return;}
  change(()=>Object.assign(project.enclosure,repair.pending,{[repair.key]:repair.value}));return;
 }
 if(name==='fix-corner'&&safeCornerLimit!==null){change(()=>project.enclosure.radius=safeCornerLimit!);return;}
 if(name==='extrusion'){showExtrusion=!showExtrusion;if(assembly)preview?.set(assembly,project,exploded,showPlate,showEndCaps,showExtrusion);$('[data-action="extrusion"]').textContent=showExtrusion?'Hide enclosure':'Show enclosure';}
 if(name==='end-caps'){showEndCaps=!showEndCaps;if(assembly)preview?.set(assembly,project,exploded,showPlate,showEndCaps,showExtrusion);$('[data-action="end-caps"]').textContent=showEndCaps?'Hide end caps':'Show end caps';}
 if(name==='plate'){showPlate=!showPlate;if(assembly)preview?.set(assembly,project,exploded,showPlate,showEndCaps,showExtrusion);$('[data-action="plate"]').textContent=showPlate?'Hide plate':'Show plate';}
 if(name==='add-rect')addShape('rect');
 if(name==='add-circle')addShape('circle');
 if(name==='add-internal')change(()=>{
  const q=internalFeature(project,face);
  shapes().push(q);selected=new Set([q.id]);
 });
 if(name==='save'||name==='package')commitProjectName();
 if(name==='save')download(JSON.stringify(project,null,2),projectFileStem(project.name)+'.json','application/json');
 if(name==='open')$<HTMLInputElement>('#import-file').click();
 if(name==='new'&&confirm('Start a new project? Download the current project first if you want to keep it.')){change(()=>{project=newProject();selected.clear();});$<HTMLInputElement>('#project-name').value=project.name;}
 if(name==='package'){if(!assembly||issues(project).length||geometryError)throw Error('Resolve design conflicts before exporting.');download(exportPackage(project,assembly),projectFileStem(project.name)+'.zip','application/zip');toast('Package exported: shell, plate and both cap STLs, end-cap G-code, layouts and project JSON.');}
 if(['svg','dxf','pdf'].includes(name)){
  const f=face,file=projectFileStem(project.name)+'_'+faceTitles[f];
  if(name==='pdf')download(layoutPDF(project,[f],exportPaper(),outlineKernel??await wasmPromise,mirrorBottom),file+(insideBottom()?'_Inside':'')+'.pdf','application/pdf');
  if(name==='svg')download(layoutSVG(project,f),f+'.svg','image/svg+xml');
  if(name==='dxf')download(layoutDXF(project,f),f+'.dxf','application/dxf');
 }
 if(name==='copy'){clipboard=detachedSelection(picked());clipboardFace=face;toast(`${clipboard.length} ${clipboard.length===1?'object':'objects'} copied.`);renderInspector();}
 if(name==='paste'){if(!clipboard.length)return toast('Copy a selection first.');insertCopies(pasteSelection(clipboard,clipboardFace,face,project));}
 if(name==='select-group')return returnToGroup();
 if(name==='delete'&&selected.size)change(()=>{project.layouts[face]=deleteSelection(shapes(),selected);selected.clear();});
 if(name==='group'&&selected.size>1)change(()=>{groupSelection(picked(),true);});
 if(name==='ungroup'&&selected.size&&!selectedMember())change(()=>{groupSelection(picked(),false);});
 if(name==='save-component'){if(picked().some(q=>q.groupGuide)&&selectionUnits(picked()).length>1)return toast('Save the group with its shared outline separately.');const name=$<HTMLInputElement>('#component-name').value.trim();if(!name)return toast('Enter a name for the component.');if(project.components.length>=100)return toast('Maximum 100 components per project.');const ps=detachedSelection(picked());if(!isGroup(ps))ps.forEach(q=>delete q.groupReferencePoint);const x=Math.min(...ps.map(q=>q.x)),y=Math.min(...ps.map(q=>q.y));change(()=>project.components.push({id:uid(),name,shapes:ps.map(q=>({...clone(q),x:q.x-x,y:q.y-y}))}));toast('Component saved with this project.');}
 if(name==='pattern')openPattern();
 if(name==='pattern-rectangular'||name==='pattern-circular'){const circular=name==='pattern-circular';$('#pattern-dialog').dataset.kind=circular?'circular':'rectangular';$('#pattern-rect').hidden=circular;$('#pattern-circle').hidden=!circular;$('#pattern-pick').hidden=!circular;$('#canvas').classList.toggle('pick-center',circular);for(const kind of ['rectangular','circular'])$(`[data-action="pattern-${kind}"]`).setAttribute('aria-pressed',String($('#pattern-dialog').dataset.kind===kind));positionPattern();renderPatternPreview();}
 if(name==='pattern-pick-center')toast('Click the field to set the center, or drag the center cross.');

 if(name==='pattern-cancel')closePattern();
 if(name==='pattern-apply'){
  const opts=readPatternOptions();
  const copies=patternOnFace(patternSource,opts,project,face,mirrorBottom),originals=clone(patternSource),member=selectedMember();change(()=>{for(const q of originals){const target=shapes().find(s=>s.id===q.id);if(target){target.x=q.x;target.y=q.y;}}for(const q of copies)shapes().push(q);selected=new Set((member?copies:[...originals,...copies]).map(q=>q.id));});closePattern();$<HTMLButtonElement>('[data-action="pattern"]').focus({preventScroll:true});
 }
 if(name==='undo'&&undo.length){redo.push(clone(project));project=undo.pop()!;selected.clear();persist();render();queueGeometry();$<HTMLInputElement>('#project-name').value=project.name;}
 if(name==='redo'&&redo.length){undo.push(clone(project));project=redo.pop()!;selected.clear();persist();render();queueGeometry();$<HTMLInputElement>('#project-name').value=project.name;}
 if(name==='explode'){exploded=!exploded;if(assembly)preview?.set(assembly,project,exploded,showPlate,showEndCaps,showExtrusion);$('[data-action="explode"]').textContent=exploded?'Assembled view':'Exploded view';}
 if(name==='fit3d')preview?.fit(project);
 if(name==='fit')renderCanvas();
 }catch(err){toast(err instanceof Error?err.message:String(err));}
}
app.addEventListener('click',event=>{
 if(patternCenterClick){patternCenterClick=false;if((event.target as Element).closest('#canvas'))return;}
 if(circularPatternActive()&&(event.target as Element).closest('#canvas'))return;
 if(!$('#pattern-dialog').hidden&&!(event.target as HTMLElement).closest('#pattern-dialog,[data-action="pattern"]'))closePattern(false);
 if(!$('#align-dialog').hidden&&!(event.target as Element).closest('#align-dialog,[data-action="align-menu"]'))closeAlign();
 const t=(event.target as HTMLElement).closest<HTMLElement>('button');if(!t)return;
 if(t.dataset.conflict){face=t.dataset.face as Face;tab=face;select(t.dataset.conflict);render();return;}
 if(t.dataset.action)void action(t.dataset.action);
 if(t.dataset.tab){tab=t.dataset.tab;if(tab==='control'||tab==='back'||tab==='front'||tab==='bottom'){face=tab;selected.clear();}render();}
 if(t.dataset.select){
  const id=t.dataset.select,extend=(event as MouseEvent).shiftKey;
  if(!extend&&memberClick(shapes(),selected,id))selected=new Set([id]);
  else select(id,extend);
  render();
 }
 if(t.dataset.component){const c=componentLibrary(project).find(c=>c.id===t.dataset.component);if(c){if(tab!=='control'&&tab!=='back'&&tab!=='front'&&tab!=='bottom'){tab=face;render();}const copies=duplicate(c.shapes,20,20),group=uid();copies.forEach(q=>{q.group=group;q.componentId=c.id;});insertCopies(copies,c);}}
});
// Commit before moving focus: change handlers replace the inspector synchronously.
app.addEventListener('keydown',event=>{
 if(event.key==='Enter'&&!event.isComposing&&event.target instanceof HTMLInputElement&&event.target.hasAttribute('data-numeric')){
  event.preventDefault();event.target.blur();return;
 }
 if(event.key!=='Tab'||!(event.target instanceof HTMLElement)||!event.target.closest('#right-panel'))return;
 const controls=inspectorControls(),i=controls.indexOf(event.target),next=controls[i+(event.shiftKey?-1:1)];if(i<0||!next)return;
 const key=focusKey(next);event.preventDefault();
 // Blur fires the native change before focus moves. A synthetic change here
 // would record a second undo entry when the inspector re-renders.
 event.target.blur();
 inspectorControls().find(el=>focusKey(el)===key)?.focus();
});
app.addEventListener('change',async event=>{
 const t=event.target as HTMLInputElement|HTMLSelectElement;
 try{
 if(t.hasAttribute('data-numeric')){
  if(t.closest('#pattern-dialog')){
   try{t.value=String(arithmetic(t.value));}catch{ /* Show the preview error until corrected. */ }
   renderPatternPreview();return;
  }
  t.value=t.value.trim()?String(arithmetic(t.value)):'';
 }
 if(t.id==='project-name')commitProjectName();
 if(t.id==='opening-edge')change(()=>{const q=picked()[0];q.edgeTreatment={style:t.value as 'none'|'chamfer'|'fillet',side:q.edgeTreatment?.side??'internal'};});
 if(t.id==='edge-diameter'){if(t.value.trim()&&(!inRange(t)||Number(t.value)<=picked()[0].w))throw Error('Face opening diameter must exceed the bore diameter and fit within the wall thickness.');change(()=>{const edge=picked()[0].edgeTreatment!;if(t.value.trim())edge.diameter=Number(t.value);else delete edge.diameter;});}
 if(t.id==='opening-edge-side')change(()=>{picked()[0].edgeTreatment!.side=t.value as 'internal'|'external';});
 if(t.id==='shape-name')change(()=>picked()[0].name=t.value.slice(0,100));
 if(t.id==='guide-enabled')change(()=>{const items=picked(),q=guideTarget(items),owner=items.find(x=>x.groupGuide)??items[0];
 const boxes=items.length>1?items.filter(m=>m.guide).map(guideBounds):[];
 const cx=q.x+q.w/2,cy=q.y+shapeHeight(q)/2;
 const width=Math.max(q.w,...boxes.map(b=>2*Math.max(cx-b.x,b.x+b.w-cx)));
 const height=Math.max(shapeHeight(q),...boxes.map(b=>2*Math.max(cy-b.y,b.y+b.h-cy)));
 const guide={innerWidth:Math.min(500,+(width+2).toFixed(9)),innerHeight:Math.min(500,+(height+2).toFixed(9)),wall:1,height:2,offsetX:0,offsetY:0};
 if(items.length>1){if((t as HTMLInputElement).checked)owner.groupGuide={rotation:0,guide};else delete owner.groupGuide;}
 else if((t as HTMLInputElement).checked)q.guide=guide;else delete q.guide;});
 if(t.dataset.guide){if(!t.value.trim()||!inRange(t))throw Error('Enter a guide dimension within the displayed limits.');change(()=>{const key=t.dataset.guide as 'innerWidth'|'innerHeight'|'wall'|'offsetX'|'offsetY';const q=guideTarget();const update=()=>{q.guide![key]=Number(t.value);syncFeatureFrame(q);};
 if(q.kind==='internal'&&(key==='innerWidth'||key==='innerHeight'))resizeSelection(update);else update();});}
 if(t.id==='fence-enabled')change(()=>{guideTarget().guide!.fence=(t as HTMLInputElement).checked;});
 if(t.id==='outline-distance'){if(!t.value.trim()&&guideTarget().kind==='internal')throw Error('Enter the distance from the outside face.');if(t.value.trim()&&!inRange(t))throw Error('Distance from face must be 0.2–100 mm.');change(()=>{const g=guideTarget().guide!;if(t.value.trim()){
    g.distanceFromFace=Number(t.value);
    if(guideTarget().kind==='internal'&&g.outline?.kind==='posts'){
     const error=postsError(g,guideTarget());if(error)throw Error(error);
    }
   }else delete g.distanceFromFace;});}
 if(t.id==='outline-kind')change(()=>resizeSelection(()=>{const q=guideTarget(),g=q.guide!;if(picked().length>1&&t.value==='circle')g.innerWidth=Math.min(500,+Math.hypot(g.innerWidth,g.innerHeight).toFixed(9));if(t.value==='posts'){if(q.kind==='internal'&&g.distanceFromFace!<1)throw Error('Set distance from face to at least 1 mm for a blind pilot.');g.distanceFromFace??=Math.max(1,faceThickness(project,face)+g.height);g.offsetX=0;g.offsetY=0;g.fence=false;}g.outline={kind:t.value as 'rect'|'circle'|'polygon'|'posts',...(t.value==='posts'?{posts:[{x:0,y:0,diameter:q.kind==='internal'||picked().length>1?6:Math.min(50,Math.max(6,q.w+2)),bore:q.kind==='circle'?Math.min(49,q.w):2.5,boreDepth:q.kind==='circle'?g.distanceFromFace!:Math.max(.2,g.distanceFromFace!-.8)}]}:{}),...(t.value==='polygon'?{points:[[-g.innerWidth/2,-g.innerHeight/2],[g.innerWidth/2,-g.innerHeight/2],[g.innerWidth/2,g.innerHeight/2],[-g.innerWidth/2,g.innerHeight/2]] as [number,number][]}:{} )};syncFeatureFrame(q);}));
 if(t.dataset.selectionSize){if(!t.value.trim())throw Error('Enter a cutout dimension.');change(()=>resizeSelection(()=>setSelectionDimension(picked(),t.dataset.selectionSize as 'w'|'h',Number(t.value))));}
 if(t.id==='selection-rotation'){if(!t.value.trim()||!Number.isFinite(Number(t.value)))throw Error('Enter a rotation in degrees.');change(()=>setSelectionRotation(picked(),Number(t.value)));}
 if(t.id==='outline-posts'){const posts=t.value.trim().split(/\n+/).map(line=>{const a=line.split(',').map(arithmetic);if(a.length!==5&&a.length!==6)throw Error('Each post needs five values, optionally followed by flat wall thickness.');const [x,y,diameter,bore,boreDepth,flatWall]=a;return {x,y,diameter,bore,boreDepth,...(flatWall===undefined?{}:{flatWall})};});const g=guideTarget().guide!;const error=postsError({...g,outline:{kind:'posts',posts}},guideTarget());if(error)throw Error(error);change(()=>{g.outline={kind:'posts',posts};});}
 if(t.id==='outline-points'){const points=t.value.trim().split(/\n+/).map(line=>line.split(',').map(arithmetic) as [number,number]);const error=polygonError(points);if(error)throw Error(error);change(()=>{guideTarget().guide!.outline={kind:'polygon',points};});}
 if(t.hasAttribute('data-corner'))change(()=>{const q=picked()[0];q.corner=t.value as Shape['corner'];q.radius??=Math.min(1,q.w/2,q.h/2);});
 if(t.dataset.shape){
  const key=t.dataset.shape,value=Number(t.value);
  if(!t.value.trim()||!inRange(t))throw Error('Enter a valid cutout dimension.');
  change(()=>{
   const items=picked();
   if(key==='x'||key==='y')return setSelectionPosition(items,face,faceSize(project,face).w,{[key]:value},mirrorBottom);
   const q=items[0];
   if(key==='w'||key==='h')return resizeSelection(()=>setSelectionDimension(items,key,value));
   if(key==='radius'||key==='taper')q[key]=value;
  });
 }
 if(t.dataset.e||t.dataset.m){if(!t.value.trim()||!inRange(t)){
  if(t.dataset.e==='width'&&t.value.trim()&&Number.isFinite(Number(t.value))){const input=t as HTMLInputElement,min=Number(input.min),max=Number(input.max),below=Number(t.value)<min;throw new LimitError(`Width must be ${below?'at least':'at most'} ${below?min:max} mm.`,{key:'width',value:below?min:max,unit:' mm'});}
  throw Error('Enter a value within the displayed limits.');
 }const key=t.dataset.e??t.dataset.m!,v=['capSameAsCase','capCountersunk'].includes(key)?(t as HTMLInputElement).checked:['edge','capEdge','color','wood'].includes(key)?t.value:Number(t.value);change(()=>{if(key==='capSameAsCase'&&v===false){project.enclosure.capEdge??=project.enclosure.edge;project.enclosure.capRadius??=project.enclosure.radius;}const obj=t.dataset.e?project.enclosure:project.machining;(obj as unknown as Record<string,unknown>)[key]=v;});}
 }catch(err){editError=err instanceof Error?err.message:String(err);limitRepair=err instanceof LimitError?err.repair:null;$('#toast').classList.remove('show');render();}
});
$<HTMLInputElement>('#import-file').addEventListener('change',async event=>{const input=event.target as HTMLInputElement,f=input.files?.[0];if(!f)return;try{if(f.size>PROJECT_BYTES)throw Error('Project file exceeds 2 MB.');const p=parseProject(await f.text());if(confirm('Replace the current design with this project?')){change(()=>{project=p;selected.clear();startup='';});$<HTMLInputElement>('#project-name').value=project.name;toast('Project loaded, including custom components.');}}catch(err){toast(err instanceof Error?err.message:String(err));}input.value='';});
function svgPoint(event:PointerEvent){const svg=$<SVGSVGElement>('#canvas'),p=svg.createSVGPoint();p.x=event.clientX;p.y=event.clientY;const v=p.matrixTransform(svg.getScreenCTM()!.inverse());return {x:faceViewX(face,faceSize(project,face).w,v.x,mirrorBottom),y:faceSize(project,face).h-v.y};}
let faceResize:null|{pointerId:number;edge:string;startX:number;startY:number;inverse:DOMMatrix;source:Project['enclosure'];preview:ReturnType<typeof resizeFaceDimensions>}=null;
function finishFaceResize(cancel=false){
 const state=faceResize;if(!state)return;faceResize=null;
 const svg=$<SVGSVGElement>('#canvas');if(svg.hasPointerCapture(state.pointerId))svg.releasePointerCapture(state.pointerId);
 const {width,depth,height}=state.preview;
 if(!cancel&&(width!==state.source.width||depth!==state.source.depth||height!==state.source.height))change(()=>Object.assign(project.enclosure,{width,depth,height}));
 else render();
}
let resizeState:null|{pointerId:number;corner:number;source:Shape;preview:Shape}=null;
function finishResize(cancel=false){
 const state=resizeState;if(!state)return;resizeState=null;
 const svg=$<SVGSVGElement>('#canvas');if(svg.hasPointerCapture(state.pointerId))svg.releasePointerCapture(state.pointerId);
 if(!cancel&&JSON.stringify(state.source)!==JSON.stringify(state.preview))change(()=>{const q=shapes().find(q=>q.id===state.source.id);if(q)Object.assign(q,state.preview);});
 else render();
}
let drag:null|{x:number;y:number;items:Shape[];moved:boolean;memberId?:string}=null;
let marquee:null|{x:number;y:number;initial:Set<string>;moved:boolean;clientX:number;clientY:number}=null;
$('#canvas').addEventListener('pointerdown',event=>{
 const ev=event as PointerEvent;if(ev.button!==0)return;
 const edge=(ev.target as Element).closest<SVGElement>('[data-face-resize]')?.dataset.faceResize;
 if(edge&&$('#pattern-dialog').hidden){
 (document.activeElement as HTMLElement)?.blur();const svg=$<SVGSVGElement>('#canvas'),inverse=svg.getScreenCTM()!.inverse(),p=new DOMPoint(ev.clientX,ev.clientY).matrixTransform(inverse),source=clone(project.enclosure);
 faceResize={pointerId:ev.pointerId,edge,startX:p.x,startY:p.y,inverse,source,preview:resizeFaceDimensions(source,face,edge,0,0)};
 svg.setPointerCapture(ev.pointerId);ev.preventDefault();return;
 }
 const handle=(ev.target as Element).closest<SVGElement>('[data-resize-corner]');
 if(handle&&picked().length===1){const q=picked()[0];if(!q.group&&!q.componentId){(document.activeElement as HTMLElement)?.blur();resizeState={pointerId:ev.pointerId,corner:Number(handle.dataset.resizeCorner),source:clone(q),preview:clone(q)};$<SVGSVGElement>('#canvas').setPointerCapture(ev.pointerId);ev.preventDefault();return;}}
 const sourceTarget=(ev.target as Element).closest<SVGElement>('[data-id]');
 if(!$('#pattern-dialog').hidden&&sourceTarget&&patternSource.some(q=>q.id===sourceTarget.dataset.id)){const p=svgPoint(ev);patternSourceDrag={pointerId:ev.pointerId,x:p.x,y:p.y,items:clone(patternSource)};patternCenterClick=true;$<SVGSVGElement>('#canvas').setPointerCapture(ev.pointerId);$('#canvas').classList.add('drag-pattern-source');ev.preventDefault();return;}

 if(circularPatternActive()&&(ev.target as Element).closest('[data-pattern-center]')){const p=patternPoint(ev),x=arithmetic($<HTMLInputElement>('#pattern-x').value),y=arithmetic($<HTMLInputElement>('#pattern-y').value);patternCenterDrag={pointerId:ev.pointerId,dx:x-p.x,dy:y-p.y,x,y};patternCenterClick=true;$<SVGSVGElement>('#canvas').setPointerCapture(ev.pointerId);$('#canvas').classList.add('drag-pattern-center');ev.preventDefault();return;}

 if(circularPatternActive()){const p=patternPoint(ev),size=faceSize(project,face);if(p.x<0||p.y<0||p.x>size.w||p.y>size.h)return;for(const axis of ['x','y'] as const)$<HTMLInputElement>('#pattern-'+axis).value=String(Number(p[axis].toFixed(4)));patternCenterClick=true;renderPatternPreview();ev.preventDefault();return;}const t=(ev.target as Element).closest<SVGElement>('[data-id]'),p=svgPoint(ev);
 (document.activeElement as HTMLElement)?.blur();
 if(!t){if(ev.shiftKey)expandMember();marquee={x:p.x,y:p.y,initial:ev.shiftKey?new Set(selected):new Set(),moved:false,clientX:ev.clientX,clientY:ev.clientY};if(!ev.shiftKey)selected.clear();renderInspector();renderCanvas();renderToolbar();ev.preventDefault();return;}
 const id=t.dataset.id!;
 const memberId=!ev.shiftKey&&memberClick(shapes(),selected,id)?id:undefined;
 if(memberId&&selected.size===1)selected=new Set([id]);
 else if(!selected.has(id)||ev.shiftKey)select(id,ev.shiftKey);
 drag={x:p.x,y:p.y,items:clone(picked()),moved:false,memberId};renderInspector();renderCanvas();renderToolbar();ev.preventDefault();
});
window.addEventListener('pointermove',ev=>{
 if(faceResize){
 const state=faceResize;if(ev.pointerId!==state.pointerId)return;
 const p=new DOMPoint(ev.clientX,ev.clientY).matrixTransform(state.inverse);
 state.preview=resizeFaceDimensions(state.source,face,state.edge,p.x-state.startX,p.y-state.startY);
 const b=state.preview;$('#canvas').querySelector('.face-resize-preview')?.remove();
 $<SVGSVGElement>('#canvas').insertAdjacentHTML('beforeend',`<rect class="face-resize-preview" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}"/>`);
 $('#canvas-size').textContent=`${b.w.toFixed(2)} × ${b.h.toFixed(2)} mm · ${face==='control'||face==='bottom'?'Depth '+b.depth.toFixed(2):face==='front'?'Front height '+b.h.toFixed(2):'Rear height '+b.height.toFixed(2)} mm`;
 ev.preventDefault();return;
 }

 if(resizeState){if(ev.pointerId!==resizeState.pointerId)return;resizeState.preview=resizeCutout(resizeState.source,resizeState.corner,svgPoint(ev));renderCanvas();ev.preventDefault();return;}
 if(patternSourceDrag){const state=patternSourceDrag;if(ev.pointerId!==state.pointerId)return;const p=svgPoint(ev);const {dx,dy}=cutoutMoveDelta(state.items,p.x-state.x,p.y-state.y);patternSource=state.items.map(q=>({...clone(q),x:Number((q.x+dx).toFixed(4)),y:Number((q.y+dy).toFixed(4))}));renderCanvas();ev.preventDefault();return;}

 if(patternCenterDrag){if(ev.pointerId!==patternCenterDrag.pointerId)return;const p=patternPoint(ev),size=faceSize(project,face);for(const axis of ['x','y'] as const){const value=Math.max(0,Math.min(axis==='x'?size.w:size.h,p[axis]+(axis==='x'?patternCenterDrag.dx:patternCenterDrag.dy)));$<HTMLInputElement>('#pattern-'+axis).value=String(Number(value.toFixed(4)));}renderPatternPreview();ev.preventDefault();return;}
 if(marquee){const p=svgPoint(ev),box={x:Math.min(p.x,marquee.x),y:Math.min(p.y,marquee.y),w:Math.abs(p.x-marquee.x),h:Math.abs(p.y-marquee.y)};marquee.moved ||= Math.hypot(ev.clientX-marquee.clientX,ev.clientY-marquee.clientY)>3;if(!marquee.moved)return;selected=new Set([...marquee.initial,...marqueeSelection(shapes(),box)]);renderCanvas();const rect=document.createElementNS('http://www.w3.org/2000/svg','rect');for(const [key,value] of Object.entries({x:box.x,y:faceSize(project,face).h-box.y-box.h,width:box.w,height:box.h}))rect.setAttribute(key,String(value));rect.setAttribute('class','marquee');mirrorViewGeometry(rect);$('#canvas').append(rect);renderToolbar();return;}
 if(!drag||!drag.items.length)return;const p=svgPoint(ev);let dx=Math.round(p.x-drag.x),dy=Math.round(p.y-drag.y);if(!dx&&!dy&&!drag.moved)return;
 ({dx,dy}=cutoutMoveDelta(drag.items,dx,dy));
 if(!drag.moved){checkpoint();drag.moved=true;}
 for(const src of drag.items){const q=shapes().find(q=>q.id===src.id);if(q){q.x=src.x+dx;q.y=src.y+dy;}}
 renderCanvas();
});
window.addEventListener('pointerup',()=>{if(faceResize){finishFaceResize();return;}if(resizeState){finishResize();return;}if(patternSourceDrag){endPatternSourceDrag();return;}if(patternCenterDrag){endPatternCenterDrag();return;}if(marquee){marquee=null;render();}if(drag?.moved){persist();render();queueGeometry();}else if(drag?.memberId){selected=new Set([drag.memberId]);render();}drag=null;});
window.addEventListener('pointercancel',()=>{if(faceResize){finishFaceResize(true);return;}if(resizeState){finishResize(true);return;}if(patternSourceDrag){endPatternSourceDrag(true);patternCenterClick=false;return;}if(patternCenterDrag){endPatternCenterDrag(true);patternCenterClick=false;return;}if(drag?.moved){persist();queueGeometry();}drag=null;marquee=null;render();});
window.addEventListener('keydown',ev=>{
 if(isPrintShortcut(ev,tab)){
  ev.preventDefault();
  if(ev.repeat)return;
  if(ev.target instanceof HTMLInputElement||ev.target instanceof HTMLTextAreaElement)ev.target.blur();
  void action('print');
  return;
 }
 if(!exportDialog.hidden){
  if(ev.key==='Escape'){ev.preventDefault();closeExport(true);}
  if(ev.key==='Tab'){
   const controls=[...exportDialog.querySelectorAll<HTMLElement>('select,button:enabled')];
   if(ev.shiftKey&&document.activeElement===controls[0]){ev.preventDefault();controls.at(-1)?.focus();}
   else if(!ev.shiftKey&&document.activeElement===controls.at(-1)){ev.preventDefault();controls[0]?.focus();}
  }
  return;
 }
 if(faceResize){if(ev.key==='Escape'){ev.preventDefault();finishFaceResize(true);}return;}
 if(resizeState){if(ev.key==='Escape'){ev.preventDefault();finishResize(true);}return;}
 if(patternSourceDrag){if(ev.key==='Escape'){ev.preventDefault();endPatternSourceDrag(true);}return;}
 if(patternCenterDrag){if(ev.key==='Escape'){ev.preventDefault();endPatternCenterDrag(true);}return;}

 if(!$('#align-dialog').hidden){if(ev.key==='Escape'){ev.preventDefault();closeAlign(true);}else if(ev.key==='Tab'){const controls=[...$('#align-dialog').querySelectorAll<HTMLButtonElement>('button:not(:disabled)')],i=controls.indexOf(document.activeElement as HTMLButtonElement);if(ev.shiftKey&&i===0){ev.preventDefault();controls.at(-1)?.focus();}else if(!ev.shiftKey&&i===controls.length-1){ev.preventDefault();controls[0]?.focus();}}return;}
 if(!$('#pattern-dialog').hidden){if(ev.key==='Escape'){ev.preventDefault();closePattern();}else if(ev.key==='Tab'){const controls=[...$('#pattern-dialog').querySelectorAll<HTMLElement>('input,select,button')].filter(e=>e.getClientRects().length);const i=controls.indexOf(document.activeElement as HTMLElement);if(ev.shiftKey&&i===0){ev.preventDefault();controls.at(-1)?.focus();}else if(!ev.shiftKey&&i===controls.length-1){ev.preventDefault();controls[0]?.focus();}}return;}
 if((ev.metaKey||ev.ctrlKey)&&['c','v'].includes(ev.key.toLowerCase())&&!(ev.target as Element).closest('input,textarea,select')&&['control','back','front','bottom'].includes(tab)){ev.preventDefault();void action(ev.key.toLowerCase()==='c'?'copy':'paste');return;}
 if(ev.key==='Escape'&&tab===face&&selectedMember()){
  ev.preventDefault();(document.activeElement as HTMLElement)?.blur();returnToGroup();return;
 }
 if((ev.target as Element).closest('input,textarea,select,button')||!(tab==='control'||tab==='back'||tab==='front'||tab==='bottom'))return;
 const mod=ev.metaKey||ev.ctrlKey;
 if(mod&&['c','v','z','g','a'].includes(ev.key.toLowerCase())){ev.preventDefault();const key=ev.key.toLowerCase();if(key==='a'){selected=new Set(shapes().map(q=>q.id));render();}else void action(key==='c'?'copy':key==='v'?'paste':key==='g'?(ev.shiftKey?'ungroup':'group'):ev.shiftKey?'redo':'undo');}
 if((ev.key==='Delete'||ev.key==='Backspace')&&selected.size){ev.preventDefault();void action('delete');}
 if(ev.key==='Escape'){selected.clear();render();}
 if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(ev.key)&&selected.size){ev.preventDefault();const step=ev.shiftKey?10:1;change(()=>{const ps=picked(),{dx,dy}=cutoutMoveDelta(ps,(ev.key==='ArrowRight'?step:ev.key==='ArrowLeft'?-step:0)*(reflectedView(face,mirrorBottom)?-1:1),ev.key==='ArrowUp'?step:ev.key==='ArrowDown'?-step:0);ps.forEach(q=>{q.x+=dx;q.y+=dy;});});}
});
render();queueGeometry();

window.addEventListener('pagehide',()=>preview?.spaceMouse.disconnect());
