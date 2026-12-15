import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {feedback,flightFrame,captionPose,collectProgress} from '../site/feedback.js';
import {discoveries,entries,slotLabel} from '../site/exhibits.js';

test('首发粒子到达后才增加显示数字，重复和交错抵达都不重复增加',()=>{
  const progress=collectProgress(discoveries());
  const a=progress.begin('tree'),b=progress.begin('grass');
  assert.ok(a.first&&b.first);
  assert.equal(progress.count,0);
  const again=progress.begin('tree');
  assert.equal(again.first,false);
  again.arrive();
  assert.equal(progress.count,0);
  b.arrive();b.arrive();
  assert.equal(progress.count,1);
  a.arrive();
  assert.equal(progress.count,2);
  assert.equal(progress.begin('tree').first,false);
});

test('首次与重播都有标题，仅首次触发粒子飞行',()=>{
  assert.equal(flightFrame(.65,true).opacity,1);
  assert.equal(flightFrame(.65,true).travel,0);
  assert.ok(flightFrame(1.83,true).travel>0);
  assert.equal(flightFrame(1.83,true).done,false);
  assert.ok(flightFrame(3,true).done);
  assert.ok(!flightFrame(900,false).done&&flightFrame(900,false).opacity>.8);
  for(let i=0;i<30;i++)assert.equal(flightFrame(i/10,false).travel,0);
});

test('旋转或调整宽高后，悬浮标题仍在视窗内，三维轨迹精确终止于计数器',()=>{
  for(const [w,h] of [[1280,720],[320,568],[390,844],[844,390]]){
    const camera=new T.PerspectiveCamera(70,w/h,.08,122);
    camera.position.set(11,1,17);camera.lookAt(0,9,0);
    camera.setViewOffset(w,h,0,h>w?h*.139:0,w,h);
    camera.updateMatrixWorld();
    for(const x of [-.96,0,.96])for(const y of [-.96,0,.96]){
      const point=new T.Vector3(x,y,.995).unproject(camera);
      const frame=captionPose(camera,point,w,h,{x:w-50,y:h-22},true);
      const projected=frame.position.clone().project(camera);
      const end=frame.goal.clone().project(camera);
      assert.ok(Math.abs(projected.x)+frame.width/w<=1);
      assert.ok(Math.abs(projected.y)+frame.width*.28/h<=1);
      if(w===320)assert.ok((1-projected.y)*h*.5>170,'小屏标题要避开上方两行人物索引');
      assert.ok(Math.abs((1+end.x)*w*.5-w+50)<.001);
      assert.ok(Math.abs((1-end.y)*h*.5-h+22)<.001);
    }
  }
});

test('每个典故都提供年代、科学家、物理原理、公式、场景说明和出处',()=>{
  for(const e of entries){
    assert.ok(!e.location);
    assert.match(e.title,/^.+的.+$/);
    assert.match(e.date,/年|世纪/);
    assert.ok(e.scientist.includes(e.title.split('的')[0]));
    assert.ok(e.history.length>15&&e.principle.length>32&&e.description.length>14);
    assert.match(e.equation,/\\(?:frac|sqrt|ket|geq|Delta)/);
    assert.ok(e.mathLabel.length>=15);
    for(const [label,url] of e.sources){
      assert.ok(label);
      assert.equal(new URL(url).protocol,'https:');
    }
    assert.ok(e.sources.length>0);
  }
});
test('刷新后七格重新隐藏，每项均可再次首次收集',()=>{
  const start=()=>collectProgress(discoveries());
  const before=start();
  for(const e of entries)before.begin(e.id).arrive();
  assert.equal(before.count,7);
  const after=start();
  for(const e of entries){
    assert.equal(slotLabel(after,e),'？？？？');
    assert.ok(after.begin(e.id).first);
  }
  assert.equal(after.count,0);
});
test('竖条按固定七格排列，粒子抵达前保持四个问号',()=>{
  const progress=collectProgress(discoveries());
  for(const e of entries)assert.equal(slotLabel(progress,e),'？？？？');
  const event=progress.begin('screen');
  assert.equal(slotLabel(progress,entries[2]),'？？？？');
  event.arrive();
  assert.equal(slotLabel(progress,entries[2]),entries[2].title);
  assert.equal(slotLabel(progress,entries[3]),'？？？？');
});
test('七项典故的科学家互不重复，喷气靴使用亥姆霍兹的能量守恒',()=>{
  assert.equal(new Set(entries.map(e=>e.title.split('的')[0])).size,7);
  assert.equal(entries.find(e=>e.id==='staff').title,'亥姆霍兹的能量守恒');
});
function captionScene(t){
  const painted=[];
  const ctx={fillText:text=>painted.push(text)};
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  globalThis.innerWidth=1280;globalThis.innerHeight=720;
  t.after(()=>{delete globalThis.document;delete globalThis.innerWidth;delete globalThis.innerHeight});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera();
  camera.position.z=11;camera.updateMatrixWorld();
  return {scene,camera,painted};
}

test('首次粒子飞行时，隐藏的标题不会挤开邻近的可见标题',t=>{
  const {scene,camera}=captionScene(t);
  const labels=feedback(scene,()=>true);
  for(const id of ['wall','screen']){
    const object=new T.Object3D();
    object.visible=id==='screen';
    scene.add(object);
    const entry=entries.find(e=>e.id===id);
    labels.play({first:true,entry,target:()=>({x:53,y:530})},{object,point:new T.Vector3()},0);
  }
  labels.update(.4,camera,1);
  const label=scene.getObjectByProperty('isMesh',true);
  const before=label.getWorldPosition(new T.Vector3());
  labels.update(1.4,camera,1);
  assert.ok(before.distanceTo(label.getWorldPosition(new T.Vector3()))<1e-6);
});

test('首次和重播都在动画期间显示同一小号标题，粒子只飞一次，结束后仅悬停列表显示',t=>{
  const {scene,camera,painted}=captionScene(t);
  const object=new T.Object3D();scene.add(object);
  const entry=entries.find(e=>e.id==='wall'),anchor={point:new T.Vector3(),object};
  let playing=false,arrivals=0;
  const labels=feedback(scene,()=>playing);
  const titles=(now,hover=false)=>{
    labels.update(now,camera,1,hover);
    let count=0;
    scene.traverseVisible(child=>{if(child.isMesh&&child.material.uniforms.opacity.value>0)count++});
    return count;
  };
  playing=true;
  labels.play({first:true,entry,arrive:()=>arrivals++,target:()=>({x:53,y:530})},anchor,0);
  assert.equal(titles(.4),1,'首次点击后应显示一个三维标题');
  assert.deepEqual(painted,[entry.title]);
  const label=scene.getObjectByProperty('isMesh',true);
  const position=()=>label.getWorldPosition(new T.Vector3());
  const beforeFlight=position();
  assert.ok(beforeFlight.distanceTo(anchor.point)>0);
  assert.equal(titles(1.42),1);
  const flight=scene.getObjectByProperty('isPoints',true);
  assert.ok(position().distanceTo(beforeFlight)<1e-6,'粒子起飞时标题应留在原处');
  assert.ok(flight.getWorldPosition(new T.Vector3()).distanceTo(anchor.point)<1e-6);
  assert.ok(flight.visible&&flight.geometry.attributes.position.count>0);
  assert.ok(flight.material.uniforms.travel.value>0);
  assert.equal(arrivals,0);
  labels.update(1.6,camera,.5);
  assert.equal(arrivals,0);
  assert.equal(flight.parent.visible,false);
  labels.update(1.85,camera,.94);
  assert.equal(arrivals,0);
  assert.equal(titles(2.31),1);
  assert.equal(titles(2.99),1);
  assert.ok(position().distanceTo(beforeFlight)<1e-6);
  assert.deepEqual(painted,[entry.title]);
  assert.equal(scene.getObjectByProperty('isPoints',true),undefined);
  assert.equal(arrivals,1);
  assert.equal(titles(3.15,true),1);
  assert.equal(titles(3.32),1);
  playing=false;
  assert.equal(titles(3.64),0);
  assert.equal(titles(5,true),1);
  assert.equal(titles(5.2),0);
  playing=true;
  labels.play({first:false,entry},anchor,8);
  assert.equal(titles(8.23),1);
  assert.deepEqual(painted,[entry.title]);
  playing=false;
  assert.equal(titles(11.64),0);
  assert.equal(arrivals,1);
});
