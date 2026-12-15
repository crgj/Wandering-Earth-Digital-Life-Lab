import test from 'node:test';
import assert from 'node:assert/strict';
import {timeLeft,projector} from '../site/countdown.js';

test('上映日按北京时间 2027-02-06 零点结算，中途唤醒按绝对时间重新计算',()=>{
  const at=t=>timeLeft(Date.parse(t));
  assert.deepEqual(at('2026-12-15T00:00:00+08:00').values,[53,0,0,0]);
  assert.deepEqual(at('2026-12-14T00:00:00+08:00').values,[54,0,0,0]);
  assert.equal(at('2026-12-14T13:54:56Z').label,'53 天 02:05:04');
  assert.equal(at('2027-02-05T15:59:59.920Z').label,'00 天 00:00:01');
  for(const stamp of ['2027-02-06T00:00:00+08:00','2027-08-11T16:22:05Z']){
    assert.equal(at(stamp).released,true);
    assert.equal(at(stamp).label,'上映日已到');
    assert.deepEqual(at(stamp).values,[0,0,0,0]);
  }
});

test('投影和返回沿用前一份档案或标志，连续操作可逆，减弱动画时直接切换',()=>{
  const p=projector();
  assert.equal(p.active,false);
  p.show(false);
  assert.equal(p.active,true);
  assert.equal(p.previousLogo,false);
  const mid=p.step(.5,false);
  assert.ok(mid>0&&mid<1);
  p.hide();
  assert.equal(p.step(.6,false),0);
  p.show(true);
  assert.equal(p.previousLogo,true);
  assert.equal(p.step(0,true),1);
  p.hide();
  assert.equal(p.step(0,true),0);
});
