import {unpack} from './splat-data.js';
import {pixels} from './sog-pixels.js';

self.onmessage=async({data:[meta,lens,blobs,budget]})=>{
  let gl;
  try{
    gl=new OffscreenCanvas(1,1).getContext('webgl2',{antialias:false,depth:false});
    if(!gl){self.postMessage(null);return}
    const maps=await Promise.all(blobs.map(blob=>pixels(blob,gl)));
    const result=unpack(meta,lens,maps,budget);
    self.postMessage(result,[result.data.buffer,result.indices.buffer,result.coeffs.buffer]);
  }catch{
    self.postMessage(null);
  }finally{
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }
};
