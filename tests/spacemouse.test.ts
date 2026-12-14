import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3,Matrix4} from 'three';
import {SpaceMouse,applyCameraPose,cameraPose,type SDKModule} from '../src/spacemouse';

test('SpaceMouse uses rigid Three camera poses including roll and preserves target distance',()=>{
 const source=new PerspectiveCamera();source.position.set(130,-240,80);source.quaternion.setFromAxisAngle(new Vector3(1,2,3).normalize(),.7);source.updateMatrixWorld();
 const camera=new PerspectiveCamera(),target=new Vector3(0,0,-100),matrix=cameraPose(source);
 assert.equal(applyCameraPose(camera,target,matrix),true);
 assert.ok(camera.position.distanceTo(source.position)<1e-8);assert.ok(1-Math.abs(camera.quaternion.dot(source.quaternion))<1e-8);
 assert.ok(Math.abs(camera.position.distanceTo(target)-100)<1e-8);
 assert.ok(camera.up.distanceTo(new Vector3(0,1,0).applyQuaternion(source.quaternion))<1e-8);
 const before=cameraPose(camera);
 for(const invalid of [Array(16).fill(NaN),Array(16).fill(1),new Matrix4().makeScale(-1,1,1).toArray(),new Matrix4().makeScale(2,1,1).toArray()])assert.equal(applyCameraPose(camera,target,invalid),false);
 assert.deepEqual(cameraPose(camera),before);
});

test('SpaceMouse driver gates Assembly focus, reports millimeters, pumps frames, and cleans stale callbacks',async()=>{
 let active=true,changed=0,lastStatus='',sdk!:FakeSDK;
 class FakeSDK {
  sent:unknown[]=[];deleted=false;closed=false;
  constructor(public model:Record<string,(...args:any[])=>any>){sdk=this;}
  focus(){}blur(){}connect(){this.model.onConnect();return true;}
  create3dmouse(_canvas:HTMLElement,name:string){assert.equal(name,'Case Builder');this.model.on3dmouseCreated();}
  update3dcontroller(value:unknown){this.sent.push(value);return Promise.resolve();}
  delete3dmouse(){this.deleted=true;}close(){this.closed=true;}
 }
 const camera=new PerspectiveCamera(38,2,.1,5000),target=new Vector3(0,0,-100);
 const driver=new SpaceMouse({canvas:{} as HTMLCanvasElement,camera,target,active:()=>active,bounds:()=>[-6,0,0,186,110,50],changed:()=>changed++,status:s=>lastStatus=s,loadSDK:async()=>({_3Dconnexion:FakeSDK})});
 await driver.connect();assert.equal(driver.state,'connected');assert.equal(sdk.model.getUnitsToMeters(),.001);assert.deepEqual(sdk.model.getModelExtents(),[-6,0,0,186,110,50]);assert.deepEqual(sdk.model.getFloorPlane(),[0,0,1,0]);
 const m=cameraPose(camera);m[12]=10;sdk.model.setViewMatrix(m);assert.equal(camera.position.x,10);assert.equal(changed,1);
 active=false;sdk.model.setViewMatrix({...m});assert.equal(changed,1);driver.update(10);assert.ok(sdk.sent.some((s:any)=>s.focus===false));
 const blocked=m.slice();blocked[12]=99;sdk.model.setViewMatrix(blocked);assert.equal(camera.position.x,10);
 active=true;sdk.model.onStartMotion();driver.update(20);await Promise.resolve();assert.ok(sdk.sent.some((s:any)=>s.frame?.time===20));
 driver.disconnect();assert.ok(sdk.deleted&&sdk.closed);sdk.model.setViewMatrix(blocked);assert.equal(changed,1);assert.equal(driver.state,'idle');assert.match(lastStatus,/disconnected/);
});

test('cancel during SDK load never connects the stale attempt',async()=>{
 let finish!:(sdk:SDKModule)=>void,constructed=false;
 const loading=new Promise<SDKModule>(resolve=>finish=resolve);
 const driver=new SpaceMouse({canvas:{} as HTMLCanvasElement,camera:new PerspectiveCamera(),target:new Vector3(),active:()=>true,bounds:()=>[],changed:()=>{},status:()=>{},loadSDK:()=>loading});
 const connect=driver.connect();driver.disconnect();finish({_3Dconnexion:class {constructor(){constructed=true;}} as unknown as SDKModule['_3Dconnexion']});await connect;assert.equal(constructed,false);assert.equal(driver.state,'idle');
});
