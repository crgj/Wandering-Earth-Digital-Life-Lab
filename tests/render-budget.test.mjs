import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {atmosphere} from '../site/atmosphere.js';
import {grainCount,atlasWidth} from '../site/emblems.js';

test('标志和喷射场合计不超过七万个点，徽标图集按完整行寻址',()=>{
  const scene=new T.Scene();
  atmosphere(scene,{},[]);
  const dust=scene.children.find(o=>o.isPoints);
  const particles=dust.geometry.attributes.position.count;
  assert.ok(particles>15000&&grainCount>32000);
  assert.equal(grainCount%atlasWidth,0);
  assert.ok(particles+grainCount<=70000,'points '+(particles+grainCount));
});

test('肖像的显示预算保留高贡献点，均匀抽取细节，深度排序可反转且原数据不变',async()=>{
  const {depthOrder}=await import('../site/lib/splat-order.js');
  const count=241900,positions=new Float32Array(count*16);
  for(let i=0;i<count;i++){
    const k=i*16;
    positions[k]=i;
    positions[k+4]=positions[k+5]=positions[k+6]=i%4===0?.08:.004;
    positions[k+15]=.8;
  }
  const original=positions.slice();
  const {drawList}=await import('../site/lib/splat-data.js');
  const indices=drawList(count,131072,i=>positions[i*16+4]**2*positions[i*16+15]);
  const order=depthOrder({positions,indices});
  const read=axis=>{
    order.update(new T.Vector3(axis,0,0));
    return order.texture.image.data.slice(0,order.count).map(id=>id&0xffffff);
  };
  assert.ok(order.count<=132000&&order.count>100000);
  const ids=read(1);
  assert.equal(ids.filter(n=>n%4===0).length,count/4);
  for(let i=1;i<ids.length;i++)assert.ok(ids[i-1]<ids[i]);
  assert.deepEqual(read(-1),ids.reverse());
  assert.deepEqual(positions,original);
});

test('相机静止时复用倒影，镜头移动、变焦和蓝图重建必须立即刷新',async()=>{
  const {reflectionRefresh}=await import('../site/surface.js');
  const camera=new T.PerspectiveCamera(45,1,.1,100);
  const needsUpdate=reflectionRefresh();
  assert.ok(needsUpdate(camera,0,1));
  assert.equal(needsUpdate(camera,.02,1),false);
  assert.ok(needsUpdate(camera,.18,1));
  camera.position.x=.25;
  camera.updateMatrixWorld();
  assert.ok(needsUpdate(camera,.19,1));
  camera.fov=32;camera.updateProjectionMatrix();
  assert.ok(needsUpdate(camera,.2,1));
  assert.ok(needsUpdate(camera,.21,.55));
  assert.ok(needsUpdate(camera,.22,1));
});

test('视角稳定时复用建筑颜色和深度，绕行、重建和缩放后重新渲染',async()=>{
  const {roomRenderer,architectureLayer}=await import('../site/room-renderer.js');
  const camera=new T.PerspectiveCamera(),scene=new T.Scene();
  const architecture=new T.Mesh();
  architecture.layers.enable(architectureLayer);
  scene.add(architecture);
  const passes=[];
  let target=null;
  const renderer={
    setRenderTarget(value){target=value},
    getDrawingBufferSize:v=>v.set(1280,720),
    render(scene,camera){passes.push([target?.width??0,camera.layers.test(architecture.layers)])}
  };
  const render=roomRenderer(renderer,scene,camera);
  render(1);render(1);render(1);
  assert.deepEqual(passes,[[0,true],[1280,true],[0,false],[0,false]]);
  render(1,.4);
  assert.deepEqual(passes.slice(-2),[[1280,true],[0,false]],'灯带应随时间继续变化');
  camera.position.x=1;camera.updateMatrixWorld();
  render(1);
  assert.deepEqual(passes.at(-1),[0,true]);
  render(.3);render(.7);
  assert.deepEqual(passes.slice(-2),[[0,true],[0,true]]);
  renderer.getDrawingBufferSize=v=>v.set(720,1280);
  render(1);render(1);
  assert.deepEqual(passes.slice(-2),[[720,true],[0,false]]);
});

test('距离较远的种植池减少草丛绘制，靠近时恢复细节',async()=>{
  const {plantGarden}=await import('../site/garden.js');
  const bed=new T.Group(),camera=new T.PerspectiveCamera();
  plantGarden(bed,{},0,0,4,4,0,1);
  const meadow=bed.children[0];
  const faces=distance=>{
    camera.position.z=distance;
    meadow.onBeforeRender(null,null,camera);
    return Math.min(meadow.geometry.index.count,meadow.geometry.drawRange.count)/3;
  };
  const close=faces(5);
  assert.ok(faces(32)<close*.4);
  assert.ok(faces(22)>faces(32));
  assert.equal(faces(5),close);
});

test('深度排序在正负深度、并列值和跨零点时保持稳定且不改变补偿字节',async()=>{
  const {depthOrder}=await import('../site/lib/splat-order.js');
  const indices=Uint32Array.from({length:4096},(_,i)=>i|((i%256)<<24));
  const positions=new Float32Array(indices.length*16);
  indices.forEach((_,i)=>{
    positions[i*16]=(i%127-63)*.007;
    positions[i*16+1]=(i%7-3)*.05;
  });
  const order=depthOrder({indices,positions});
  for(const x of [-1,0,1]){
    const axis=new T.Vector3(x,.25,0);
    const z=key=>{
      const i=(key&0xffffff)*16;
      return Math.fround(x*positions[i]+.25*positions[i+1]);
    };
    const sorted=indices.slice().sort((a,b)=>z(a)-z(b));
    order.update(axis);
    assert.deepEqual(order.texture.image.data,sorted);
  }
});

test('草木色彩与摆动系数使用半精度，阴影和枝叶类型可区分',async()=>{
  const {buildAtrium}=await import('../site/atrium.js');
  const scene=new T.Scene();
  buildAtrium(scene);
  let vertices=0,bytes=0,wood=0,leaves=0;
  scene.traverse(obj=>{
    const a=obj.geometry?.attributes.pigment;
    if(!a)return;
    vertices+=a.count;
    bytes+=a.array.byteLength;
    for(let i=0;i<a.count;i++){
      assert.ok(a.getX(i)>=0&&a.getX(i)<3&&a.getY(i)>=0&&a.getY(i)<=1);
      if(a.getZ(i)===-1)wood++;
      else if(a.getZ(i)>=0&&a.getZ(i)<=1)leaves++;
    }
  });
  assert.ok(wood&&leaves&&vertices===wood+leaves);
  assert.ok(bytes<=vertices*6,'草木属性字节 '+bytes);
});

test('指针离开或停止后风场收敛至零，重新移动仍可触发',async()=>{
  const {viewControls}=await import('../site/controls.js');
  const canvas=Object.assign(new EventTarget(),{clientWidth:1280,clientHeight:720});
  const controls=viewControls(canvas,new T.PerspectiveCamera(),new T.Vector3(0,9,0));
  const move=clientX=>canvas.dispatchEvent(Object.assign(new Event('pointermove'),{
    clientX,clientY:370,buttons:0,pointerType:'mouse'
  }));
  move(630);move(670);
  assert.ok(controls.breeze.z>0);
  for(let i=0;i<240;i++)controls.update(1/60,0,1,false,false,20);
  assert.equal(controls.breeze.z,0);
  move(660);
  assert.ok(controls.breeze.z<0);
});
