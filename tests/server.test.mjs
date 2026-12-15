import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {Writable} from 'node:stream';
import {readFile} from 'node:fs/promises';
import {archives} from '../site/archives.js';
import {server} from '../server.mjs';

test('脚本、矢量标志和骨架可压缩传输并按版本重验，SOG 保留准确进度',async t=>{
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>{server.close();server.closeAllConnections()});
  const request=(name,headers)=>fetch('http://127.0.0.1:'+server.address().port+'/'+name,{headers});
  for(const name of ['vendor/three.module.min.js','assets/crew.glb','assets/idlc.svg']){
    const plain=await readFile('site/'+name);
    const r=await request(name,{'Accept-Encoding':'gzip'});
    assert.equal(r.headers.get('content-encoding'),'gzip');
    assert.ok(Number(r.headers.get('content-length'))<plain.length*.55);
    assert.deepEqual(Buffer.from(await r.arrayBuffer()),plain);
    const cached=await request(name,{'If-None-Match':r.headers.get('etag'),'Accept-Encoding':'gzip'});
    assert.equal(cached.status,304);
    const br=await request(name,{'Accept-Encoding':'gzip, br','If-None-Match':r.headers.get('etag')});
    assert.equal(br.status,200);
    assert.equal(br.headers.get('content-encoding'),'br');
    assert.equal(br.headers.get('vary'),'Accept-Encoding');
    assert.notEqual(br.headers.get('etag'),r.headers.get('etag'));
    assert.deepEqual(Buffer.from(await br.arrayBuffer()),plain);
    const hit=await request(name,{'Accept-Encoding':'br','If-None-Match':br.headers.get('etag')});
    assert.equal(hit.status,304);
    for(const enc of ['br;q=0, gzip','gzip, br;q=0.4']){
      const other=await request(name,{'Accept-Encoding':enc});
      assert.equal(other.headers.get('content-encoding'),'gzip');
      await other.arrayBuffer();
    }
    const raw=await request(name,{'Accept-Encoding':'gzip;q=0, br;q=0'});
    assert.equal(raw.headers.get('content-encoding'),null);
    assert.deepEqual(Buffer.from(await raw.arrayBuffer()),plain);
  }
  const r=await request(archives[0].src,{'Accept-Encoding':'gzip, br'});
  assert.equal(r.headers.get('content-encoding'),null);
  assert.equal((await r.arrayBuffer()).byteLength,Number(r.headers.get('content-length')));
});

test('快速换人中断 SOG 下载时关闭服务端源文件',{timeout:4000},async()=>{
  const response=new Writable({
    write(chunk,encoding,done){this.destroy();done()}
  });
  response.writeHead=status=>assert.equal(status,200);
  const piped=once(response,'pipe');
  server.emit('request',{url:'/'+archives[0].src,headers:{}},response);
  const [source]=await piped;
  await new Promise(resolve=>source.once('close',resolve));
  assert.ok(source.closed&&source.destroyed);
  assert.ok(source.bytesRead<1000000);
});
