import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {entries} from '../site/experiments.js';

test('七项实验的 TeX 公式都已生成可离线缩放的矢量图，源表达式与成品一致',()=>{
  for(const {id,equation} of entries){
    const source=readFileSync(new URL('../site/assets/equations/'+id+'.svg',import.meta.url),'utf8');
    const hash=createHash('sha256').update(equation).digest('hex');
    assert.ok(source.includes(hash),id+' 需要重新运行 node tools/equations.mjs');
    assert.match(source,/<path /);
    assert.doesNotMatch(source,/<(?:text|image|script)\b|(?:href|src)=['"](?!#)/);
    const [,w,h]=source.match(/viewBox=['"][-.\d]+ [-.\d]+ ([.\d]+) ([.\d]+)/);
    assert.ok(+w>0&&+h>0&&+w<160,id+' 公式行太宽');
  }
});
