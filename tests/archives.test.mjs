import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {archives} from '../site/archives.js';
import {entries} from '../site/lib/sog.js';

test('每份人物档案都能独立读取缩略图和带二阶球谐的 SOG 肖像',async()=>{
  assert.ok(archives.length>1);
  assert.equal(new Set(archives.map(a=>a.id)).size, archives.length);
  const report=JSON.parse(await readFile('docs/portrait-sizes.json','utf8'));
  const streams=JSON.parse(await readFile('docs/draw-sizes.json','utf8'));
  for(const item of archives){
    const thumbnail=await readFile(new URL('../site/'+item.thumb,import.meta.url));
    assert.equal(thumbnail.toString('ascii',8,12),'WEBP');
    const buf=await readFile(new URL('../site/'+item.src, import.meta.url));
    const stats=report.find(r=>r.file===item.id+'.sog');
    const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
    const stream=streams.find(r=>r.file===stats.file);
    assert.equal(digest(buf),stream.baseSHA256);
    const extra=await readFile(new URL('../site/'+item.extra,import.meta.url));
    const mobile=await readFile(new URL('../site/'+item.mobile,import.meta.url));
    assert.equal(digest(mobile),stream.mobileSHA256);
    assert.equal(buf.byteLength+mobile.byteLength,stream.mobileBytes);
    assert.equal(digest(extra),stream.extraSHA256);
    assert.equal(buf.byteLength+extra.byteLength,stream.desktopBytes);
    assert.ok(stream.desktopBytes<stats.sourceBytes*.76,'单人网络传输预算');
    const parts=entries(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength));
    const meta=JSON.parse(new TextDecoder().decode(parts.get('meta.json')));
    assert.equal(meta.version,3);
    assert.equal(meta.shN.bands,2);
    assert.equal(meta.count,stats.count,'保留原档案高斯总量');
    for(const part of ['means','quats','scales','sh0','shN']){
      for(const name of meta[part].files) assert.ok(parts.get(name)?.length>0,name);
    }
    assert.ok(item.name && item.role && item.intro && item.story);
    assert.equal(item.view.up.length,3);
    assert.equal(item.view.back.length,3);
  }
});

test('本地重建所用的原始 SOG 文件与导入清单一致',{
  skip:existsSync('sogs')?false:'公开仓库不含原始 SOG'
},async()=>{
  const report=JSON.parse(await readFile('docs/portrait-sizes.json','utf8'));
  for(const item of report){
    const source=await readFile('sogs/'+item.file);
    assert.equal(source.byteLength,item.sourceBytes);
    assert.equal(createHash('sha256').update(source).digest('hex'),item.sourceSHA256);
  }
});
