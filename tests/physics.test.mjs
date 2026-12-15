import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {jetLift,molecule,interference} from '../site/physics.js';
import {centerY,jetY} from '../site/dimensions.js';
import {stories} from '../site/stories.js';
import {fallExperiment,ballMotion} from '../site/free-fall.js';
import {viewControls} from '../site/controls.js';

test('落体首次和重播都按阶段显示三句说明，结束后收起',t=>{
  const captions=[];
  const ctx={clearRect(){},fillRect(){},fillText:s=>captions.push(s),createLinearGradient:()=>({addColorStop(){}})};
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  t.after(()=>{delete globalThis.document});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera();
  const canvas=Object.assign(new EventTarget(),{clientWidth:390,clientHeight:844});
  const controls=viewControls(canvas,camera,new T.Vector3(0,centerY,0));
  camera.layers.set(1);
  const trial=fallExperiment(scene);
  const group=scene.getObjectByName('Galileo/display');
  const stages=[[.1,'同时释放'],[.8,'同时释放'],[1.1,'同时释放'],[1.8,'同时触台'],[4,'忽略空气阻力，加速度相同']];
  for(const [start,w,h] of [[0,390,844],[8,844,390],[16,320,568],[24,1280,720],[32,480,480]]){
    canvas.clientWidth=w;canvas.clientHeight=h;
    controls.update(6,-1,1,false,false,20);
    trial.start(start);
    for(const [elapsed,title] of stages){
      trial.update(start+elapsed,camera,1);
      assert.equal(captions.at(-1),title);
      const visible=[];
      group.traverseVisible(o=>{if(o.material?.map?.isCanvasTexture&&o.material.opacity>0)visible.push(o)});
      assert.equal(visible.length,1);
      const plate=visible[0];
      assert.ok(plate.layers.test(camera.layers),'阶段说明应位于主视图的标注层');
      const at=plate.getWorldPosition(new T.Vector3()).project(camera);
      const y=(1-at.y)*h/2;
      assert.ok(y>(h>w?176:h*.31)&&y<h*.72,'说明应避开顶部菜单和底部操作区');
      for(const name of ['Galileo/large','Galileo/small']){
        const ball=scene.getObjectByName(name);
        const center=ball.getWorldPosition(new T.Vector3()).project(camera);
        assert.ok(Math.abs(y-(1-center.y)*h/2)>14,'说明牌不应盖住落球');
      }
      plate.geometry.computeBoundingBox();
      const right=plate.localToWorld(plate.geometry.boundingBox.max.clone()).project(camera);
      assert.ok(Math.abs(right.x-at.x)*w>145&&Math.abs(right.x)<1,'小屏文字应有足够的投影宽度');
    }
    trial.update(start+7,camera,1);
    assert.equal(trial.active,false);
  }
});

test('全息球半径不同、下沿同高，同步落台，滚过台沿后弹跳并在地面减速停止',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(62,16/9,.08,122);
  camera.position.set(11,1.2,15);camera.lookAt(0,8.85,0);camera.updateMatrixWorld();
  const trial=fallExperiment(scene);trial.start(0);
  for(const t of [.4,1.12,1.74,2.35,3.11,4.5,5.5]){
    trial.update(t,camera,1);
    const a=scene.getObjectByName('Galileo/large'),b=scene.getObjectByName('Galileo/small');
    const r=a.geometry.parameters.radius,s=b.geometry.parameters.radius;
    assert.ok(r>1.5*s);
    assert.ok(Math.abs((a.position.y-r)-(b.position.y-s))<1e-5);
    if(t>5)assert.ok(Math.abs(a.position.y-r)<.01&&Math.abs(a.rotation.z)>3);
  }
  for(const edge of [3.86,5.45]){
    const top=ballMotion(0,edge).height;
    assert.ok(top+2*.863>jetY-.3&&top+2*.863<=jetY);
    assert.ok(ballMotion(.1,edge).height<top);
    assert.equal(ballMotion(0,edge).speed,0);
    let touched=false,rolling=false;
    for(let i=0;i<=600;i++){
      const m=ballMotion(i/100,edge);
      assert.ok(m.height>=0&&m.speed>=0);
      if(m.surface>0&&m.height-m.surface<.01)touched=true;
      if(m.surface===0&&m.height<.01&&m.speed>.1)rolling=true;
    }
    assert.ok(touched&&rolling);
    assert.equal(ballMotion(6,edge).speed,0);
  }
  trial.update(8,camera,1);
  assert.equal(scene.getObjectByName('Galileo/display').visible,false);
});

test('反冲上升、自由落体、回到原位，真实帧率不改变峰值',()=>{
  assert.equal(jetLift(0),0);
  assert.ok(jetLift(.41)>.65&&jetLift(.41)<1.36);
  assert.ok(jetLift(.71)<jetLift(.41));
  assert.equal(jetLift(1.6),0);
});

test('喷气靴的第二道光圈从实际落地时刻开始',()=>{
  const scene=new T.Scene(),show=stories(scene),obj=new T.Group();
  scene.add(obj);
  show.play({kind:'staff',obj,point:new T.Vector3()},new T.Ray(),0);
  const particles=t=>{
    show.update(t,1);
    return scene.getObjectByName('Atrium/stories').children.some(o=>o.visible&&o.count>0);
  };
  assert.ok(jetLift(.94)>0);
  assert.equal(particles(.94),false);
  assert.equal(jetLift(.98),0);
  assert.ok(particles(.98));
});

test('门只在需要换舱的分子首次过门时亮起，回撞不会再次开门',()=>{
  let crossings=0;
  for(let i=0;i<36;i++){
    const start=molecule(i,0);
    const shouldCross=(start.x>0)!==start.fast;
    let open=false;
    for(let step=0;step<500;step++){
      const point=molecule(i,step/100);
      if(point.passing&&!open)crossings++;
      open=point.passing;
      if(open)assert.ok(shouldCross&&Math.abs(point.x)<.075);
    }
  }
  assert.equal(crossings,18);
});

test('麦克斯韦妖将快慢分子分向两边，分子不会逃出容器',()=>{
  for(let i=0;i<36;i++){
    for(let t=0;t<=5;t+=.05){
      const {x,y,fast}=molecule(i,t);
      assert.ok(Math.abs(x)<=1&&y>=0&&y<=1);
      if(t>=3.7)assert.equal(x>0,fast);
    }
  }
});

test('先调配重平衡力矩，再收绳吊到四楼，接货台伸出后才卸载',async()=>{
  const {liftPose}=await import('../site/hoist.js');
  const start=liftPose(0),finish=liftPose(8);
  assert.ok(start.reach<finish.reach&&start.angle<finish.angle);
  assert.equal(liftPose(.5).height,0);
  assert.equal(liftPose(2).reach*500,1000);
  assert.ok(liftPose(3).height>1&&liftPose(4).height<12);
  assert.equal(finish.height,3*4.2);
  assert.equal(finish.deck,1);
  for(let i=0;i<=800;i++){
    const p=liftPose(i/100);
    if(p.deck>0&&p.deck<1)assert.ok(p.height>3*4.2);
    assert.ok(p.cable>0);
    if(p.height>1)assert.equal(p.reach,2);
  }
});

test('双缝等程差处相长，半波长处相消',()=>{
  assert.equal(interference(0),1);
  assert.ok(interference(.5)<1e-7);
});

test('猫、喷气靴和落体球同时触发时不超出实例容量，最后全部退场',async()=>{
  const scene=new T.Scene(),show=stories(scene),obj=new T.Group();scene.add(obj);
  const {hiddenKitten}=await import('../site/kitten.js');
  hiddenKitten(scene,{},1,3);
  const kitten=scene.getObjectByName('Garden/kitten');
  for(const kind of ['grass','staff','injector']){
    show.play({kind,point:new T.Vector3(0,1,2),distance:20,obj},new T.Ray(),0);
  }
  const camera=new T.PerspectiveCamera();camera.position.z=16;camera.updateMatrixWorld();
  assert.ok(kitten.scale.x<.6);
  const group=scene.getObjectByName('Atrium/stories');
  for(let i=0;i<=120;i++){
    show.update(i/20,1,camera);
    if(i===42)assert.ok(kitten.scale.x>1);
    for(const m of group.children){
      assert.ok(m.count<=m.instanceMatrix.count);
      assert.ok(m.instanceMatrix.array.every(Number.isFinite));
    }
  }
  assert.equal(group.visible,false);
});
test('落体与高斯、标志和喷流共用一个 GPU 时钟，粒子落下、停留再全部恢复',async()=>{
  const {buildAtrium}=await import('../site/atrium.js');
  const {vertexShader}=await import('../site/lib/splat-shader.js');
  const gravityAge={value:-1};
  const scene=new T.Scene(),camera=new T.PerspectiveCamera();
  const room=buildAtrium(scene,{gravityAge});
  camera.position.set(11,1,14);camera.lookAt(0,9,0);camera.updateMatrixWorld();
  room(10,1,camera);
  assert.equal(room.isFalling(),false);
  assert.equal(room.tap(new T.Raycaster(new T.Vector3(0,8,0),new T.Vector3(0,1,0))),'injector');
  room(10,1,camera);
  assert.equal(room.isFalling(),true);
  room(11.4,1,camera);
  assert.ok(Math.abs(gravityAge.value-1.4)<.001);
  assert.match(vertexShader,/gravityField\(drawn/);
  assert.ok(scene.children.some(o=>o.isPoints&&o.material.vertexShader.includes('gravityField(pt')));
  room(16.58,1,camera);
  assert.equal(gravityAge.value,-1);
  assert.equal(room.isFalling(),true,'粒子已经复原时，落体球仍在淡出');
  room(16.73,1,camera);
  assert.equal(room.isFalling(),false);
});
test('吊装时整机亮起，光带随收放绳方向改变，停靠后彻底关闭',async()=>{
  const {mountHoist}=await import('../site/hoist.js');
  const scene=new T.Scene(),lift=mountHoist(scene);
  const lamp=scene.getObjectByName('Hoist/light');
  assert.ok(lamp&&!lamp.visible);
  lift.start(0);lift.update(2,1);
  assert.ok(lamp.visible&&lamp.material.uniforms.power.value>0);
  assert.equal(lamp.material.uniforms.direction.value,1);
  lift.update(8,1);
  assert.equal(lamp.visible,false);
  lift.start(9);lift.update(11,1);
  assert.ok(lamp.visible);
  assert.equal(lamp.material.uniforms.direction.value,-1);
  lift.update(17,1);
  assert.equal(lamp.visible,false);
});
