import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInstability} from '../site/instability.js';
test('自动失稳只输出全局强度，扰动间隔不等，操作时暂停',()=>{
  const effect=createInstability(44);
  const starts=[];
  let active=false,lastEnd=0,peak=0;
  for(let frame=0;frame<2400;frame++){
    const strength=effect.step(.025,true);
    assert.ok(Number.isFinite(strength)&&strength>=0&&strength<=1);
    peak=Math.max(peak,strength);
    if(strength>0&&!active){
      assert.ok((frame-lastEnd)*.025>=2.95);
      starts.push(frame);
    }
    if(strength===0&&active)lastEnd=frame;
    active=strength>0;
  }
  assert.ok(starts.length>=4&&peak>.98);
  assert.ok(new Set(starts.slice(1).map((n,i)=>n-starts[i])).size>1);
  for(let i=0;i<100;i++)assert.equal(effect.step(.08,false),0);
});
