import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildAtrium} from '../site/atrium.js';
import {architectureLayer,liveLayer} from '../site/room-renderer.js';

test('中庭保留完整楼层与构件，实体建筑的顶点、索引和实例数据合计低于 1 MB',()=>{
  const scene=new T.Scene();
  buildAtrium(scene);
  const buffers=new Set();
  let faces=0;
  scene.traverse(o=>{
    if(!o.layers.isEnabled(architectureLayer)||!o.isMesh)return;
    const g=o.geometry;
    faces+=(g.index.count/3)*(o.count??1);
    for(const a of [...Object.values(g.attributes),g.index,o.instanceMatrix,o.instanceColor]){
      if(a)buffers.add(a.array.buffer);
    }
  });
  const bytes=[...buffers].reduce((n,b)=>n+b.byteLength,0);
  assert.equal(faces,67176);
  assert.ok(bytes<1000000,'建筑字节 '+bytes);
});

test('肖像仅展开绘制列表，在压缩后的地址中保留原编号、颜色、旋转和透明度权重',async()=>{
  const {unpack}=await import('../site/lib/splat-data.js');
  const count=4096;
  const table=Array.from({length:256},(_,i)=>i/255);
  const meta={count,means:{mins:[-1,-1,-1],maxs:[1,1,1]},scales:{codebook:table},sh0:{codebook:table},shN:{codebook:table}};
  const maps=Array.from({length:7},()=>new Uint8Array(count*4));
  for(let i=0;i<count;i++){
    maps[0][4*i]=i%256;
    maps[1][4*i]=i>>8;
    maps[2][4*i]=i%17;
    maps[3].fill(128,4*i,4*i+3);
    maps[4][4*i]=i%256;
    maps[4][4*i+3]=180;
    maps[6][4*i]=i%64;
  }
  const lens={halfHeight:1,pivot:[0,0,0],shift:[0,0,0]};
  const full=unpack(meta,lens,maps,count);
  const lite=unpack(meta,lens,maps,1024);
  assert.equal(lite.indices.length,1024);
  assert.equal(lite.data.byteLength,1024*64);
  for(let i=0;i<1024;i++){
    const src=lite.data[16*i+7];
    assert.equal(lite.indices[i]&0xffffff,i);
    assert.deepEqual(lite.data.subarray(i*16,i*16+16),full.data.subarray(src*16,src*16+16));
    assert.equal(lite.data[i*16+3],src%64);
    assert.equal(lite.data[i*16+11],1);
  }
});

test('手机横竖屏使用同一档位，限制高分屏像素和肖像显存，桌面保留全部绘制预算',async()=>{
  const {renderProfile}=await import('../site/fps.js');
  for(const [w,h,coarse] of [[390,844,false],[844,390,true],[768,1024,true],[430,932,true]]){
    const profile=renderProfile(w,h,coarse);
    assert.equal(profile.budget,98304);
    const ratio=profile.ratio(w,h,3);
    assert.ok(w*h*ratio**2<=600001&&ratio<=1.25);
    assert.ok(ratio>=.85);
    assert.equal(profile.ratio(h,w,3),ratio);
  }
  const desktop=renderProfile(1920,1080,false);
  assert.equal(desktop.budget,131072);
  assert.equal(desktop.ratio(1920,1080,1),1);
});

test('静止时缓存地面和环境，粒子始终实时绘制，上下文恢复后立刻刷新',async()=>{
  const {roomRenderer,liveLayer}=await import('../site/room-renderer.js');
  const scene=new T.Scene(),camera=new T.PerspectiveCamera();
  const room=new T.Mesh(),dust=new T.Points();
  dust.layers.set(liveLayer);
  scene.add(room,dust);
  const visible=[];
  const render=roomRenderer({
    getDrawingBufferSize:v=>v.set(390,844),
    setRenderTarget(){},
    render(s,c){visible.push([c.layers.test(room.layers),c.layers.test(dust.layers)])}
  },scene,camera,true);
  render(1);render(1,.016);render(1,.032);
  assert.deepEqual(visible,[[true,true],[true,false],[false,true],[false,true]]);
  render.invalidate();
  render(1,.048);
  assert.deepEqual(visible.at(-1),[true,true]);
});

test('中断双指缩放后新手势仍能水平拖动，额外触点退出不会突变焦距',async()=>{
  const {viewControls}=await import('../site/controls.js');
  const canvas=Object.assign(new EventTarget(),{clientWidth:390,clientHeight:844,setPointerCapture(){}});
  const camera=new T.PerspectiveCamera();
  const controls=viewControls(canvas,camera,new T.Vector3(0,9,0));
  function send(type,id,x){
    canvas.dispatchEvent(Object.assign(new Event(type),{pointerId:id,pointerType:'touch',clientX:x,clientY:200,button:0,buttons:1}));
  }
  const sample=()=>{
    controls.update(6,0,1,false,false);
    return camera.position.clone();
  };
  const initial=sample();
  send('pointerdown',1,40);send('pointerdown',2,150);send('pointerdown',3,300);
  send('pointercancel',1,40);send('pointermove',2,150);
  assert.ok(sample().distanceTo(initial)<.001);
  controls.release();
  send('pointerdown',4,10);send('pointermove',4,90);
  assert.ok(sample().x>initial.x+1);
});

test('预积分肖像光照与原始 GGX 的增益、镜面项误差都小于半个量化步长',async()=>{
  const {splatLighting}=await import('../site/lib/splat-material.js');
  const {image}=splatLighting();
  const h=new T.Vector3(-.48,.6,1.64).normalize(),l=new T.Vector3(-.48,.6,.64);
  const f=.04+.96*(1-h.z)**5;
  for(let j=0;j<64;j++)for(let i=0;i<64;i++){
    const x=(i+.5)/32-1,y=(j+.5)/32-1,fall=Math.exp(-1.7*(x*x+y*y));
    const n=new T.Vector3(x*1.65*fall,y*1.65*fall,0);
    n.z=Math.sqrt(1-n.lengthSq());
    n.set(...n.toArray().map(c=>Math.floor(128+127*c)/127.5-1)).normalize();
    const a2=(Math.floor(255*(.76-.21*fall))/255)**4;
    const nl=Math.max(0,n.dot(l)),nv=n.z,nh=Math.max(0,n.dot(h));
    const d=a2/(3.141593*(nh*nh*(a2-1)+1)**2);
    const g=z=>Math.sqrt(z*z*(1-a2)+a2);
    const v=.5/Math.max(.001,nl*g(nv)+nv*g(nl));
    const k=2*(j*64+i);
    assert.ok(Math.abs(.94+image.data[k]*.1/255-(.85+.15*(.65+.56*nl*(1-f))))<=.05/255);
    assert.ok(Math.abs(image.data[k+1]*.032/255-.15*nl*d*v*f)<=.016/255);
  }
});

test('移动镜头下建筑单次绘制，保留主画面和地面倒影全部可见构件的坐标、材质和独立消隐',async()=>{
  const {roomRenderer}=await import('../site/room-renderer.js');
  const scene=new T.Scene(),camera=new T.PerspectiveCamera();
  const update=buildAtrium(scene);
  scene.updateMatrixWorld(true);
  const source=[];
  scene.traverse(o=>{if(o.isInstancedMesh&&o.layers.isEnabled(architectureLayer))source.push(o)});
  const records=(meshes,inView=false)=>{
    const projection=camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse);
    const reflected=camera.projectionMatrix.clone().multiply(new T.Matrix4().makeScale(-1,1,1))
      .multiply(camera.matrixWorldInverse).multiply(new T.Matrix4().makeScale(1,-1,1));
    const eye=new T.Frustum().setFromProjectionMatrix(projection);
    const mirror=new T.Frustum().setFromProjectionMatrix(reflected);
    const unit=new T.Box3(new T.Vector3(-.5,-.5,-.5),new T.Vector3(.5,.5,.5));
    const pose=new T.Matrix4(),tint=new T.Color(),items=[];
    for(const m of meshes)for(let i=0;i<m.count;i++){
      m.getMatrixAt(i,pose);m.getColorAt(i,tint);
      pose.premultiply(m.matrixWorld);
      const box=unit.clone().applyMatrix4(pose);
      if(inView&&!eye.intersectsBox(box)&&!mirror.intersectsBox(box))continue;
      items.push([...pose.elements,...tint.toArray()].map(Math.fround).join(','));
    }
    return items.sort();
  };
  const render=roomRenderer({
    getDrawingBufferSize:v=>v.set(390,844),
    render(scene,cam){
      const visible=[];
      scene.traverseVisible(o=>{if(o.isInstancedMesh&&!o.layers.isEnabled(liveLayer)&&o.layers.test(cam.layers))visible.push(o)});
      assert.equal(visible.length,1);
      const allowed=source.filter(o=>o.parent.visible);
      const submitted=records(visible);
      const all=new Set(records(allowed));
      assert.ok(submitted.every(record=>all.has(record)));
      assert.deepEqual(records(visible,true),records(allowed,true));
      assert.ok(submitted.length<all.size*.92,'镜头外的建筑仍提交到 GPU');
    }
  },scene,camera,true);
  for(const x of [-3,12,20]){
    camera.position.set(x,2,14);camera.lookAt(0,9,0);camera.updateMatrixWorld();
    update(2,1,camera);
    render(1,2);
  }
});

test('先开桌面短窗再最大化依然保留全分辨率',async()=>{
  const {renderProfile}=await import('../site/fps.js');
  assert.equal(renderProfile(1440,550,false).compact,false);
  assert.equal(renderProfile(450,800,false).ratio(1920,1080,1),1);
});

test('无 WebGL 的文字入口无需加载肖像也可查看全部六份档案和三个新闻频道',async()=>{
  const {textArchive}=await import('../site/reader.js');
  const {archives}=await import('../site/archives.js');
  const {channels}=await import('../site/news.js');
  const root={children:[],append(...children){this.children.push(...children)}};
  const doc={createElement:tag=>({tag,children:[],append:root.append})};
  textArchive(root,doc);
  const values=[];
  function walk(node){
    values.push(node.textContent);
    node.children.forEach(walk);
  }
  walk(root);
  for(const file of archives){
    assert.ok(values.includes(file.story)&&values.includes(file.intro));
    assert.ok(values.some(text=>text?.includes(file.identity)));
  }
  for(const channel of Object.values(channels)){
    assert.ok(values.includes(channel.name));
    for(const story of channel.stories)assert.ok(values.includes(story.body));
  }
});
