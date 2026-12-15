import {desktopBudget} from '../fps.js';
import {pixels} from './sog-pixels.js';
import {unpack,inverseLog,baseChannels,patchChannels} from './splat-data.js';
import {DataTexture,RGBAFormat,FloatType,Vector3} from 'three';
// SOG v3 loader adapted from the supplied TrueSplats gaussian/morph.js.
// These SOG v3 archives store WebPs without a second layer of compression.
// Read directory sizes because local headers can use ZIP data descriptors.
export function entries(buffer) {
  const view = new DataView(buffer), u16 = n => view.getUint16(n,true), u32 = n => view.getUint32(n,true);
  const end = buffer.byteLength-22;
  if (u32(end)!==0x06054b50) throw Error('无效的 SOG 目录');
  const files = new Map();
  let p=u32(end+16);
  for(let i=0;i<u16(end+10);i++) {
    if(u32(p)!==0x02014b50 || u16(p+10)!==0) throw Error('不支持的 SOG 压缩格式');
    const n=u16(p+28), local=u32(p+42), start=local+30+u16(local+26)+u16(local+28);
    const key=new TextDecoder().decode(new Uint8Array(buffer,p+46,n));
    files.set(key,new Uint8Array(buffer,start,u32(p+20)));
    p+=46+n+u16(p+30)+u16(p+32);
  }
  return files;
}

// Send the compressed WebPs as immutable blobs. A worker reads each image
// without premultiplying codebook values, then transfers only the result.
// Restricted webviews can use the existing renderer's context instead.
async function decode(args,signal,gl){
  async function fallback(){
    const [meta,lens,blobs,budget]=args;
    const maps=[];
    for(const blob of blobs){
      signal.throwIfAborted();
      maps.push(await pixels(blob,gl));
    }
    signal.throwIfAborted();
    return unpack(meta,lens,maps,budget);
  }
  if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined')return fallback();
  let worker;
  try{worker=new Worker(new URL('./unpack-worker.js',import.meta.url),{type:'module'})}
  catch{return fallback()}
  let abort;
  try{
    return await new Promise((resolve,reject)=>{
      abort=()=>reject(signal.reason);
      signal.addEventListener('abort',abort,{once:true});
      worker.onmessage=e=>e.data?resolve(e.data):reject(Error('Worker decode unavailable'));
      worker.onerror=e=>{e.preventDefault();reject(e)};
      worker.onmessageerror=reject;
      worker.postMessage(args);
    });
  }catch{
    signal.throwIfAborted();
    return fallback();
  }finally{
    signal.removeEventListener('abort',abort);
    worker.terminate();
  }
}

export function portraitLens(item,meta){
  if(item.view.halfHeight){
    return {pivot:item.view.target,halfHeight:item.view.halfHeight,shift:[0,0,0]};
  }
  const min=meta.means.mins, max=meta.means.maxs;
  const low=min.map(inverseLog), high=max.map(inverseLog);
  const pivot=item.view.target || low.map((n,j)=>(n+high[j])/2);
  const radius=Math.hypot(...low.map((n,j)=>(high[j]-n)/2));
  const up=item.view.up;
  const halfFov=(item.view.fov||50)*Math.PI/360;
  const halfHeight=item.view.distance ? item.view.distance*Math.tan(halfFov) : radius*(item.view.framing||.74)/Math.cos(halfFov);
  const back=new Vector3(...item.view.back).normalize();
  const upright=new Vector3(...up).addScaledVector(back,-back.dot(new Vector3(...up))).normalize().toArray();
  const offset=radius*(item.view.targetHeight||0);
  return {halfHeight,pivot,shift:upright.map(v=>offset*v)};
}

export async function loadTarget(item,signal,gl,files,budget=desktopBudget,extra) {
  const meta=JSON.parse(new TextDecoder().decode(files.get('meta.json')));
  if(meta.version!==3)throw Error('此预览使用 SOG v3');
  if(meta.shN.bands!==2)throw Error('需要二阶球谐 SOG');
  const names={
    lo:meta.means.files[0],hi:meta.means.files[1],scales:meta.scales.files[0],
    rotation:meta.quats.files[0],sh:meta.sh0.files[0],
    centroids:meta.shN.files[0],labels:meta.shN.files[1]
  };
  const image=(source,name)=>{
    if(!source?.has(name))throw Error('肖像分层缺少 '+name);
    return new Blob([source.get(name)],{type:'image/webp'});
  };
  const blobs=baseChannels.map(channel=>image(files,names[channel]));
  if(meta.draw){
    blobs.push(image(files,'draw.webp'));
    for(const channel of patchChannels(meta.draw,budget))blobs.push(image(extra,names[channel]));
  }
  signal.throwIfAborted();
  const lens=portraitLens(item,meta);
  const {data,width,height,coeffs,indices}=await decode([meta,lens,blobs,budget],signal,gl);
  signal.throwIfAborted();
  const texture=new DataTexture(data,width,height,RGBAFormat,FloatType);
  texture.needsUpdate=true;
  const shTexture=new DataTexture(coeffs,512,coeffs.length/(512*4),RGBAFormat,FloatType);
  shTexture.needsUpdate=true;
  return {item,texture,shTexture,indices,positions:data,count:meta.count};
}
