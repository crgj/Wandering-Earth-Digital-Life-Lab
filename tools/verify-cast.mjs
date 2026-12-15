// Exercise the real fetch, tile order, camera, model binding and depth sort.
// The companion Python process emulates only the image bitmap readback.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import * as T from 'three';
import {archives} from '../site/archives.js';
import {viewControls} from '../site/controls.js';
import {centerY,portraitY} from '../site/dimensions.js';
import {createPortrait,fetchPortrait} from '../site/portrait.js';
import {renderProfile} from '../site/fps.js';
import {unpack} from '../site/lib/splat-data.js';

const py = process.argv[2];
const read=path=>readFileSync(new URL('../'+path,import.meta.url));
const checks=JSON.parse(read('docs/draw-sizes.json'));
globalThis.fetch=async url=>{
  const data=read('site/'+url);
  return new Response(data,{headers:{'Content-Length':String(data.length)}});
};
globalThis.window=new EventTarget();
globalThis.OffscreenCanvas=class {};
globalThis.Worker=class {
  async postMessage([meta,lens,blobs,budget]){
    const raw=await Promise.all(blobs.map(async b=>new Uint8Array(await b.arrayBuffer())));
    const input=Buffer.concat(raw.flatMap(bytes=>[Buffer.from(Uint32Array.of(bytes.length).buffer),bytes]));
    const r=spawnSync(py,['-B',process.argv[3],'--pixels'],{input,maxBuffer:32000000,windowsHide:true});
    if(r.status!==0)throw Error(String(r.stderr));
    let offset=0;
    const maps=raw.map(()=>{
      const n=r.stdout.readUInt32LE(offset);offset+=4;
      const map=r.stdout.subarray(offset,offset+n);offset+=n;
      return map;
    });
    this.onmessage({data:unpack(meta,lens,maps,budget)});
  }
  terminate(){}
};

function write(bytes){
  process.stdout.write(Buffer.from(Uint32Array.of(bytes.byteLength).buffer));
  process.stdout.write(Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength));
}
const json=row=>write(Buffer.from(JSON.stringify(row)));
json(archives.map(a=>a.id));
for(const [w,h,mobile] of [[1280,720,false],[390,844,true]]){
  const camera=new T.PerspectiveCamera(39,1,.08,122),scene=new T.Scene();
  const canvas=Object.assign(new EventTarget(),{clientWidth:w,clientHeight:h});
  const renderer={domElement:canvas,getDrawingBufferSize:v=>v.set(w,h),initTexture(){},getContext(){}};
  const input=viewControls(canvas,camera,new T.Vector3(0,centerY,0));
  let index=-1;
  const portrait=createPortrait(scene,renderer,new T.Vector3(0,portraitY,0),
    item=>{index=archives.indexOf(item)},{},null,null,()=>input.homeEye(index));
  for(const [i,item] of archives.entries()){
    const profile=renderProfile(w,h,mobile);
    const model=await fetchPortrait(item,new AbortController().signal,renderer,()=>{},profile);
    const hash=createHash('sha256').update(model.positions).update(model.indices).update(model.shTexture.image.data).digest('hex');
    assert.equal(hash,checks.find(c=>c.file===item.id+'.sog').decodedSHA256[mobile?0:1]);
    portrait.queue(model,true);
    const frame=()=>{
      const {yaw}=input.update(5,index,1,false,true,10);
      portrait.update(.1,camera,yaw,1,true,false,10);
    };
    frame();frame();
    assert.equal(i,index);
    const mesh=scene.children[0],mat=mesh.material;
    assert.ok(mesh.visible&&mesh.geometry.instanceCount===profile.budget);
    const u=mat.uniforms;
    const values={viewMatrix:camera.matrixWorldInverse.toArray(),projectionMatrix:camera.projectionMatrix.toArray(),
      modelMatrix:mesh.matrixWorld.toArray()};
    for(const [key,{value}] of Object.entries(u)){
      if(!value?.isTexture&&value!==null)values[key]=value?.toArray?.()??value;
    }
    json({w,h,id:item.id,budget:profile.budget,values,vert:mat.vertexShader,frag:mat.fragmentShader});
    for(const key of ['portraitData','portraitSH','portraitOrder','grainLighting'])write(u[key].value.image.data);
    input.toggleOverview();frame();
    assert.deepEqual(values.portraitBasis,u.portraitBasis.value.toArray());
    input.reset();
  }
}
