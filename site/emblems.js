import {filmRelief,digitCount} from './film.js';

export function seededRandom(seed){
  return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
}
export const emblems=[
  {id:'film',name:'流浪地球',latin:'THE WANDERING EARTH'},
  {id:'ueg',name:'地球联合政府',latin:'UNITED EARTH GOVERNMENT'},
  {id:'mountain',name:'移山计划',latin:'MOVING MOUNTAIN PROJECT'},
  {id:'navigator',name:'领航员计划',latin:'NAVIGATOR PROJECT'},
  {id:'lunar',name:'逐月计划',latin:'LUNAR EXILE PROJECT'},
  {id:'ark',name:'方舟计划',latin:'ARK PROJECT'},
  {id:'550w',name:'550W',latin:'QUANTUM COMPUTER'}
];

export function carousel(){
  const hold=6.4,period=8;
  let elapsed=0,from=0,to=1,pending=null;
  function settle(slot){
    from=slot;to=(from+1)%emblems.length;elapsed=0;pending=null;
  }
  function request(slot,instant){
    if(instant)settle(slot);
    else if(elapsed>=hold)pending=slot===to?null:slot;
    else if(slot!==from){to=slot;elapsed=hold}
  }
  return {
    next(instant=false){request(elapsed>=hold&&!instant?(to+1)%emblems.length:to,instant)},
    film(instant=false){
      if(from===0&&elapsed<hold)elapsed=0;
      else request(0,instant);
    },
    step(dt,running){
      if(running)elapsed+=dt;
      while(elapsed>=period){
        const remaining=elapsed-period,queued=pending;
        settle(to);
        if(queued!==null)request(queued,false);
        elapsed+=remaining;
      }
      const blend=Math.max(0,elapsed-hold)/(period-hold);
      return {from,to,blend,index:blend<.5?from:to};
    }
  };
}

// Two chamfer passes approximate the distance to the nearest cut edge.
// One quarter of the samples wrap the contour, including internal holes.
export function reliefPoints(mask,size,count){
  const d=Float32Array.from(mask,a=>a>100?size:0);
  const surface=[],wall=[];
  for(let x=0;x<size;x++){
    d[x]=d[d.length-x-1]=d[x*size]=d[x*size+size-1]=0;
  }
  for(const dir of [1,-1]){
    for(let j=size+1;j<d.length-size-1;j++){
      const i=dir===1?j:d.length-j-1;
      if(d[i])d[i]=Math.min(d[i-dir]+1,d[i-size*dir]+1,d[i-dir*(size+1)]+1.414,
        d[i-dir*(size-1)]+1.414,d[i]);
    }
  }
  for(let i=0;i<d.length;i++){
    if(d[i]>0)surface.push(i);
    if(d[i]===1)wall.push(i);
  }
  if(!wall.length)throw Error('空白徽标');
  const rnd=seededRandom(524723);
  const out=new Float32Array(count*4);
  for(let j=0;j<count;j++){
    const side=j%4===0,list=side?wall:surface;
    // A shared low-discrepancy order keeps neighbouring rows together
    // as the same points interpolate between unrelated silhouettes.
    const i=list[Math.floor((j*.61803398875%1)*list.length)];
    const x=((i%size+rnd())/size-.5)*9.12;
    const y=(.5-(Math.floor(i/size)+rnd())/size)*9.12;
    const bevel=Math.min(1,d[i]*48/size);
    const z=side?rnd()-.5:(rnd()<.55?1:-1)*(.45+.18*Math.sqrt(bevel)-.065*rnd());
    const slope=(d[i+size]-d[i-size]+.56*(d[i+1]-d[i-1]))*.5;
    out[4*j]=x;
    out[4*j+1]=y;
    out[4*j+2]=z+.17-.014*(x*x+y*y);
    out[4*j+3]=side?.26+.15*slope:.77+.23*bevel+.26*(1-bevel)*slope;
  }
  return out;
}

export function sampleCanvas(ctx,count){
  const size=ctx.canvas.width;
  const rgba=ctx.getImageData(0,0,size,size).data;
  const mask=new Uint8Array(size*size);
  for(let i=0;i<mask.length;i++)mask[i]=rgba[i*4+3];
  return reliefPoints(mask,size,count);
}

export const grainCount=40960,atlasWidth=512;
export async function emblemAtlas(){
  const size=512;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const atlas=new Float32Array((grainCount*emblems.length+digitCount)*4);
  const images=await Promise.all(emblems.map(async({id})=>{
    const img=new Image();
    img.src='assets/'+id+'.svg';
    await img.decode();
    return img;
  }));
  images.forEach((img,j)=>{
    if(emblems[j].id==='film'){
      const film=filmRelief(ctx,img,sampleCanvas,grainCount);
      atlas.set(film.subarray(0,grainCount*4),j*grainCount*4);
      atlas.set(film.subarray(grainCount*4),emblems.length*grainCount*4);
      return;
    }
    const scale=(size-6)/Math.max(img.width,img.height);
    const w=img.width*scale,h=img.height*scale;
    ctx.clearRect(0,0,size,size);
    ctx.drawImage(img,(size-w)/2,(size-h)/2,w,h);
    atlas.set(sampleCanvas(ctx,grainCount),j*grainCount*4);
  });
  return atlas;
}
