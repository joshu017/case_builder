import {Matrix4,Vector3,PerspectiveCamera} from 'three';
export type DriverState='idle'|'connecting'|'connected';
type SDK={connect:()=>boolean;create3dmouse:(canvas:HTMLElement,name:string)=>void;delete3dmouse:()=>void;close:()=>void;update3dcontroller:(value:unknown)=>unknown;focus:()=>void;blur:()=>void};
export type SDKModule={_3Dconnexion:new(model:Record<string,(...args:any[])=>any>)=>SDK};
type Options={canvas:HTMLCanvasElement;camera:PerspectiveCamera;target:Vector3;active:()=>boolean;bounds:()=>number[];changed:()=>void;status:(message:string,state:DriverState)=>void;loadSDK:()=>Promise<SDKModule>};
const zUp=[1,0,0,0,0,0,1,0,0,-1,0,0,0,0,0,1];
export function cameraPose(camera:PerspectiveCamera){camera.updateMatrixWorld(true);return camera.matrixWorld.toArray();}
/** SDK and Three both use right-handed, -Z-forward camera poses. Model units are mm. */
export function applyCameraPose(camera:PerspectiveCamera,target:Vector3,value:unknown){
 if(!Array.isArray(value)&&!ArrayBuffer.isView(value))return false;
 const m=Array.from(value as ArrayLike<number>);if(m.length!==16||!m.every(Number.isFinite)||Math.abs(m[3])+Math.abs(m[7])+Math.abs(m[11])+Math.abs(m[15]-1)>1e-6)return false;
 const right=new Vector3(...m.slice(0,3) as [number,number,number]),up=new Vector3(...m.slice(4,7) as [number,number,number]),back=new Vector3(...m.slice(8,11) as [number,number,number]);
 if([right,up,back].some(v=>Math.abs(v.length()-1)>.01)||Math.abs(right.dot(up))>.01||Math.abs(right.dot(back))>.01||Math.abs(up.dot(back))>.01||right.clone().cross(up).dot(back)<.99)return false;
 const distance=Math.max(.1,camera.position.distanceTo(target));
 new Matrix4().fromArray(m).decompose(camera.position,camera.quaternion,new Vector3());
 camera.up.copy(up).normalize();target.copy(camera.position).addScaledVector(back,-distance);camera.updateMatrixWorld(true);return true;
}
/** Adapted from the LP616 simulator's official 3DxWare web-driver integration. */
export class SpaceMouse {
 sdk:SDK|null=null;state:DriverState='idle';moving=false;pending=false;generation=0;focused:boolean|null=null;timer:ReturnType<typeof setTimeout>|undefined;
 constructor(private options:Options){}
 private disposeSDK(sdk:SDK|null){if(!sdk)return;try{sdk.delete3dmouse();}catch{}try{sdk.close();}catch{}}
 disconnect(message='SpaceMouse disconnected'){
  this.generation++;clearTimeout(this.timer);this.state='idle';this.moving=false;this.pending=false;this.focused=null;
  const sdk=this.sdk;this.sdk=null;this.disposeSDK(sdk);this.options.status(message,'idle');
 }
 async connect(){
  this.disconnect();const generation=this.generation,current=()=>this.generation===generation;
  const fail=(message:string)=>{if(current())this.disconnect(message);};
  this.state='connecting';this.options.status('Connecting to 3DxWare…','connecting');
  this.timer=setTimeout(()=>fail('Cannot reach 3DxWare. Check that the driver is running and allow local-network access if the browser asks.'),12000);
  try{
   const {_3Dconnexion}=await this.options.loadSDK();if(!current())return;
   const {camera:c,target,canvas}=this.options;
   const allowed=()=>current()&&this.state==='connected'&&this.options.active();
   const setTarget=(p:number[])=>{if(allowed()&&p?.length===3&&p.every(Number.isFinite)){const requested=new Vector3(...p as [number,number,number]),distance=Math.max(.1,requested.distanceTo(c.position));target.copy(c.position).addScaledVector(c.getWorldDirection(new Vector3()),distance);}};
   const model={
    getCoordinateSystem:()=>zUp.slice(),getFrontView:()=>zUp.slice(),getUnitsToMeters:()=>.001,
    getFloorPlane:()=>[0,0,1,0],getConstructionPlane:()=>[0,0,1,0],
    getPerspective:()=>true,getViewRotatable:()=>true,getSelectionEmpty:()=>true,
    getModelExtents:()=>this.options.bounds(),getViewMatrix:()=>cameraPose(c),getViewTarget:()=>target.toArray(),getPivotPosition:()=>target.toArray(),getPivotVisible:()=>false,
    getViewFrustum:()=>{const top=c.near*Math.tan(c.fov*Math.PI/360)/c.zoom,right=top*c.aspect;return [-right,right,-top,top,c.near,c.far];},
    getPointerPosition:()=>c.position.clone().addScaledVector(c.getWorldDirection(new Vector3()),c.near).toArray(),
    setViewMatrix:(m:unknown)=>{if(allowed()&&applyCameraPose(c,target,m))this.options.changed();},
    setTarget,setPivotPosition:setTarget,setPivotVisible:()=>{},setTransaction:()=>{},
    onStartMotion:()=>{if(current())this.moving=true;},onStopMotion:()=>{if(current())this.moving=false;},
    onConnect:()=>{if(current())sdk.create3dmouse(canvas,'Case Builder');else this.disposeSDK(sdk);},
    on3dmouseCreated:()=>{if(!current()){this.disposeSDK(sdk);return;}clearTimeout(this.timer);this.state='connected';this.focused=null;this.send({frame:{timingSource:1}},generation);this.options.status('SpaceMouse connected · Assembly navigation','connected');},
    onDisconnect:(reason?:string)=>fail('3DxWare disconnected'+(reason?': '+reason:''))
   };
   const sdk=new _3Dconnexion(model);this.sdk=sdk;
   // Own focus explicitly: changing an inspector field must not steal device navigation.
   sdk.focus=()=>{};sdk.blur=()=>{};
   if(!sdk.connect())fail('Could not start 3DxWare. Check the installed driver.');
  }catch(error){fail('SpaceMouse connection failed: '+(error instanceof Error?error.message:String(error)));}
 }
 private send(value:unknown,generation=this.generation){
  try{return Promise.resolve(this.sdk?.update3dcontroller(value)).catch(error=>{if(generation===this.generation)this.disconnect('3DxWare update failed: '+String(error));});}
  catch(error){if(generation===this.generation)this.disconnect('3DxWare update failed: '+String(error));return Promise.resolve();}
 }
 update(now:number){
  if(this.state!=='connected')return;const active=this.options.active();
  if(active!==this.focused){this.focused=active;this.send({focus:active});this.options.status(active?'SpaceMouse active in Assembly':'SpaceMouse paused · return to Assembly','connected');}
  if(!active||!this.moving||this.pending)return;
  const generation=this.generation;this.pending=true;
  const timer=setTimeout(()=>{if(generation===this.generation)this.disconnect('3DxWare stopped responding. Reconnect to resume.');},2000);
  this.send({frame:{time:now}},generation).finally(()=>{clearTimeout(timer);if(generation===this.generation)this.pending=false;});
 }
}
