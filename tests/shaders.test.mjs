import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import * as T from 'three';
import {hiddenKitten} from '../site/kitten.js';

test('右侧草坪的奶牛猫能通过 WebGL 2 着色器编译',t=>{
  const bed=new T.Group();
  hiddenKitten(bed,{},0,0);
  const {fragmentShader}=bed.getObjectByName('Garden/kitten').material;
  // The ES 3.00 grammar reserves these identifiers even on older drivers.
  assert.doesNotMatch(fragmentShader,/\b(?:patch|sample|input|output|filter|active)\b/);
  const input=`#version 300 es
precision highp float;
#define varying in
out vec4 pc_fragColor;
#define gl_FragColor pc_fragColor
${fragmentShader}`;
  const r=spawnSync('glslangValidator',['--stdin','-S','frag'],{input,encoding:'utf8',windowsHide:true});
  if(r.error?.code==='ENOENT')return t.diagnostic('未安装 glslangValidator，仅执行 WebGL 2 保留字检查');
  assert.equal(r.status,0,r.stdout+r.stderr);
});
