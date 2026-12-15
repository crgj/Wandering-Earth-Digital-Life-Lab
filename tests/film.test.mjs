import test from 'node:test';
import assert from 'node:assert/strict';
import {emblems,carousel,grainCount,atlasWidth} from '../site/emblems.js';

test('片名为首个全息标志，连续的 1 和 2 只占现有标志的一部分',async()=>{
  assert.equal(emblems[0].name,'流浪地球');
  const {digitCount}=await import('../site/film.js');
  assert.equal(digitCount%atlasWidth,0);
  assert.ok(digitCount>=4096&&digitCount<grainCount/4);
  assert.equal(grainCount,40960);
});

test('数字形状一二往返，静态偏好或暂停会冻结进度，允许手动切换',async()=>{
  const {filmSequence,outline}=await import('../site/film.js');
  const chapter=filmSequence();
  assert.equal(chapter.step(0,true),0);
  assert.equal(chapter.step(2.9,true),0);
  const mid=chapter.step(.7,true);
  assert.ok(mid>0&&mid<1);
  assert.equal(chapter.step(9,false),mid);
  assert.equal(chapter.step(.4,true),1);
  assert.equal(chapter.step(4,true),0);
  chapter.next(true);
  assert.equal(chapter.step(1,false),1);
  chapter.next(false);
  assert.equal(chapter.step(1,true),0);
  assert.notEqual(outline(0),outline(1));
  assert.doesNotMatch(outline(mid),/NaN|undefined/);
});

test('点片名可从其他标志经粒子转场返回，换标中途点选不会跳帧',()=>{
  const cycle=carousel();
  cycle.step(16,true);
  cycle.film(false);
  const flying=cycle.step(.52,true);
  assert.equal(flying.from,2);
  assert.equal(flying.to,0);
  assert.ok(flying.blend>0&&flying.blend<1);
  assert.equal(cycle.step(1.2,true).index,0);
  cycle.next();cycle.step(.4,true);
  cycle.film(false);
  assert.ok(cycle.step(0,true).blend>0);
  assert.equal(cycle.step(3.3,true).index,0);
  cycle.next(true);cycle.film(true);
  assert.equal(cycle.step(0,false).index,0);
});
