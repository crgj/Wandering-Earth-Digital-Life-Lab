import http from 'node:http';
import {spawn} from 'node:child_process';
import {pipeline} from 'node:stream';
import {createReadStream} from 'node:fs';
import {stat,readFile} from 'node:fs/promises';
import {gzip,brotliCompress,constants} from 'node:zlib';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root=fileURLToPath(new URL('./site/',import.meta.url));
const types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.sog':'application/octet-stream','.glb':'model/gltf-binary'};
const br=promisify(brotliCompress);
const encoders={
  br:data=>br(data,{params:{[constants.BROTLI_PARAM_QUALITY]:5}}),
  gzip:promisify(gzip)
};
const cache=new Map();
function encodingFor(header=''){
  const preferences=new Map();
  for(const part of header.toLowerCase().split(',')){
    const [codec,q='1']=part.trim().split(/\s*;\s*q\s*=\s*/);
    preferences.set(codec,Number(q));
  }
  let best='',score=preferences.get('identity')??0;
  for(const codec of Object.keys(encoders)){
    const q=preferences.get(codec)??preferences.get('*')??0;
    if(q>0&&q<=1&&(q>score||(!best&&q===score))){best=codec;score=q}
  }
  return best;
}
function compressed(file,tag,encoding){
  const key=encoding+':'+file;
  const hit=cache.get(key);
  if(hit?.tag===tag)return hit.bytes;
  const bytes=readFile(file).then(encoders[encoding]).catch(error=>{
    if(cache.get(key)?.bytes===bytes)cache.delete(key);
    throw error;
  });
  cache.set(key,{tag,bytes});
  return bytes;
}
export const server=http.createServer(async(req,res)=>{
  try{
    const name=decodeURIComponent(new URL(req.url,'http://localhost/').pathname);
    const file=path.resolve(root,'.'+(name==='/'?'/index.html':name));
    const type=types[path.extname(file)];
    if(!file.startsWith(root)||!type) throw Error();
    const info=await stat(file);
    if(!info.isFile()) throw Error();
    const encoding=/\.(js|css|html|svg|glb)$/.test(file)?encodingFor(req.headers['accept-encoding']):'';
    const tag='"'+info.size+'-'+info.mtimeMs+(encoding?'-'+encoding:'')+'"';
    const headers={'Content-Type':type,'Cache-Control':'no-cache','Vary':'Accept-Encoding','ETag':tag};
    if(req.headers['if-none-match']===tag){res.writeHead(304,headers);res.end();return}
    if(encoding){
      const data=await compressed(file,tag,encoding);
      res.writeHead(200,{...headers,'Content-Encoding':encoding,'Content-Length':data.length});
      res.end(data);
      return;
    }
    res.writeHead(200,{...headers,'Content-Length':info.size});
    if(req.method==='HEAD'){res.end();return}
    // Propagate cancelled portrait transfers back to the file descriptor.
    pipeline(createReadStream(file),res,()=>{});
  }catch{res.writeHead(404);res.end('Not found')}
});
const port=Number(process.argv.find(arg=>arg.startsWith('--port='))?.slice(7)??8753);
const url='http://127.0.0.1:'+port+'/';
function ready(){
  console.log('Digital Life Lab   '+url);
  if(process.argv.includes('--open')&&process.platform==='win32'){
    spawn('explorer.exe',[url],{windowsHide:true,stdio:'ignore'}).unref();
  }
}
server.on('error',async error=>{
  if(error.code==='EADDRINUSE'){
    try{
      const response=await fetch(url,{signal:AbortSignal.timeout(1800),redirect:'error'});
      if(response.ok&&(await response.text()).includes('中国科学院数字生命研究所｜流浪地球纪念站')){
        ready();return;
      }
    }catch{}
  }
  console.error(error.message);process.exitCode=1;
});
if(process.argv[1]===fileURLToPath(import.meta.url))server.listen(port,'127.0.0.1',ready);
