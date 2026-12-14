import type {ManifoldToplevel} from 'manifold-3d';
import type {Face,Project} from './model';
import {printTitle,layoutPDF,printPages,type Paper} from './print-template';

export function isPrintShortcut(event:KeyboardEvent,tab:string){
 return ['control','back','front','bottom'].includes(tab)&&!event.defaultPrevented&&!event.isComposing
  &&(event.ctrlKey||event.metaKey)&&!event.altKey&&!event.shiftKey&&event.key.toLowerCase()==='p';
}

// Some PDF viewers don't send afterprint. Keep at most one document alive
// so a delayed print preview can still read every page.
let discard: (()=>void)|undefined;
export function printFace(project:Project,face:Face,paper:Paper,kernel:ManifoldToplevel,notify:(message:string)=>void,mirrorBottom=false){
 const fallback='Direct printing unavailable. Choose Export → PDF and print at 100%.';
 discard?.();
 const snapshot=structuredClone(project);
 function open(vector:boolean){
  const frame=document.createElement('iframe');
  const url=vector?'':URL.createObjectURL(new Blob([layoutPDF(snapshot,[face],paper,kernel,mirrorBottom)],{type:'application/pdf'}));
  frame.title=printTitle(face,mirrorBottom)+' print template';
  frame.tabIndex=-1;
  frame.setAttribute('aria-hidden','true');
  frame.style.cssText='position:fixed;left:-10000px;top:0;width:1px;height:1px;border:0;pointer-events:none';
  function cleanup(){
   if(discard!==cleanup)return;
   discard=undefined;
   clearTimeout(timeout);
   frame.onload=frame.onerror=null;
   frame.remove();
   if(url)URL.revokeObjectURL(url);
  }
  function failed(){
   if(discard!==cleanup)return;
   cleanup();
   if(vector)notify(fallback);
   else open(true);
  }
  discard=cleanup;
  const timeout=setTimeout(failed,vector?10000:2500);
  frame.onerror=failed;
  frame.onload=()=>{
   frame.onload=null;
   clearTimeout(timeout);
   const viewer=frame.contentWindow;
   if(!viewer)return failed();
   try{
    viewer.addEventListener('afterprint',cleanup,{once:true});
    notify(`Print ${printTitle(face,mirrorBottom)} on ${paper} at 100% (Actual size). Check the 50 mm scale.`);
    viewer.print();
   }catch{failed();}
  };
  if(vector)frame.srcdoc='<!doctype html>'+printPages(snapshot,face,paper,kernel,mirrorBottom);
  else frame.src=url;
  document.body.append(frame);
 }
 open(navigator.pdfViewerEnabled===false);
}
