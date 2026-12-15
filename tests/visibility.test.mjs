import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildAtrium} from '../site/atrium.js';
import {centerY} from '../site/dimensions.js';
import {viewControls} from '../site/controls.js';

test('沿整段 90° 轨迹环视，建筑不挡投影中心，画面四角始终落在中庭内',()=>{
  const stage=new T.Scene();
  const renderRoom=buildAtrium(stage);
  stage.updateMatrixWorld(true);
  const target=new T.Vector3(0,centerY,0);
  const camera=new T.PerspectiveCamera(39,1,.08,70);
  const canvas=Object.assign(new EventTarget(),{
    clientWidth:1280,clientHeight:720,setPointerCapture(){}
  });
  const controls=viewControls(canvas,camera,target);
  const ray=new T.Raycaster();
  const drag=(type,x)=>canvas.dispatchEvent(Object.assign(new Event(type),{clientX:x,clientY:400,button:0,pointerId:1}));
  for(const panorama of [false,true]){
    if(panorama)controls.toggleOverview();
    drag('pointerdown',1280);
    for(let x=0;x<=1200;x+=60){
      drag('pointermove',x);
      controls.update(2,0,1,false,true);
      renderRoom(0,1,camera);
      const visible=[];
      stage.traverseVisible(obj=>{if(obj.isMesh&&!obj.material.transparent)visible.push(obj)});
      ray.set(camera.position,target.clone().sub(camera.position).normalize());
      ray.far=camera.position.distanceTo(target);
      assert.equal(ray.intersectObjects(visible).length,0,'建筑遮挡投影');
      ray.far=camera.far;
      for(const u of [-1,1])for(const v of [-1,1]){
        ray.setFromCamera(new T.Vector2(u,v),camera);
        assert.ok(ray.intersectObjects(visible).length,'画面边缘露空');
      }
    }
    drag('pointerup',1200);
  }
});

test('细长显示区跨越四层，六层中庭楼板与吊顶仍完整',()=>{
  const stage=new T.Scene();
  buildAtrium(stage);
  stage.updateMatrixWorld(true);
  const opaque=[];
  stage.traverse(obj=>{if(obj.isMesh&&!obj.material.transparent)opaque.push(obj)});
  function cast(x,y,z,sign){
    const ray=new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(0,sign,0));
    return ray.intersectObjects(opaque)[0].point.y;
  }
  const ceiling=cast(0,4,0,1), basin=cast(0,4,0,-1);
  assert.ok(Math.abs((ceiling-basin)-16.8)<.1 && basin<.5,JSON.stringify({ceiling,basin}));
  const basinEdge=new T.Raycaster(new T.Vector3(6,.1,0),new T.Vector3(-1,0,0))
    .intersectObjects(opaque)[0].point.x;
  assert.ok(basinEdge*2<8 && basinEdge*2>7,'slim base '+basinEdge*2);
  assert.ok(cast(2.96,20,2.96,1)<27.1,'悬挂框架向上延伸到六层');
  for(const side of [-1,1]){
    const floor=cast(side*18.6,7,-4,-1);
    assert.ok(Math.abs(floor-4.2)<.02,'gallery '+floor);
    for(let level=2;level<=5;level++){
      const top=cast(side*18.6,level*4.2+1.85,-4,-1);
      assert.ok(Math.abs(top-level*4.2)<.02,'floor '+(level+1)+' at '+top);
    }
    assert.ok(cast(side*9,10,1,1)>26);
  }
});

test('全景模式同时容纳底座及第六层，复位后回到肖像',()=>{
  const camera=new T.PerspectiveCamera(39,1,.08,70);
  const canvas=Object.assign(new EventTarget(),{clientWidth:1280,clientHeight:720});
  const center=new T.Vector3(0,centerY,0),controls=viewControls(canvas,camera,center);
  controls.toggleOverview();
  for(let i=0;i<100;i++)controls.update(.05,0,1,false,false);
  for(const p of [new T.Vector3(0,.32,0),new T.Vector3(-3,22,-13.5),new T.Vector3(-11,22,-4)]){
    p.project(camera);
    assert.ok(Math.abs(p.y)<.99 && Math.abs(p.x)<.99,JSON.stringify(p));
  }
  controls.reset();
  controls.update(5,0,1,false,true);
  const upward=camera.getWorldDirection(new T.Vector3());
  assert.ok(camera.position.y<1.75 && upward.y>.38,'低机位仰角应超过 22°');
  assert.ok(Math.abs(center.project(camera).y)<.01);
  for(const y of [.42,17.25]){
    assert.ok(Math.abs(new T.Vector3(0,y,0).project(camera).y)<.96);
  }
});
