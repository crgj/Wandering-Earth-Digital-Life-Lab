export const inverseLog=v=>Math.sign(v)*Math.expm1(Math.abs(v));

const binFor=weight=>Math.max(0,Math.min(255,192+Math.floor(Math.log2(weight)*4)));
const projectedArea=(x,y,z,opacity)=>opacity*Math.sqrt((x*y)**2+(y*z)**2+(z*x)**2);

// This uses exactly the Float32 scales and opacity that the sampler used.
// All samples in one bin have the same inclusion probability for a given tier.
export function splatBin(data,k){
  return binFor(projectedArea(data[k+4],data[k+5],data[k+6],data[k+15]));
}

// The draw list is immutable across views. Its low 24 bits address the original
// texture, the high byte encodes 1 - inclusion probability for opacity weighting.
export function drawList(total,budget,weightAt){
  if(total<=budget)return Uint32Array.from({length:total},(_,i)=>i);
  if(total>0x1000000)throw Error('肖像超出索引范围');
  // The RMS projected ellipse area over uniform view directions is proportional
  // to hypot(x*y,y*z,z*x). Sample by the square root of its opacity-weighted
  // area. Log bins let us normalise capped probabilities without sorting.
  const bin=new Uint8Array(total),population=new Uint32Array(256);
  for(let i=0;i<total;i++){
    const weight=weightAt(i);
    bin[i]=binFor(weight);
    population[bin[i]]++;
  }
  const scores=Float64Array.from(population,(_,i)=>2**((i-192)/8));
  let mass=population.reduce((sum,n,i)=>sum+n*scores[i],0);
  let remaining=budget;
  const rates=new Float64Array(256);
  for(let i=255;i>=0;i--){
    if(!population[i])continue;
    const rate=rates[i]=Math.min(1,remaining*scores[i]/mass);
    remaining-=population[i]*rate;
    mass-=population[i]*scores[i];
  }
  // Systematic sampling with a fixed phase. Each interval of length p <= 1
  // can cross at most one integer. Total probability adds up to the budget.
  let cursor=.5,n=0;
  const ids=new Uint32Array(budget);
  for(let i=0;i<total;i++){
    const p=rates[bin[i]];
    cursor+=p;
    if(cursor<1)continue;
    cursor-=1;
    ids[n++]=i|(Math.round(255*(1-p))<<24);
  }
  return ids.subarray(0,n);
}

// Keep the worker's flat array order identical for blob creation and decoding.
export const baseChannels=['lo','hi','scales','rotation','sh','centroids','labels'];
const legacyPatch=baseChannels.filter(name=>name!=='centroids');
export function patchChannels(draw,budget){
  if(draw?.layout==='paired')return baseChannels;
  return draw&&budget===draw.desktop?legacyPatch:[];
}
function channels(names,maps,offset){
  return Object.fromEntries(names.map((name,i)=>[name,maps[offset+i]]));
}

// Decode just the selected splats. Keep float32 weights identical to the full
// expansion. Slot 7 carries the source ID used by the original animation.
export function unpack(meta,lens,maps,budget){
  const base=channels(baseChannels,maps,0);
  const {scales,sh,centroids}=base;
  const draw=maps[baseChannels.length];
  // Paired files contain the intersection followed by one disjoint tier.
  // Legacy files use the complete mobile set followed by a desktop supplement.
  const paired=meta.draw?.layout==='paired';
  const patch=patchChannels(meta.draw,budget);
  const extra=channels(patch,maps,baseChannels.length+1);
  // draw.r contains two membership bits. Older tiles also store the
  // per-row opacity compensation in G and B instead of a per-bin table.
  const mobile=1,desktop=2;
  const mode=meta.draw&&budget===meta.draw.desktop?desktop:mobile;
  const compensation=meta.draw?.compensation?.[mode-1];
  if(meta.draw){
    const validBudget=mode===desktop||budget===meta.draw.mobile;
    if(!validBudget||!draw||draw.length<4*meta.count||patch.some(name=>!extra[name]))
      throw Error('肖像分层数据不完整');
  }
  const {halfHeight,pivot,shift}=lens;
  const min=meta.means.mins,max=meta.means.maxs;
  const size=Float32Array.from(meta.scales.codebook,v=>Math.exp(v)/halfHeight);
  const opacity=Float32Array.from({length:256},(_,v)=>(1.25*v/255)**2);
  const color=Float32Array.from(meta.sh0.codebook,v=>.5+.28209479*v);
  const indices=meta.draw?new Uint32Array(budget):drawList(meta.count,budget,i=>{
    const j=4*i;
    const x=size[scales[j]],y=size[scales[j+1]],z=size[scales[j+2]];
    return projectedArea(x,y,z,opacity[sh[j+3]]);
  });
  const width=1024,height=Math.ceil(indices.length*4/width);
  const data=new Float32Array(width*height*4);
  // Merge in source order. A legacy desktop pass must also advance over
  // mobile-only rows present in its base tile.
  let baseRow=0,extraRow=0,i=0;
  const firstUse=meta.draw?.labels==='first-use';
  let sharedLabel=0,patchLabel=centroids.length/32;
  const total=meta.draw?meta.count:indices.length;
  for(let row=0;row<total;row++){
    let src=row,j,tile=base;
    if(meta.draw){
      const flags=draw[row*4];
      const inBase=paired?flags===(mobile|desktop):flags&mobile;
      if(inBase)j=4*baseRow++;
      if(!(flags&mode))continue;
      if(!inBase){j=4*extraRow++;tile=extra}
      if(!compensation)indices[i]=draw[row*4+mode]<<24;
    }else{
      src=indices[i]&0xffffff;
      j=src*4;
    }
    const k=i*16;
    let len2=0;
    for(let c=0;c<3;c++){
      const packed=(tile.hi[j+c]*256+tile.lo[j+c])/65535;
      const v=min[c]+packed*(max[c]-min[c]);
      data[k+c]=(inverseLog(v)-pivot[c]-shift[c])/halfHeight;
      data[k+4+c]=size[tile.scales[j+c]];
      const q=(tile.rotation[j+c]-128)/127;
      data[k+8+c]=q;len2+=q*q;
      data[k+12+c]=color[tile.sh[j+c]];
    }
    const len=Math.sqrt(len2),angle=len*Math.PI/2,factor=len?Math.sin(angle)/len:0;
    for(let c=0;c<3;c++)data[k+8+c]*=factor;
    data[k+11]=Math.cos(angle);
    // Each tile numbers new SH vectors in order of appearance. Explicit
    // references are one-based, including patch references to shared rows.
    let label=tile.labels[j]+tile.labels[j+1]*256+tile.labels[j+2]*65536;
    if(firstUse)label=label?label-1:(tile===base?sharedLabel++:patchLabel++);
    data[k+3]=label;
    data[k+7]=src;
    data[k+15]=opacity[tile.sh[j+3]];
    const weight=compensation?compensation[splatBin(data,k)]:indices[i]>>>24;
    indices[i]=(weight<<24)|i;
    i++;
  }
  if(i!==indices.length)throw Error('肖像绘制数量不匹配');
  // Each part of the SH table ends on a whole 512-texel scanline.
  const coeffs=new Float32Array(centroids.length+(paired?extra.centroids.length:0));
  const table=new Float32Array(256);
  table.set(meta.shN.codebook);
  table.fill(meta.shN.codebook.at(-1),meta.shN.codebook.length);
  for(let j=0;j<centroids.length;j++)coeffs[j]=table[centroids[j]];
  if(paired){
    for(let j=0;j<extra.centroids.length;j++)coeffs[centroids.length+j]=table[extra.centroids[j]];
  }
  return {data,width,height,coeffs,indices};
}
