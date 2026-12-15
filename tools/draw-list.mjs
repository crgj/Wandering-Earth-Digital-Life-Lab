// Binary helper for draw_streams.py. Use the exact JS sampling math and
// original calibrated lens, including Float32 rounding at the bin boundaries.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {views} from '../site/lib/views.js';
import {mobileBudget,desktopBudget} from '../site/fps.js';
import {portraitLens} from '../site/lib/sog.js';
import {baseChannels,splatBin,unpack} from '../site/lib/splat-data.js';

const input=readFileSync(0);
let cursor=0;
function block(){
  const size=input.readUInt32LE(cursor);
  cursor+=4;
  const bytes=input.subarray(cursor,cursor+size);
  cursor+=size;
  return new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength);
}
const meta=JSON.parse(new TextDecoder().decode(block()));
const item={view:views[process.argv[2]]};
if(!item.view)throw Error('Run tools/calibrate.py for '+process.argv[2]);
const lens=portraitLens(item,meta);
const maps=[];
while(cursor<input.length)maps.push(block());
const budgets=[mobileBudget,desktopBudget];
const flags=new Uint8Array(meta.count*3);
// Compare the actual SH vectors addressed by every rendered row. The new
// transport is free to change dictionary addresses but never their values.
function renderedDigest(data,indices,coeffs){
  const vectors=new Float32Array(indices.length*32);
  const values=data.slice();
  for(let i=0;i<indices.length;i++){
    const slot=i*16+3;
    const start=values[slot]*32;
    if(start+32>coeffs.length)throw Error('Invalid SH label');
    vectors.set(coeffs.subarray(start,start+32),i*32);
    values[slot]=0;
  }
  return createHash('sha256').update(values).update(indices).update(vectors).digest('hex');
}
const rendered=[],compensation=[];
const digests=budgets.map((budget,mode)=>{
  const n=baseChannels.length,offset=n+1+mode*n;
  const tile=meta.draw?.layout==='paired'
    ?[...maps.slice(0,n+1),...maps.slice(offset,offset+n)]:maps;
  const {data,indices,coeffs}=unpack(meta,lens,tile,budget);
  rendered.push(renderedDigest(data,indices,coeffs));
  const hash=createHash('sha256').update(data).update(indices).update(coeffs);
  if(indices.length!==budget)throw Error('Drawing budget exceeds available samples');
  const weights=new Uint8Array(256);
  for(let i=0;i<indices.length;i++){
    weights[splatBin(data,i*16)]=indices[i]>>>24;
    const k=data[i*16+7]*3;
    flags[k]|=1<<mode;
    flags[k+mode+1]=indices[i]>>>24;
  }
  compensation.push([...weights]);
  return hash.digest('hex');
});
const header={draw:{mobile:budgets[0],desktop:budgets[1],compensation},digests,rendered};
process.stdout.write(JSON.stringify(header)+'\n');
process.stdout.write(flags);
