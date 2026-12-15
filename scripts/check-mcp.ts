import {projectFileStem} from '../src/export';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { unzipSync, strFromU8 } from 'fflate';
import { parseProject } from '../src/model';
const endpoint=process.argv[2]??'http://127.0.0.1:8787/casebuilder/mcp';
const client=new Client({name:'case-builder-release-check',version:'1.0'});
await client.connect(new StreamableHTTPClientTransport(new URL(endpoint)));
try {
 const tools=await client.listTools();assert.equal(tools.tools.length,8);
 const created:any=await client.callTool({name:'create_project',arguments:{name:'MCP release check'}});assert.ok(!created.isError,JSON.stringify(created));
 let project=created.structuredContent.project;
 project.layouts.control=[{id:'test',name:'Knob',kind:'circle',x:40,y:30,w:7,h:7}];
 project.layouts.control.push({id:'pad',name:'Internal feature',kind:'internal',x:80,y:45,w:10,h:10,guide:{innerWidth:10,innerHeight:10,wall:1,height:2,offsetX:0,offsetY:0,fence:false,distanceFromFace:5,outline:{kind:'rect'}}});
 project.layouts.back=[{id:'usb',name:'USB',kind:'rect',x:40,y:20,w:10,h:7}];
 project.layouts.front=[{id:'front',name:'Front port',kind:'rect',x:70,y:12,w:8,h:4}];
 project.layouts.bottom=[{id:'bottom',name:'Bottom port',kind:'circle',x:70,y:30,w:8,h:8}];
 const edited:any=await client.callTool({name:'edit_selection',arguments:{project,face:'bottom',ids:['bottom'],operation:'pattern',pattern:{kind:'rectangular',columns:2,rows:1,dx:20,dy:10}}});assert.ok(!edited.isError,JSON.stringify(edited));project=edited.structuredContent.project;assert.equal(project.layouts.bottom.length,2);
 const preview:any=await client.callTool({name:'preview_project',arguments:{project}});assert.ok(!preview.isError,JSON.stringify(preview));assert.match(preview.content[0].resource.text,/data-exclusions="bottom"/);
 const start=performance.now();
 const exported:any=await client.callTool({name:'export_package',arguments:{project}});assert.ok(!exported.isError,JSON.stringify(exported));
 const file=exported.content.find((x:any)=>x.type==='resource').resource;
 const prefix=projectFileStem(project.name)+'/';const raw=unzipSync(Buffer.from(file.blob,'base64'));assert.ok(Object.keys(raw).every(path=>path.startsWith(prefix)));const zip=Object.fromEntries(Object.entries(raw).map(([path,data])=>[path.slice(prefix.length),data]));
 for(const name of ['stl/enclosure.stl','stl/bottom-plate.stl','stl/end-cap-left.stl','stl/end-cap-right.stl','gcode/end-cap.nc','gcode/end-cap-chamfer.nc','2d/front.svg','2d/front.dxf','2d/bottom.svg','2d/bottom.dxf'])assert.ok(zip[name]?.length>100,name);
 assert.match(strFromU8(zip['README.txt']),/stl\/enclosure\.stl/);
 assert.deepEqual(parseProject(strFromU8(zip['project.json'])),project);
 console.log(JSON.stringify({endpoint,tools:tools.tools.map(t=>t.name),exportMs:Math.round(performance.now()-start),zipBytes:exported.structuredContent.bytes,files:Object.keys(zip)},null,2));
} finally {await client.close();}
