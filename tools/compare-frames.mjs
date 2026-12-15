import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs/promises';
if(!process.argv[2])throw Error('Pass the previous site directory as the first argument.');
const roots={old:path.resolve(process.argv[2]),new:path.resolve('site')};
const types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.sog':'application/octet-stream','.glb':'model/gltf-binary'};
// Serve isolated copies in adjacent frames. Synchronise the GPU at the end
// of each frame, swap which version draws first, exclude start-up and uploads.
const insert=`  const gl=renderer.getContext(),pixel=new Uint8Array(4);
  // Compare the same UEG seal even if the default carousel has changed.
  const first=emblems.findIndex(mark=>mark.id==='ueg');
  for(let i=0;i<first;i++)sculpture.next(true);
  function renderFrame(dt){
    tick(last+dt);
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
  }
  parent.postMessage({ready:location.pathname},location.origin);
  addEventListener('message',e=>{
    if(e.source!==parent||e.origin!==location.origin)return;
    if(e.data.start){
      select(0);
      const ready=()=>{if(pending!==-1)requestAnimationFrame(ready);else parent.postMessage({ready:location.pathname},location.origin)};
      renderFrame(180);
      const bind=()=>{renderFrame(170);if(displayed===-1)requestAnimationFrame(bind);else ready()};
      requestAnimationFrame(bind);
    }else{
      sweep=e.data.sweep||0;
      if(e.data.sync){
        time=e.data.sync;
        last=broadcastStart+1000*time;
      }
      const start=performance.now();
      renderFrame(e.data.dt);
      parent.postMessage({time:performance.now()-start,width:canvas.width,height:canvas.height},location.origin);
    }
  });`;
const comparison=String.raw`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>渲染耗时对照</title><style>body{background:#14181e;color:#fff}iframe{width:1280px;height:720px;position:absolute;top:130px;transform-origin:top left;transform:scale(.47);border:0}pre{font-size:15px}</style></head><body><pre id="notes">Comparing two renderers at 1280×720</pre>
<script>
const ready=new Set(),names=['old','new'],n=24;
let frame=0,stage=0,step=0,values=[[],[]];
const report=t=>document.getElementById('notes').textContent+='\n'+t;
const next=()=>{const id=(frame%2)^step;frames[id].postMessage({dt:frame<10?300:1000/30,sync:frame?0:2+stage*4,sweep:stage===2?.22*Math.sin(frame*.18):0},location.origin)};
function summary(a){
  const sorted=[...a].sort((a,b)=>a-b);
  return 'median '+((sorted[n/2-1]+sorted[n/2])/2).toFixed(2)+'ms, mean '+(a.reduce((x,y)=>x+y,0)/n).toFixed(2)+'ms';
}
addEventListener('message',e=>{
 if(e.origin!==location.origin)return;
 if(e.data.ready){
  ready.add(e.data.ready);if(ready.size===2){report(stage?'portrait':'logo');next()}
  return;
 }
 if(typeof e.data.time!=='number')return;
 if(e.data.width!==1280||e.data.height!==720){report('size mismatch');return}
 if(frame>=10)values[(frame%2)^step].push(e.data.time);
 if(step===0){step=1;next();return}
 step=0;frame++;
 if(frame===n+10){
   report(names.map((name,j)=>name+' '+summary(values[j])).join(' | '));
   if(stage===2){report('DONE');return}
   stage++;ready.clear();values=[[],[]];frame=0;
   if(stage===2){report('orbit');next();return}
   for(let i=0;i<2;i++)frames[i].postMessage({start:1},location.origin);
 }else requestAnimationFrame(next);
});
</script><iframe src="/old/" style="left:10px"></iframe><iframe src="/new/" style="left:625px"></iframe></body></html>`;
const server=http.createServer(async(req,res)=>{
 try{
 if(req.url==='/mobile-check.html'){
   const check=await fs.readFile('tools/mobile-check.html','utf8');
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
   res.end(check);return;
 }
 const [mode,...parts]=new URL(req.url,'http://localhost').pathname.slice(1).split('/');
 if(!mode){res.writeHead(200,{'Content-Type':'text/html'});const phone=new URL(req.url,'http://localhost').searchParams.has('phone');
 res.end(phone?comparison.replaceAll('1280','390').replaceAll('720','844').replace('625px','315px').replace('scale(.47)','scale(.65)'):comparison);return}
 const check=mode==='check';
 if(!check&&!Object.hasOwn(roots,mode))throw Error();
 const root=check?roots.new:roots[mode],name=parts.join('/')||'index.html',file=path.resolve(root,name);
 const type=types[path.extname(file)];if(!type||!file.startsWith(root+path.sep))throw Error();
 let data=await fs.readFile(file);
 if(!check&&name==='lab.js')data=Buffer.from(data.toString()
   .replace('  function tick(now)', '  let sweep=0;\n  function tick(now)')
   .replace('    const reading=!!','    if(sweep){const axis=new T.Vector3(0,1,0);camera.position.applyAxisAngle(axis,sweep);camera.rotateOnWorldAxis(axis,sweep);camera.updateMatrixWorld()}\n    const reading=!!')
   .replace(/renderer\.setDrawingBufferSize\(w,h,[^\n]+/,'renderer.setDrawingBufferSize(w,h,1);')
   .replace(/renderer\.setPixelRatio\(Math\.min\(devicePixelRatio[^\n]+/,'renderer.setPixelRatio(1);').replace(/  const meter=frameRate\(\);[\s\S]*$/,insert+'\n  return true;\n}'));
 res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store','Content-Length':data.length});res.end(data);
 }catch{res.writeHead(404);res.end()}
});
server.listen(8768,'127.0.0.1',()=>console.log('http://127.0.0.1:8768/'));
setTimeout(()=>server.close(),2400000).unref();
