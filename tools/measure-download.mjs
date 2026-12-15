// Run from a project root, or pass the path of an unpacked release.
import {once} from 'node:events';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const root=resolve(process.argv[2]??'.');
const fromRoot=file=>pathToFileURL(resolve(root,file)).href;
const {server}=await import(fromRoot('server.mjs'));
const {archives}=await import(fromRoot('site/archives.js'));
const site=resolve(root,'site');
const shell=readdirSync(site,{recursive:true})
  .map(file=>file.replaceAll('\\','/'))
  .filter(file=>/\.(html|css|js|svg|glb|webp)$/.test(file)&&!file.startsWith('assets/equations/'));

server.listen(0,'127.0.0.1');
await once(server,'listening');
const url='http://127.0.0.1:'+server.address().port+'/';
async function measure(files,encoding){
  let bytes=0;
  for(const file of files){
    const response=await fetch(url+file,{headers:{'Accept-Encoding':encoding}});
    assert.equal(response.status,200,file);
    const length=Number(response.headers.get('content-length'));
    assert.ok(length>0,file);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),readFileSync(resolve(site,file)),file);
    bytes+=length;
  }
  return bytes;
}

try{
  const shellBytes={};
  for(const encoding of ['identity','gzip','br, gzip'])shellBytes[encoding]=await measure(shell,encoding);
  const portraits={};
  for(const [tier,patch] of [['mobile','mobile'],['desktop','extra']]){
    const sizes=[];
    for(const item of archives){
      sizes.push(await measure([item.src,item[patch]].filter(Boolean),'br, gzip'));
    }
    portraits[tier]={sizes,total:sizes.reduce((a,b)=>a+b,0)};
  }
  console.log(JSON.stringify({shellFiles:shell.length,shellBytes,portraits},null,2));
}finally{
  server.close();
  server.closeAllConnections();
}
