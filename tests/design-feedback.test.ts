import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,issues,clone} from '../src/model';
import {structuralMinimumHeight,designConflicts,previewProject,anchorBackToTop} from '../src/design-feedback';
test('layout conflicts do not raise structural minimum and map to exact IDs',()=>{
 const p=newProject(),min=structuralMinimumHeight(p);
 p.layouts.back=[{id:'port',name:'USB-C',kind:'rect',x:50,y:45,w:9.4,h:3.6},{id:'safe',name:'USB-C',kind:'circle',x:80,y:20,w:7,h:7}];
 assert.equal(structuralMinimumHeight(p),min);
 assert.deepEqual(designConflicts(p).map(c=>c.shape.id),['port']);
 const preview=previewProject(p);assert.deepEqual(preview.layouts.back.map(q=>q.id),['safe']);assert.equal(p.layouts.back.length,2);
 assert.ok(issues(p).length);assert.deepEqual(issues(preview),[]);
 const steep=clone(p);steep.enclosure.angle=15;assert.ok(structuralMinimumHeight(steep)>min);
});
test('rear height changes preserve top offsets, groups, and local mounting geometry',()=>{
 const p=newProject();p.layouts.back=[{id:'a',group:'g',name:'Port',kind:'rect',x:50,y:30,w:9,h:4,guide:{innerWidth:12,innerHeight:8,wall:1,height:2,offsetX:.4,offsetY:1.6}},{id:'b',group:'g',name:'Hole',kind:'circle',x:70,y:32,w:3,h:3}];
 const before=clone(p);p.enclosure.height=30;anchorBackToTop(p,50);
 assert.equal(p.layouts.back[0].y,10);assert.equal(p.layouts.back[1].y,12);
 assert.deepEqual(p.layouts.back[0].guide,before.layouts.back[0].guide);
 assert.equal(p.layouts.back[0].group,'g');
});
test('overlapping fences are allowed but insertion footprints conflict on both components',()=>{
 const p=newProject();const button={id:'a',name:'Button',kind:'circle' as const,x:40,y:40,w:7.2,h:7.2,guide:{innerWidth:12,innerHeight:12,wall:1,height:2,offsetX:0,offsetY:0}};
 p.layouts.control=[button,{...clone(button),id:'b',x:52}];
 assert.deepEqual(designConflicts(p),[],'12 mm pitch touches insertion edges but overlaps fences');
 assert.deepEqual(issues(p),[]);
 p.layouts.control[1].x=51.9;
 assert.deepEqual(designConflicts(p).map(c=>c.shape.id).sort(),['a','b']);assert.ok(issues(p).some(s=>s.includes('insertion outlines')));
 p.layouts.control[1].x=40;assert.equal(designConflicts(p).length,2,'identical outlines overlap');
});
