// Offline ES 3.00 smoke test for the room's custom shaders. Uses GLSL
// prefixes for Three shader inputs and does not exercise a browser driver.
import * as T from 'three';
import {GLTFLoader} from '../site/vendor/GLTFLoader.js';
import {readFileSync} from 'node:fs';
import {crewRig} from '../site/staff.js';
import {buildAtrium} from '../site/atrium.js';
const a=readFileSync(new URL('../site/assets/crew.glb',import.meta.url));
const rig=await crewRig(await new GLTFLoader().parseAsync(a.buffer.slice(a.byteOffset,a.byteOffset+a.length),''));
import {spawnSync} from 'node:child_process';
import * as splats from '../site/lib/splat-shader.js';
import {feedback} from '../site/feedback.js';
import {emblemGLSL} from '../site/sculpture.js';
import {beadGLSL,interactionGLSL} from '../site/lib/grain.js';
const scene=new T.Scene(),camera=new T.PerspectiveCamera(52,16/9,.08,122);
const room=buildAtrium(scene,{},{rig,marks:{idlc:null,quantum:null,'550w':null}});
import {roomRenderer} from '../site/room-renderer.js';
roomRenderer({},scene,camera);
camera.position.set(11,1,14);camera.lookAt(0,9,0);camera.updateMatrixWorld();
room(3,1,camera);
const v=(...args)=>new T.Vector3(...args);
room.tap(new T.Raycaster(v(0,8,0),v(0,1,0)),v());
room.tap(new T.Raycaster(v(7,3,7),v(0,-1,0)),v());
room(3.51,1,camera);
const ctx={fillText(){}};
globalThis.document={createElement:()=>({getContext:()=>ctx})};
globalThis.innerWidth=1280;globalThis.innerHeight=720;
const labels=feedback(scene,()=>true);
labels.play({entry:{id:'tree',title:'Apple',number:1},first:true,target:()=>({x:77,y:635}),arrive(){}},{point:v(2,4,5),object:scene.children[0]},3);
labels.update(4.6,camera,1);
labels.play({entry:{id:'wall',title:'Light'},first:false},{point:v(0,7,0),object:scene.getObjectByName('IQC/slits')},3);
labels.update(4.7,camera,1,true);
const seen=new Set();let fails=0;
function compile(label,stage,src,mesh,raw=false){
 if(!src||seen.has(src))return;
 seen.add(src);
 const includes=(x)=>x.replace(/#include <(\w+)>/g,(m,k)=>includes(T.ShaderChunk[k]));
 let prefix='#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;precision highp usampler2D;\n#define texture2D texture\n#define texture2DProj textureProj\nuniform mat4 viewMatrix;uniform vec3 cameraPosition;\n';
 if(stage==='vert'){
   prefix+='#define attribute in\n#define varying out\nuniform mat4 modelMatrix,projectionMatrix,modelViewMatrix;uniform mat3 normalMatrix;in vec3 position,normal;in vec2 uv;\n';
   if(mesh?.isInstancedMesh)prefix+='in mat4 instanceMatrix;in vec3 instanceColor;\n';
   if(mesh?.isSkinnedMesh)prefix+='#define USE_SKINNING\nin vec4 skinIndex,skinWeight;\n';
 }else if(!raw)prefix+='#define varying in\nout vec4 pc_fragColor;\n#define gl_FragColor pc_fragColor\n';
 const input=prefix+includes(src);
 const r=spawnSync('glslangValidator',['--stdin','-S',stage],{input,encoding:'utf8',windowsHide:true});
 if(r.error)throw r.error;
 if(r.status!==0){console.log(label,stage,r.error?.message,r.stdout?.slice(0,220),r.stderr?.slice(0,95));fails++}
}
scene.traverse(m=>{if(m.material?.isShaderMaterial){
 const a=m.material;
 compile(m.name||a.vertexShader.slice(-35),'vert',a.vertexShader,m);
 compile(m.name||a.fragmentShader.slice(-35),'frag',a.fragmentShader,m);
}});
compile('splat','vert',splats.vertexShader,null,true);compile('splat','frag',splats.fragmentShader,null,true);
const shape=readFileSync(new URL('../site/sculpture.js',import.meta.url),'utf8');
const src=shape.split('vertexShader:\x60')[1].split('\x60')[0].replace('$'+'{emblemGLSL}',emblemGLSL).replace('$'+'{interactionGLSL}',interactionGLSL);
compile('shape','vert',src);
compile('bead','frag',shape.split('fragmentShader:\x60')[1].split('\x60')[0].replace('$'+'{beadGLSL}',beadGLSL));
console.log(seen.size,'shaders',fails,'failures');
process.exitCode=fails?1:0;
