import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {resolve} from 'node:path';
import {build} from 'esbuild';
import {REVISION} from 'three';
import * as engine from '../site/vendor/three.module.min.js';

test('浏览器入口使用单文件引擎，保留场景和插件依赖，gzip 后小于 150 KB',async()=>{
  const source=await readFile('site/vendor/three.module.min.js','utf8');
  assert.equal(engine.REVISION,REVISION);
  assert.equal(source.includes('three.core.min.js'),false,'引擎仍需要第二个核心文件');
  assert.ok(gzipSync(source).length<150_000);
  for(const symbol of ['WebGLRenderer','InstancedMesh','DataTexture','AnimationMixer','ShaderMaterial']){
    assert.equal(typeof engine[symbol],'function',symbol);
  }
});

test('浏览器只加载轻量插件，保留模型、反射和标注功能',async()=>{
  let bytes=0;
  for(const [name,symbol] of [['GLTFLoader','GLTFLoader'],['Reflector','Reflector'],['CSS3DRenderer','CSS3DRenderer'],['SkeletonUtils','clone']]){
    const path='site/vendor/'+name+'.js';
    const source=await readFile(path,'utf8');
    assert.equal(source.includes('three/addons/'),false,'静态站无法解析插件子路径');
    bytes+=gzipSync(source).length;
    const plugin=await import('../'+path);
    assert.equal(typeof plugin[symbol],'function');
  }
  assert.ok(bytes<18000,'插件体积 '+bytes);
});

test('按网页 import map 解析实际入口、工作线程与裁剪后的 Three.js',async()=>{
  const html=await readFile('site/index.html','utf8');
  const {imports}=JSON.parse(html.match(/<script type="importmap">(.+?)<\/script>/)[1]);
  const alias={three:resolve('site',imports.three)};
  const result=await build({
    entryPoints:['site/loading.js','site/lib/unpack-worker.js'],
    bundle:true,write:false,outdir:'check',format:'esm',platform:'browser',alias,
    metafile:true,logOverride:{'import-is-undefined':'error'}
  });
  const inputs=Object.keys(result.metafile.inputs);
  assert.ok(inputs.includes('site/vendor/three.module.min.js'));
  assert.ok(inputs.includes('site/vendor/GLTFLoader.js'));
  assert.ok(!inputs.some(file=>file.includes('node_modules/')));
});
