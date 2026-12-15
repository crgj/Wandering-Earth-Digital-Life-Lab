import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {emblems,carousel,reliefPoints} from '../site/emblems.js';

test('七枚本地徽标依次变形并循环，暂停与减少动态时保持当前徽标，仍可手动切换',()=>{
  const cycle=carousel();
  assert.ok(emblems.length>=6);
  const seen=[];
  for(const mark of emblems){
    assert.match(readFileSync('site/assets/'+mark.id+'.svg','utf8'),/<path/);
    const start=cycle.step(0,true);
    assert.equal(emblems[start.index],mark);
    seen.push(mark.name);
    assert.equal(cycle.step(30,false).index,start.index);
    assert.equal(cycle.step(5,true).index,start.index);
    const transition=cycle.step(2.2,true);
    assert.ok(transition.blend>0&&transition.blend<1);
    cycle.step(.8,true);
  }
  assert.equal(new Set(seen).size,emblems.length);
  assert.equal(cycle.step(0,true).index,0);
  cycle.next(true);
  assert.equal(cycle.step(10,false).index,1);
});

test('连点下一标志不会跳过粒子转场或卡在下一枚标志',()=>{
  const cycle=carousel();
  cycle.next();
  const now=cycle.step(1,true);
  assert.equal(now.index,1);
  cycle.next();
  assert.equal(cycle.step(0,true).blend,now.blend);
  assert.equal(cycle.step(2.4,true).index,2);
});

test('挤出轮廓保留镂空，有前后表面和侧壁，粒子位置可复现',()=>{
  const mask=new Uint8Array(64*64);
  for(let y=1;y<=62;y++)for(let x=1;x<=62;x++){
    if(Math.abs(x-32)>10||Math.abs(y-32)>10)mask[64*y+x]=255;
  }
  const p=reliefPoints(mask,64,4096);
  assert.equal(p.length,4*4096);
  assert.deepEqual(p,reliefPoints(mask,64,4096));
  let front=0,back=0,side=0;
  for(let i=0;i<p.length;i+=4){
    const [x,y,z]=p.subarray(i,i+3);
    assert.ok(Math.max(Math.abs(x),Math.abs(y))>1);
    if(z>.32)front++;
    if(z<-.32)back++;
    if(Math.abs(z)<.12)side++;
  }
  assert.ok(front>500&&back>500&&side>30);
});
