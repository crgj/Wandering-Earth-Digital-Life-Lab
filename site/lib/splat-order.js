import * as T from 'three';

// Stable back-to-front radix sort as in TrueSplats. All displacements in the
// shader lie on the camera plane, so do not reorder on brush or pulse events.
export function depthOrder({indices,positions}){
  const count=indices.length;
  const texture=new T.DataTexture(new Uint32Array(1024*Math.ceil(count/1024)),1024,
      Math.ceil(count/1024),T.RedIntegerFormat,T.UnsignedIntType);
  const bins=new Uint32Array(131072), tmp=new Uint32Array(count);
  const depths=new Float32Array(count),keys=new Uint32Array(depths.buffer);
  const last=new T.Vector3();
  function update(axis){
    if(last.distanceToSquared(axis)<1e-6) return;
    last.copy(axis);
    bins.fill(0);
    for(let i=0;i<count;i++){
      const k=(indices[i]&0xffffff)*16;
      depths[i]=axis.x*positions[k]+axis.y*positions[k+1]+axis.z*positions[k+2];
      const bits=keys[i];
      const key=keys[i]=bits^(bits>>>31?0xffffffff:0x80000000);
      bins[key&65535]++;bins[65536+(key>>>16)]++;
    }
    let low=0,high=0;
    for(let i=0;i<65536;i++){
      const l=bins[i],h=bins[i+65536];
      bins[i]=low;bins[i+65536]=high;low+=l;high+=h;
    }
    for(let i=0;i<count;i++)tmp[bins[keys[i]&65535]++]=i;
    const order=texture.image.data;
    for(let i=0;i<count;i++){
      const id=tmp[i];
      order[bins[65536+(keys[id]>>>16)]++]=indices[id];
    }
    texture.needsUpdate=true;
  }
  return {count,texture,update};
}
