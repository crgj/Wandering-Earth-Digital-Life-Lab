import test from 'node:test';
import assert from 'node:assert/strict';
import {frameRate} from '../site/fps.js';

test('FPS 按实际时间统计，满一秒才发布，低帧率不使用动画的截断时间',()=>{
  const fps=frameRate();
  assert.equal(fps.frame(0),null);
  for(let i=1;i<60;i++)assert.equal(fps.frame(1000*i/60),null);
  assert.equal(fps.frame(1000),60);
  assert.equal(fps.frame(1600),null);
  assert.equal(fps.frame(2220),2);
  assert.equal(fps.frame(2260),null);
});

test('离开页面后清空旧窗口，返回时从第一帧重新计算',()=>{
  const fps=frameRate();
  fps.frame(120);
  fps.frame(220);
  fps.reset();
  assert.equal(fps.frame(92500),null);
  for(let i=1;i<25;i++)fps.frame(92500+40*i);
  assert.equal(fps.frame(93500),25);
});

test('偶发卡顿不触发降档，持续低帧率才降低三维分辨率并在恢复后逐档回升',async()=>{
  const {resolutionScale}=await import('../site/fps.js');
  const sample=resolutionScale();
  assert.equal(sample(19),1);
  assert.equal(sample(42),1);
  assert.equal(sample(23),1);
  assert.ok(sample(24)<1);
  for(let i=0;i<15;i++)assert.ok(sample(10)>=.75);
  for(let i=0;i<14;i++)sample(60);
  assert.equal(sample(60),1);
});
