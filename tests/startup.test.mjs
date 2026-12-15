import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildAtrium} from '../site/atrium.js';
import {roomRenderer} from '../site/room-renderer.js';
import {enterAtrium} from '../site/startup.js';
import {viewControls} from '../site/controls.js';
import {centerY} from '../site/dimensions.js';

test('揭开加载层前已绘制完整中庭、蓝图与背景缓存，首段动画不等待冷启动资源',async()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera();
  const room=buildAtrium(scene);
  const canvas=Object.assign(new EventTarget(),{clientWidth:1280,clientHeight:720});
  const controls=viewControls(canvas,camera,new T.Vector3(0,centerY,0));
  const prepared=new Set(),late=new Set();
  let revealed=false,now=0,step=0,mode=0;
  function use(name){
    if(revealed&&!prepared.has(name))late.add(name);
    prepared.add(name);
  }
  const render=roomRenderer({
    getDrawingBufferSize:v=>v.set(1280,720),
    setRenderTarget(target){if(target)use('离屏颜色与深度缓冲')},
    render(scene,camera){
      scene.traverseVisible(obj=>{
        if(!obj.material?.visible||!obj.layers.test(camera.layers))return;
        if(obj.isLineSegments)use('蓝图线框');
        if(obj.parent?.name==='Hoist')use('起重机');
        if(obj.material.uniforms?.depthMap)use('背景合成着色器');
      });
    }
  },scene,camera);
  const tick=(time,{previewBuild:preview}={})=>{
    mode=preview??Math.min(1,++step/8);
    controls.update(preview===undefined ? .016 : 0,-1,mode,false,false,time/1000);
    room(0,mode,camera);
    render(mode,time/1000);
    return mode===1;
  };
  const gl={isContextLost:()=>false};
  await enterAtrium(gl,async()=>now+=16,tick,()=>{revealed=true});
  for(let i=0;i<500;i++)tick(now+=16);
  assert.ok(revealed);
  assert.deepEqual([...late],[]);
  assert.equal(prepared.size,4);
  assert.equal(step,508);
});

test('显卡首帧延迟不计入入场时间，释放同步对象后才淡出加载层',async()=>{
  const events=[],times=[];
  let waiting=3,now=0;
  const gl={
    isContextLost:()=>false,
    fenceSync:()=>({}),flush(){},
    TIMEOUT_EXPIRED:1,
    clientWaitSync(fence,flags,timeout){
      assert.equal(timeout,0);
      if(waiting-->0){events.push('wait');return 1}
      return 2;
    },
    deleteSync(){events.push('released')}
  };
  const tick=(time,{previewBuild:preview,opening}={})=>{
    if(preview!==undefined)return false;
    if(!times.length)assert.ok(opening);
    times.push(time);
    return times.length===3;
  };
  await enterAtrium(gl,async()=>now+=waiting>0?130:16,tick,()=>events.push('visible'));
  assert.deepEqual(events,['wait','wait','wait','released','visible']);
  assert.deepEqual(times.map(t=>t-times[0]),[0,16,32]);
});

test('首帧提交时丢失图形上下文，加载层继续显示并交由启动流程报错',async()=>{
  let lost=false,visible=false;
  const gl={isContextLost:()=>lost};
  await assert.rejects(enterAtrium(gl,async()=>16,(time,phase)=>{
    if(phase?.opening)lost=true;
    return true;
  },()=>{visible=true}),/WebGL context lost/);
  assert.equal(visible,false);
});
