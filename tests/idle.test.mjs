import {test} from 'node:test';
import assert from 'node:assert/strict';
import {idleField} from '../site/idle-field.js';

test('长时间展示肖像保持高斯材质，只有主动操作才改变展示模式',()=>{
  const field=idleField();
  for(let i=0;i<600;i++)assert.equal(field.step(.05),1);
  field.showPortrait();
  assert.equal(field.step(1),0);
  for(let i=0;i<1200;i++){
    assert.equal(field.step(.05),0);
    assert.equal(field.beads??0,0);
  }
  field.showLogo();
  const half=field.step(.64);
  assert.ok(half>0&&half<1);
  assert.equal(field.step(1),1);
  field.showPortrait();
  assert.equal(field.step(.05,true),0);
});
