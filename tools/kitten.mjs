// "Cat" by madtrollstudio, CC BY 3.0, https://poly.pizza/m/YvVobPlTlQ
// Separate the mesh from the unused JPEG, weld UV seams, retain the
// original triangles and adapt the proportions with a smooth spatial warp.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as T from 'three';
const b=readFileSync(new URL('../docs/cat.glb',import.meta.url));
if(createHash('sha256').update(b).digest('hex')!=='b5ef1a7fe8f62ac6864b7627e51ac7cf36403c4d4c893e4ec328160d9a74cbdd')throw Error('Unexpected cat source');
const end=20+b.readUInt32LE(12),g=JSON.parse(b.toString('utf8',20,end));
const mesh=g.meshes[0].primitives[0];
function read(i,Type,n){
  const acc=g.accessors[i],view=g.bufferViews[acc.bufferView];
  return new Type(b.buffer,b.byteOffset+end+8+view.byteOffset+(acc.byteOffset||0),acc.count*n);
}
const raw=read(mesh.attributes.POSITION,Float32Array,3),indices=read(mesh.indices,Uint16Array,1);
const points=[],faces=[],coords=[],assigned=new Map();
const smooth=T.MathUtils.smoothstep,lerp=T.MathUtils.lerp;
for(const i of indices){
  let [x,y,z]=Array.from(raw.subarray(3*i,3*i+3),v=>v*100);
  const key=[x,y,z].map(n=>Math.round(n*100000)).join(',');
  if(!assigned.has(key)){
    assigned.set(key,points.length/3);
    const head=smooth(y,.4,.52)*smooth(z,.164,.29);
    const tail=smooth(-z,.259,.363)*smooth(y,.42,.51);
    const cheek=Math.exp(-(((y-.549)/.077)**2));
    const body=y*.71+.034*smooth(y,.351,.51);
    const X=x*lerp(1.16,2.37+.4*cheek,head);
    const Y=lerp(lerp(body,.43+(y-.55)*1.62,head),.343+.80*(y-.47),tail);
    const Z=lerp(.82*z,.285+1.37*(z-.35),head);
    points.push(X,Y,Z);coords.push(x,y,z);
  }
  faces.push(assigned.get(key));
}
const header='// Cat by madtrollstudio, CC BY 3.0 · https://poly.pizza/m/YvVobPlTlQ\n// Adapted proportions and welded mesh. Rebuild with node tools/kitten.mjs\n';
const fixed=coords.map(n=>Math.round(n*10000));
const text=header+'export const vertices=['+points.map(n=>Math.round(n*10000))+'];\nexport const coat=['+fixed+'];\nexport const faces=['+faces+'];\n';
writeFileSync(new URL('../site/assets/cat.js',import.meta.url),text);
console.log(points.length/3,'vertices',faces.length/3,'triangles',Buffer.byteLength(text),'bytes');
