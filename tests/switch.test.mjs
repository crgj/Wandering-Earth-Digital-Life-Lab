import test from 'node:test';
import assert from 'node:assert/strict';
import {selectArchive} from '../site/selection.js';

test('同一角色重复调阅只读一次，下载与解码完成前不开始切换，取消后不能抢回画面',async()=>{
  const downloads=[],shown=[];
  const select=selectArchive(key=>new Promise(resolve=>downloads.push(()=>resolve(key))),key=>shown.push(key));
  const first=select(0),again=select(0);
  assert.equal(downloads.length,1);
  assert.deepEqual(shown,[]);
  downloads[0]();
  await Promise.all([first,again]);
  const next=select(1);
  assert.deepEqual(shown,[0]);
  select.cancel();
  downloads[1]();
  await next;
  assert.deepEqual(shown,[0]);
});

test('快速切换只展示最后选定的档案，加载失败时仍保留当前模型',async()=>{
  let finish;
  const shown=[];
  const pending=new Promise(resolve=>{finish=resolve});
  const select=selectArchive(key=>key===2?pending:key===4?Promise.reject(new Error('missing')):Promise.resolve(key),
      value=>shown.push(value));
  await select(1);
  const stale=select(2);
  await select(3);
  finish(2);
  await stale;
  await assert.rejects(select(4),/missing/);
  assert.deepEqual(shown,[1,3]);
});
