import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {archives} from '../site/archives.js';
import {entries} from '../site/lib/sog.js';
import {unpack} from '../site/lib/splat-data.js';
import {renderProfile} from '../site/fps.js';

test('两档只传共用行和本档差量，含球谐的六份肖像满足分端传输预算',async()=>{
  let mobile=0,desktop=0;
  for(const item of archives){
    const read=src=>readFile(new URL('../site/'+src,import.meta.url));
    const phone=await read(item.mobile);
    const base=await read(item.src);
    const extra=await read(item.extra);
    assert.ok(base.length+phone.length<1_400_000,item.id+' 手机单人预算');
    assert.ok(base.length+extra.length<1_800_000,item.id+' 桌面单人预算');
    mobile+=base.length+phone.length;
    desktop+=base.length+extra.length;
    const zip=buf=>entries(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength));
    const files=zip(base),patch=zip(extra),small=zip(phone);
    const meta=JSON.parse(new TextDecoder().decode(files.get('meta.json')));
    assert.equal(meta.draw.mobile,renderProfile(390,844,true).budget);
    assert.equal(meta.draw.desktop,renderProfile(1280,720,false).budget);
    assert.ok(files.has('draw.webp'));
    for(const name of [...meta.means.files,...meta.scales.files,...meta.quats.files,...meta.sh0.files,...meta.shN.files]){
      assert.ok(files.has(name)&&patch.has(name)&&small.has(name));
    }
  }
  assert.ok(mobile<7_950_000,'手机合计 '+mobile);
  assert.ok(desktop<10_300_000,'桌面合计 '+desktop);
});

test('两档传输还原原始显示顺序、动画编号、透明度补偿和二阶球谐',()=>{
  const table=Array.from({length:256},(_,i)=>i/255);
  const meta={count:16,means:{mins:[-1,-1,-1],maxs:[1,1,1]},scales:{codebook:table},sh0:{codebook:table},shN:{codebook:table}};
  const maps=Array.from({length:7},(_,k)=>Uint8Array.from({length:64},(_,i)=>(i*31+k*3)%256));
  const lens={halfHeight:1,pivot:[0,0,0],shift:[0,0,0]};
  const expected=[unpack(meta,lens,maps,7),unpack(meta,lens,maps,10)];
  const draw=new Uint8Array(64);
  for(const [mode,{data,indices}] of expected.entries()){
    for(let i=0;i<indices.length;i++){
      const src=data[i*16+7];
      draw[4*src]|=1<<mode;
      draw[4*src+1+mode]=indices[i]>>>24;
    }
  }
  const tile=(map,extra)=>map.filter((_,i)=>{
    const flag=draw[i&~3];
    return extra?flag===2:flag&1;
  });
  const base=maps.map((map,i)=>i===5?map:tile(map,false));
  const patch=maps.filter((_,i)=>i!==5).map(map=>tile(map,true));
  const header={...meta,draw:{mobile:7,desktop:10}};
  for(const [mode,budget] of [7,10].entries()){
    const result=unpack(header,lens,[...base,draw,...(mode?patch:[])],budget);
    assert.deepEqual(result,expected[mode]);
  }
  assert.throws(()=>unpack(header,lens,[...base,draw],10));
});

test('共用包只传两位归属，按面积档位恢复两端各自的透明度补偿',()=>{
  const table=[0];
  const meta={count:4,means:{mins:[0,0,0],maxs:[1,1,1]},scales:{codebook:table},
    sh0:{codebook:table},shN:{codebook:[0,1]},
    draw:{layout:'paired',mobile:2,desktop:3,compensation:[Array(256).fill(33),Array(256).fill(17)]}};
  const maps=n=>{
    const arrays=Array.from({length:7},()=>new Uint8Array(4*n));
    arrays[3].fill(128);
    arrays[4].fill(0);
    arrays[5]=new Uint8Array(512*4);
    return arrays;
  };
  const common=maps(1),draw=Uint8Array.from([1,3,2,2].flatMap(f=>[f,f,f,255]));
  const lens={halfHeight:1,pivot:[0,0,0],shift:[0,0,0]};
  for(const [budget,order,weight] of [[2,[0,1],33],[3,[1,2,3],17]]){
    const patch=maps(budget-1);
    patch[5].fill(1);
    patch[6][0]=64;
    const result=unpack(meta,lens,[...common,draw,...patch],budget);
    assert.deepEqual([...result.indices].map(id=>id>>>24),order.map(()=>weight));
    assert.deepEqual(order.map((_,i)=>result.data[i*16+7]),order);
    assert.deepEqual(order.map((_,i)=>result.coeffs[result.data[i*16+3]*32]),budget===2?[1,0]:[0,1,0]);
    assert.throws(()=>unpack(meta,lens,[...common,draw],budget));
  }
});

test('球谐索引按首次引用还原，共用表和差量表独立计数且可交错重用',()=>{
  const table=[0];
  const meta={count:7,means:{mins:[0,0,0],maxs:[1,1,1]},scales:{codebook:table},
    sh0:{codebook:table},shN:{codebook:[0]},draw:{layout:'paired',labels:'first-use',mobile:6,desktop:5}};
  function tile(labels){
    const maps=Array.from({length:7},()=>new Uint8Array(labels.length*4));
    maps[5]=new Uint8Array(512*4);
    labels.forEach((n,i)=>{maps[6][i*4]=n});
    return maps;
  }
  const common=tile([0,0,1,2]),draw=Uint8Array.from([3,1,3,1,2,3,3].flatMap(f=>[f,0,0,255]));
  const lens={halfHeight:1,pivot:[0,0,0],shift:[0,0,0]};
  for(const [labels,expected] of [[[0,65],[0,64,1,64,0,1]],[[1],[0,1,0,0,1]]]){
    const {data}=unpack(meta,lens,[...common,draw,...tile(labels)],expected.length);
    assert.deepEqual(expected.map((_,i)=>data[i*16+3]),expected);
  }
});

test('手机和桌面分别并行请求共用包和专属包，取消时停止两条传输',async t=>{
  const {fetchPortrait}=await import('../site/portrait.js');
  for(const [w,h,coarse] of [[390,844,true],[1440,900,false]]){
    const controller=new AbortController(),paths=[];
    t.mock.method(globalThis,'fetch',(path,{signal})=>new Promise((_,reject)=>{
      paths.push(path);
      signal.addEventListener('abort',()=>reject(signal.reason),{once:true});
    }));
    const item=archives[0];
    const loading=fetchPortrait(item,controller.signal,{},()=>{},renderProfile(w,h,coarse));
    controller.abort();
    await assert.rejects(loading,{name:'AbortError'});
    assert.deepEqual(paths,[item.src,coarse?item.mobile:item.extra]);
    t.mock.restoreAll();
  }
});

test('桌面补充包失败仍报告原错误，同时终止未完成的基础包',async t=>{
  const {fetchPortrait}=await import('../site/portrait.js');
  const {selectArchive}=await import('../site/selection.js');
  let aborted=false;
  t.mock.method(globalThis,'fetch',async(path,{signal})=>{
    if(path===archives[0].extra)return new Response(null,{status:404});
    return new Promise((_,reject)=>{
      signal.addEventListener('abort',()=>{aborted=true;reject(signal.reason)},{once:true});
    });
  });
  const select=selectArchive((i,signal)=>fetchPortrait(archives[i],signal,{}),()=>assert.fail());
  await assert.rejects(select(0),/HTTP 404/);
  assert.equal(aborted,true);
});
