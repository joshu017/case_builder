import {SpaceMouse,type DriverState} from './spacemouse';
import {designConflicts} from './design-feedback';
import {rectangleOutline} from './layout';
import {outlinePoints,postCenters,postOutline,guideReach} from './component-outline';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {profile,softened,type Assembly,type MeshData} from './geometry';
import { type Project, capHoles, bottomInsets, faceThickness, dimensions, screwCenters, bottomCenters } from './model';
export class Preview {
 renderer:THREE.WebGLRenderer;scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(38,1,0.1,5000);controls:OrbitControls;group=new THREE.Group();frame=0;observer:ResizeObserver;fitted=false;
 spaceMouse:SpaceMouse;
 constructor(public el:HTMLElement,active=()=>true,status:(message:string,state:DriverState)=>void=()=>{}) {
 this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));el.appendChild(this.renderer.domElement);
 this.camera.up.set(0,0,1);this.controls=new OrbitControls(this.camera,this.renderer.domElement);this.controls.enableDamping=true;
 this.scene.add(new THREE.HemisphereLight(0xffffff,0x6d7468,3));
 const key=new THREE.DirectionalLight(0xffffff,4);key.position.set(-100,-150,400);this.scene.add(key);
 const fill=new THREE.DirectionalLight(0xe0f4ff,2);fill.position.set(200,200,200);this.scene.add(fill);this.scene.add(this.group);
 this.observer=new ResizeObserver(()=>{const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;this.renderer.setSize(w,h);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();});this.observer.observe(el);
 this.renderer.domElement.tabIndex=0;
 this.spaceMouse=new SpaceMouse({canvas:this.renderer.domElement,camera:this.camera,target:this.controls.target,active:()=>active()&&document.visibilityState==='visible'&&document.hasFocus(),bounds:()=>{const box=new THREE.Box3().setFromObject(this.group);return box.isEmpty()?[-100,-100,0,100,100,100]:[...box.min.toArray(),...box.max.toArray()];},changed:()=>{},status:(message,state)=>{this.controls.enableDamping=state!=='connected';status(message,state);},loadSDK:()=>import(/* @vite-ignore */ `${import.meta.env.BASE_URL}vendor/3dconnexion/3dconnexion.module.min.js`)});
 const draw=(now=0)=>{this.frame=requestAnimationFrame(draw);this.spaceMouse.update(now);if(this.spaceMouse.state!=='connected')this.controls.update();this.renderer.render(this.scene,this.camera);};draw();
 }
 clear(){for(const o of [...this.group.children]){this.group.remove(o);if(o instanceof THREE.Mesh||o instanceof THREE.Line){o.geometry.dispose();const mats=Array.isArray(o.material)?o.material:[o.material];for(const m of mats){if('map' in m)(m.map as THREE.Texture|null)?.dispose();m.dispose();}}}}
 set(a:Assembly,p:Project,exploded=false,showPlate=true,showEndCaps=true,showExtrusion=true){
 this.clear();const d=dimensions(p),woodColors={walnut:'#75513b',maple:'#d5b77e',cherry:'#ad6d4d',oak:'#b39361'};
 const woodTexture=()=>{const c=document.createElement('canvas');c.width=256;c.height=256;const ctx=c.getContext('2d')!;ctx.fillStyle=woodColors[p.enclosure.wood==='plastic'?'walnut':p.enclosure.wood];ctx.fillRect(0,0,256,256);for(let i=0;i<90;i++){ctx.strokeStyle=`rgba(45,23,10,${0.03+(i%5)*0.015})`;ctx.lineWidth=0.5+(i%3)*0.5;ctx.beginPath();for(let x=0;x<=256;x+=4){const y=i*3+Math.sin(x/60+i)*2; x?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;};
 const add=(m:MeshData,color:string,wood=false,shift=[0,0,0])=>{
 let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(m.positions,3));g.setIndex(new THREE.BufferAttribute(m.indices,1));g=g.toNonIndexed();g.computeVertexNormals();
 if(wood){const pos=g.getAttribute('position'),uv=new Float32Array(pos.count*2);for(let i=0;i<pos.count;i++){uv[i*2]=pos.getY(i)/d.depth;uv[i*2+1]=pos.getZ(i)/p.enclosure.height;}g.setAttribute('uv',new THREE.BufferAttribute(uv,2));}
 const mat=new THREE.MeshStandardMaterial({color:wood?'#ffffff':color,roughness:wood?0.78:0.55,metalness:0.03,map:wood?woodTexture():null});const mesh=new THREE.Mesh(g,mat);mesh.position.set(shift[0],shift[1],shift[2]);this.group.add(mesh);};
 if(showExtrusion)add(a.shell,p.enclosure.color);if(showPlate)add(a.bottom,p.enclosure.color,false,[0,0,exploded?-25:0]);if(showEndCaps){add(a.left,p.enclosure.color,p.enclosure.wood!=='plastic',[exploded?-25:0,0,0]);add(a.right,p.enclosure.color,p.enclosure.wood!=='plastic',[exploded?25:0,0,0]);}
 // Hairline joint markers are preview-only. Depth testing hides the far-side seams.
 if(showExtrusion&&showEndCaps&&p.enclosure.wood==='plastic'&&!exploded){
  const perimeter=softened(profile(p),p.enclosure.radius,p.enclosure.edge);
  for(const x of [0,d.width])for(let i=0;i<perimeter.length;i++){
   const a=perimeter[i],b=perimeter[(i+1)%perimeter.length];
   if(!showPlate&&[a,b].every(([y,z])=>Math.abs(d.s*y+d.c*(z-d.rise))<.001))continue;
   if(Math.hypot(b[0]-a[0],b[1]-a[1])<1e-6)continue;
   // Flat shadow strips suggest a recessed joint rather than adding a raised bead.
   // Total width is one third of the former 0.32 mm round marker.
   const half=.16/3;
   for(const [left,right,opacity] of [[-half,-half/3,.3],[-half/3,half/3,.85],[half/3,half,.3]]){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute([x+left,a[0],a[1],x+right,a[0],a[1],x+right,b[0],b[1],x+left,b[0],b[1]],3));
    geometry.setIndex([0,1,2,0,2,3]);
    const seam=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color:'#080d12',transparent:true,opacity,side:THREE.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
    this.group.add(seam);
   }
  }
 }
 // Hardware heads are visual representations; actual clearances live in the solid model.
 const h=capHoles(p);
 const head=(pos:THREE.Vector3,axis:THREE.Vector3)=>{const radius=Math.max(.1,h.head/2-.2),g=new THREE.CylinderGeometry(h.countersunk?Math.max(.1,h.hole/2-.2):radius,radius,h.depth,24),mat=new THREE.MeshStandardMaterial({color:0x33383a,metalness:0.65,roughness:0.35}),m=new THREE.Mesh(g,mat);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),axis);m.position.copy(pos);this.group.add(m);};
 if(showEndCaps)for(const [y,z] of screwCenters(p)){head(new THREE.Vector3(-p.enclosure.woodThickness+h.depth/2-(exploded?25:0),y,z),new THREE.Vector3(1,0,0));head(new THREE.Vector3(d.width+p.enclosure.woodThickness-h.depth/2+(exploded?25:0),y,z),new THREE.Vector3(-1,0,0));}
 if(showPlate)for(const [x,y] of bottomCenters(p)) {
  const axis=new THREE.Vector3(0,d.s,d.c),outside=new THREE.Vector3(x,y*d.c,d.rise-y*d.s-(exploded?25:0));
  const screwPart=(rTop:number,rBottom:number,height:number,offset:number)=>{
   const mesh=new THREE.Mesh(new THREE.CylinderGeometry(rTop,rBottom,height,32),new THREE.MeshStandardMaterial({color:0x33383a,metalness:0.65,roughness:0.35}));
   mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),axis);mesh.position.copy(outside).addScaledVector(axis,offset);this.group.add(mesh);
  };
  screwPart(1.5,3,1.5,0.75); // flush flat head, tapering inward
  screwPart(1.5,1.5,4.5,3.75); // M3 x 6 overall length, including head
 }
 this.conflicts(p,showExtrusion,showPlate);
 if(!this.fitted){this.fit(p);this.fitted=true;}
 }
 lines(points:THREE.Vector3[],color='#ed2017'){
  const line=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color,depthTest:false,depthWrite:false}));line.renderOrder=10;this.group.add(line);
 }
 conflicts(p:Project,showExtrusion=true,showPlate=true){
  const d=dimensions(p),circle=(x:number,y:number,r:number)=>Array.from({length:64},(_,i)=>[x+r*Math.cos(i*Math.PI/32),y+r*Math.sin(i*Math.PI/32)] as [number,number]);
  for(const {face,shape:q} of designConflicts(p)){
   if(face==='bottom'?!showPlate:!showExtrusion)continue;
   const world=([x,y]:[number,number],depth:number)=>face==='control'?new THREE.Vector3(x,d.c*y+d.s*depth,p.enclosure.height-d.rise+d.s*y-d.c*depth):face==='bottom'?new THREE.Vector3(d.width-.25-x,d.c*(bottomInsets(p).front+.25+y)+d.s*depth,d.rise-d.s*(bottomInsets(p).front+.25+y)+d.c*depth):face==='back'?new THREE.Vector3(x,d.depth-depth,y):new THREE.Vector3(x,depth,d.rise+y);
   const prism=(points:[number,number][],lo:number,hi:number)=>{const vertices:THREE.Vector3[]=[];points.forEach((a,i)=>{const b=points[(i+1)%points.length];vertices.push(world(a,lo),world(b,lo),world(a,hi),world(b,hi));if(i%Math.max(1,Math.floor(points.length/8))===0)vertices.push(world(a,lo),world(a,hi));});this.lines(vertices);};
   prism(q.kind==='circle'?circle(q.x+q.w/2,q.y+q.w/2,q.w/2):rectangleOutline(q),0,faceThickness(p,face));
   if(q.guide){if(q.guide.outline?.kind==='posts')for(const post of postCenters(q))prism(postOutline(q,post),faceThickness(p,face),guideReach(q,faceThickness(p,face)));else prism(outlinePoints(q),faceThickness(p,face),guideReach(q,faceThickness(p,face)));}
  }
 }
 invalid(p:Project){
  this.clear();const d=dimensions(p),h=p.enclosure.height,profile=[[0,d.rise],[d.depth,0],[d.depth,h],[0,h-d.rise]];
  const vertices:THREE.Vector3[]=[];
  profile.forEach(([y,z],i)=>{const [ny,nz]=profile[(i+1)%4];for(const x of [0,d.width])vertices.push(new THREE.Vector3(x,y,z),new THREE.Vector3(x,ny,nz));vertices.push(new THREE.Vector3(0,y,z),new THREE.Vector3(d.width,y,z));});
  this.lines(vertices);this.conflicts(p);if(!this.fitted){this.fit(p);this.fitted=true;}
 }
 fit(p:Project){this.camera.up.set(0,0,1);const d=dimensions(p),r=Math.max(d.width,d.depth)*1.7;this.controls.target.set(d.width/2,d.depth/2,p.enclosure.height/2);this.camera.position.set(d.width/2+r,d.depth/2-r,p.enclosure.height+r*0.8);this.controls.update();}
 dispose(){this.spaceMouse.disconnect();cancelAnimationFrame(this.frame);this.observer.disconnect();this.controls.dispose();this.clear();this.renderer.dispose();}
}
