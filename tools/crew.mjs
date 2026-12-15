// tevy Casual Walker v1 (CC0). Export the rig and clips used by the procedural bodies.
import {readFileSync,writeFileSync} from 'node:fs';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
await MeshoptDecoder.ready;
const source=readFileSync('docs/walker.glb');
const end=20+source.readUInt32LE(12);
const model=JSON.parse(source.subarray(20,end));
const packed=source.subarray(end+8);
const accessors=new Map(),views=new Map();
function retain(index){
  if(!accessors.has(index)){
    const item=model.accessors[index];
    if(!views.has(item.bufferView))views.set(item.bufferView,views.size);
    accessors.set(index,{index:accessors.size,item:{...item,bufferView:views.get(item.bufferView)}});
  }
  return accessors.get(index).index;
}
model.animations=model.animations.filter(clip=>['walk','idle','look_around'].includes(clip.name));
for(const clip of model.animations)for(const sampler of clip.samplers){
  sampler.input=retain(sampler.input);
  sampler.output=retain(sampler.output);
}
for(const skin of model.skins)skin.inverseBindMatrices=retain(skin.inverseBindMatrices);
for(const node of model.nodes){delete node.mesh;delete node.skin}
model.accessors=Array.from(accessors.values(),entry=>entry.item);
model.bufferViews=Array.from(views.keys(),key=>model.bufferViews[key]);
const chunks=[];
let length=0;
for(const view of model.bufferViews){
  const m=view.extensions?.EXT_meshopt_compression;
  if(!m)throw Error("Expected meshopt-compressed rig");
  const data=Buffer.alloc(m.count*m.byteStride);
  MeshoptDecoder.decodeGltfBuffer(data,m.count,m.byteStride,packed.subarray(m.byteOffset,m.byteOffset+m.byteLength),m.mode,m.filter);
  view.buffer=0;view.byteOffset=length;view.byteLength=data.length;
  delete view.extensions;
  const padding=Buffer.alloc((-data.length)&3);
  chunks.push(data,padding);
  length+=data.length+padding.length;
}
const bin=Buffer.concat(chunks);
model.buffers=[{byteLength:length}];
for(const prop of ['materials','textures','samplers','images','meshes','extensionsUsed','extensionsRequired'])delete model[prop];
const json=Buffer.from(JSON.stringify(model));
const pad=Buffer.alloc((4-json.length%4)%4,32);
const word=x=>{const b=Buffer.alloc(4);b.writeUInt32LE(x);return b};
const data=Buffer.concat([source.subarray(0,8),word(28+json.length+pad.length+bin.length),
  word(json.length+pad.length),Buffer.from('JSON'),json,pad,word(bin.length),Buffer.from('BIN\0'),bin]);
writeFileSync('site/assets/crew.glb',data);
