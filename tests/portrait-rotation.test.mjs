import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {viewControls} from '../site/controls.js';
import {centerY} from '../site/dimensions.js';

const viewports=[[1280,720],[390,844]];
function view(clientWidth=1280,clientHeight=720){
  const canvas=Object.assign(new EventTarget(),{clientWidth,clientHeight,setPointerCapture(){}});
  const camera=new T.PerspectiveCamera();
  const controls=viewControls(canvas,camera,new T.Vector3(0,centerY,0));
  const pointer=(type,x,y=clientHeight/2)=>canvas.dispatchEvent(Object.assign(new Event(type),{
    pointerId:1,pointerType:'mouse',button:0,clientX:x,clientY:y
  }));
  return {canvas,camera,controls,pointer};
}

test('从肖像开始横拖、竖拖或切换全景都只移动相机，肖像朝向固定',()=>{
  const {camera,controls,pointer}=view();
  const frame=()=>controls.update(4,0,1,false,false);
  const start=frame();
  const eye=camera.position.clone();
  pointer('pointerdown',640,370);
  pointer('pointermove',640,90);
  const vertical=frame();
  assert.equal(vertical.yaw,start.yaw);
  assert.equal(vertical.pitch??0,0);
  assert.ok(camera.position.y<eye.y);
  const azimuth=()=>Math.atan2(camera.position.x,camera.position.z);
  const initial=azimuth();
  pointer('pointermove',760,90);
  pointer('pointerup',760,90);
  const horizontal=frame();
  assert.ok(azimuth()<initial);
  assert.equal(horizontal.yaw,start.yaw);
  controls.toggleOverview();
  const panorama=frame();
  assert.ok(camera.position.y>eye.y);
  assert.equal(panorama.pitch??0,0);
  assert.equal(panorama.yaw,horizontal.yaw);
  controls.reset();
  assert.ok(Math.abs(frame().yaw-start.yaw)<1e-12);
});
test('悬停会拨动粒子，按下、拖动和松开指针不会产生拉扯或残余位移',()=>{
  const {canvas,controls}=view();
  const pointer=(type,x,buttons)=>canvas.dispatchEvent(Object.assign(new Event(type),{
    button:0,buttons,pointerId:1,pointerType:'mouse',clientX:x,clientY:350
  }));
  const force=()=>Math.hypot(controls.breeze.z,controls.breeze.w);
  pointer('pointermove',520,0);
  pointer('pointermove',590,0);
  assert.ok(force()>0);
  pointer('pointerdown',590,1);
  assert.equal(force(),0);
  pointer('pointermove',710,1);
  assert.equal(force(),0);
  pointer('pointerup',710,0);
  assert.equal(force(),0);
  pointer('pointermove',710,0);
  assert.equal(force(),0);
  pointer('pointermove',730,0);
  assert.ok(force()>0);
});
test('普通视角、近景与全景均可左右环视 90°，到边界能立即反向拖回',()=>{
  for(const [w,h] of viewports)for(const mode of ['normal','close','overview']){
    const {canvas,camera,controls,pointer}=view(w,h);
    if(mode==='overview')controls.toggleOverview();
    if(mode==='close')for(let i=0;i<5;i++)canvas.dispatchEvent(Object.assign(new Event('wheel'),{deltaY:-150}));
    const angle=()=>T.MathUtils.radToDeg(Math.atan2(camera.position.x,camera.position.z));
    const step=()=>controls.update(4,0,1,false,false);
    const yaw=step().yaw;
    pointer('pointerdown',w/2);
    for(const direction of [-1,1]){
      const x=w*4*direction;
      pointer('pointermove',x);
      assert.equal(step().yaw,yaw);
      const edge=angle();
      assert.ok(Math.abs(edge-(direction<0?75:-15))<.01,mode+' '+edge);
      pointer('pointermove',x-direction*32);
      step();
      assert.ok((angle()-edge)*direction>1);
    }
  }
});
test('横竖屏推远并绕至侧面时，与回廊内沿留出安全距离，投影主体大小保持一致',()=>{
  for(const [w,h] of viewports)for(const panorama of [false,true]){
    const {canvas,camera,controls,pointer}=view(w,h);
    if(panorama)controls.toggleOverview();
    canvas.dispatchEvent(Object.assign(new Event('wheel'),{deltaY:150}));
    const measure=()=>{
      controls.update(3,0,1,false,true);
      const point=new T.Vector3(0,centerY+(panorama?2.14:0),0);
      const end=point.clone().add(new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0));
      return end.project(camera).x-point.project(camera).x;
    };
    const size=measure();
    for(let x=0;x<=w*1.25;x+=30){
      pointer(x?'pointermove':'pointerdown',w-x);
      const scale=measure()/size;
      assert.ok(camera.position.x<15.6,'相机过于靠近约 16.6 米处的回廊边缘');
      assert.ok(Math.abs(scale-1)<.01,'转动导致投影忽大忽小');
    }
  }
});
test('滚轮拉近时平滑升至平视，拉远恢复仰视，极限拖动也保持在中庭安全扇区',()=>{
  const {canvas,camera,controls}=view();
  const step=(dt,index=0)=>controls.update(dt,index,1,false,false);
  const zoom=deltaY=>{
    for(let i=0;i<8;i++)canvas.dispatchEvent(Object.assign(new Event('wheel'),{deltaY}));
  };
  const pitch=()=>camera.getWorldDirection(new T.Vector3()).y;
  step(4);
  const low=pitch();
  zoom(-150);
  step(.03);
  assert.ok(pitch()>0&&pitch()<low);
  step(5);
  assert.ok(Math.abs(pitch())<.001);
  zoom(150);
  step(5);
  assert.ok(pitch()>.3);
  for(const panorama of [false,true]){
    if(panorama)controls.toggleOverview();
    for(const x of [-3000,3000])for(let i=0;i<5;i++){
      for(const [type,cx] of [['pointerdown',1180],['pointermove',x],['pointerup',x]])
        canvas.dispatchEvent(Object.assign(new Event(type),{pointerId:1,button:0,clientX:cx,clientY:320}));
      step(5,i);
      const {x:px,z:pz}=camera.position;
      const a=Math.atan2(px,pz);
      assert.ok(a>=-.262&&a<=1.31&&Math.hypot(px,pz)<27.5);
    }
  }
});
test('鼠标拖动时近侧场景跟随指针左右移动，肖像朝向保持固定',()=>{
  const {camera,controls,pointer}=view();
  const frame=()=>controls.update(4,0,1,false,false);
  const angle=()=>Math.atan2(camera.position.x,camera.position.z);
  const {yaw}=frame(),initial=angle();
  const near=new T.Vector3(0,centerY,0).lerp(camera.position,.15);
  const screenX=()=>near.clone().project(camera).x;
  pointer('pointerdown',180);pointer('pointermove',288);
  assert.equal(frame().yaw,yaw);
  assert.ok(angle()<initial&&screenX()>0);
  pointer('pointermove',78);pointer('pointerup',78);
  assert.equal(frame().yaw,yaw);
  assert.ok(angle()>initial&&screenX()<0);
});
