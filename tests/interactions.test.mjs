import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildAtrium} from '../site/atrium.js';
import {renderProfile} from '../site/fps.js';
import {stories} from '../site/stories.js';
import {screenProgram} from '../site/screens.js';
import {pushResponse,pickScene} from '../site/interactions.js';
import {viewControls} from '../site/controls.js';
import {centerY} from '../site/dimensions.js';
import {entries,discoveries} from '../site/exhibits.js';

test('只记录本页七项，刷新后即使存在旧版记录也从零开始',()=>{
  const legacy={getItem:()=>'["tree","floor","wall"]',setItem:()=>assert.fail('不应持久化')};
  const log=discoveries(legacy);
  assert.equal(log.count,0);
  assert.equal(log.record('tree'),true);
  assert.equal(log.record('tree'),false);
  assert.equal(log.record('obsolete'),false);
  assert.equal(entries.length,7);
  for(const e of entries)log.record(e.id);
  assert.equal(log.count,7);
  const fresh=discoveries(legacy);
  assert.equal(fresh.count,0);
  assert.ok(entries.every(e=>!fresh.has(e.id)));
});

function openRoom(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera();
  const screen=Object.assign(new EventTarget(),{clientWidth:1280,clientHeight:720});
  const controls=viewControls(screen,camera,new T.Vector3(0,centerY,0));
  const room=buildAtrium(scene);
  controls.update(6,-1,1,false,false,20);
  room(20,1,camera);
  const rayAt=(x,y)=>{
    const ray=new T.Raycaster();
    ray.setFromCamera({x:x/640-1,y:1-y/360},camera);
    return ray;
  };
  return {scene,camera,room,rayAt};
}

test('工作台显示红果与坐姿研究员，点击前方果子、行人、狭缝灯和吊装区分别登记，演出可回收',async()=>{
  const {readFileSync}=await import('node:fs');
  const {GLTFLoader}=await import('../site/vendor/GLTFLoader.js');
  const {crewRig}=await import('../site/staff.js');
  const glb=readFileSync('site/assets/crew.glb');
  const rig=await crewRig(await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.length),''));
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(),log=discoveries();
  const input=viewControls(Object.assign(new EventTarget(),{clientWidth:1280,clientHeight:720}),camera,new T.Vector3(0,centerY,0));
  const room=buildAtrium(scene,{},{rig,discover:id=>log.record(id)});
  input.update(6,-1,1,false,false,20);
  room(20,1,camera);
  const fruit=scene.getObjectByName('Garden/fruit'),reader=scene.getObjectByName('Garden/reader');
  const head=()=>reader.getObjectByName('head').getWorldPosition(new T.Vector3());
  const rest=head(),branch=fruit.position.clone(),twig=scene.getObjectByName('Garden/twig');
  scene.updateMatrixWorld();
  const diameter=new T.Box3().setFromObject(fruit.children[0]).getSize(new T.Vector3()).x;
  assert.ok(diameter>.14&&diameter<.24);
  assert.equal(fruit.children.some(o=>o.isSprite),false);
  room(21.2,1,camera);
  assert.ok(fruit.position.distanceTo(branch)>.006);
  assert.ok(twig.localToWorld(twig.geometry.parameters.path.getPoint(1)).distanceTo(
    fruit.localToWorld(new T.Vector3(0,.305,0)))<.003);
  room(20,1,camera);
  const tap=p=>{
    const caster=new T.Raycaster();
    caster.setFromCamera(p,camera);
    return room.tap(caster,input.ripple);
  };
  assert.equal(tap(branch.clone().project(camera)),'tree');
  room(20.89,1,camera);
  assert.ok(fruit.position.y<branch.y-1&&head().y<rest.y-.1);
  const person=scene.getObjectByName('Staff/tablet');
  assert.equal(tap(person.position.clone().add(new T.Vector3(0,1,0)).project(camera)),'staff');
  assert.equal(tap({x:.7,y:-.04}),'wall');
  assert.ok(!log.has('wall'));
  const slit=scene.getObjectByName('IQC/slits');
  for(const dx of [0,.81,-.8]){
    const gap=slit.getWorldPosition(new T.Vector3());gap.x+=dx;
    assert.equal(tap(gap.project(camera)),'wall');
    assert.equal(log.has('wall'),false);
  }
  for(const dx of [-.43,.43]){
    const target=slit.getWorldPosition(new T.Vector3());target.x+=dx;
    assert.equal(tap(target.project(camera)),'wall');
    assert.ok(log.has('wall'));
  }
  assert.equal(tap({x:.21,y:-.91}),'floor');
  assert.equal(log.has('hoist'),false);
  const worker=scene.getObjectByName('Hoist/operator');
  const cargo=scene.getObjectByName('Hoist/cargo');
  const beam=scene.getObjectByName('Hoist/beam');
  const at=obj=>obj.getWorldPosition(new T.Vector3());
  assert.ok(worker?.visible&&worker.getObjectByProperty('isSkinnedMesh',true));
  const assembly=scene.getObjectByName('Hoist');
  const size=new T.Box3().setFromObject(assembly).getSize(new T.Vector3());
  assert.ok(size.x<5.2&&size.y>14);
  const base=at(cargo);

  assert.equal(tap({x:-.596,y:.09}),'screen');
  assert.equal(tap({x:0,y:.57}),'injector');
  const cat=scene.getObjectByName('Garden/kitten');
  assert.equal(tap(cat.position.clone().add(new T.Vector3(0,.26,0)).project(camera)),'grass');
  assert.equal(log.count,6);
  input.toggleOverview();input.update(6,-1,1,false,false,20);
  room(20.89,1,camera);
  const target=at(worker).add(new T.Vector3(0,1.32,0)).project(camera);
  const iqc=at(slit).project(camera);
  assert.ok(target.x>iqc.x&&target.x<1&&Math.abs(target.y)<1);
  assert.ok(base.clone().project(camera).x>iqc.x);
  assert.equal(tap(target),'hoist');
  assert.ok(log.has('hoist'));
  assert.equal(log.count,7);
  room(21.36,1,camera);
  assert.ok(person.getObjectByProperty('isSkinnedMesh',true).parent.position.y>.5);
  room(21.8,1,camera);
  const stories=scene.getObjectByName('Atrium/stories');
  assert.ok(stories.visible&&stories.children.some(o=>o.count>0));
  room(28.2,1,camera);
  assert.equal(stories.visible,false);
  assert.ok(at(cargo).y-base.y>12);
  assert.equal(tap(at(beam).project(camera)),'hoist');
  room(29.2,1,camera);
  assert.ok(Math.abs(at(cargo).y-base.y-12.6)<.01);
  assert.equal(tap(at(cargo).project(camera)),'hoist');
  room(38.2,1,camera);
  assert.ok(at(cargo).distanceTo(base)<.01);
  assert.equal(log.count,7);
  assert.ok(branch.distanceTo(fruit.position)<.28);
  room(20,1,camera);
  assert.ok(branch.distanceTo(fruit.position)<1e-6);
  assert.ok(rest.distanceTo(head())<1e-6);
});

test('树冠间隙可点，连续落叶有上限，落地后停止绘制',()=>{
  const {scene,camera,room,rayAt}=openRoom();
  for(const [x,y] of [[398,484],[422,435],[413,490],[422,435]]){
    assert.equal(room.tap(rayAt(x,y)),'tree');
  }
  room(21,1,camera);
  const falling=scene.getObjectByName('Garden/falling');
  assert.ok(falling.visible);
  assert.equal(falling.count,15);
  room(32,1,camera);
  assert.equal(falling.visible,false);
});

test('落果从枝头自由落下，接触头顶才低头，向侧方弹起后归位',async()=>{
  const {fruitFlight}=await import('../site/orchard.js');
  const drop=2.3,contact=Math.sqrt(2*drop/9.81);
  assert.equal(fruitFlight(drop,0).height,drop);
  assert.equal(fruitFlight(drop,contact-.01).bend,0);
  const after=fruitFlight(drop,contact+.19);
  assert.ok(after.bend>.8&&after.side>.2&&after.height>0);
  assert.deepEqual(fruitFlight(drop,3),{height:drop,bend:0,side:0,scale:1});
});

test('两块屏独立临时切台，桌面、诊断终端和新闻可循环，超时自动归还直播',()=>{
  const a=screenProgram(),b=screenProgram();
  assert.equal(a.read(3),'live');
  a.tap(4);assert.equal(a.read(9.99),'desktop');
  assert.equal(b.read(5),'live');
  assert.equal(a.read(10),'live');
  a.tap(13);a.tap(15);
  assert.equal(a.read(19),'terminal');
  assert.equal(a.read(21),'live');
  a.tap(30);a.tap(31);a.tap(32);
  assert.equal(a.read(32),'live');
});

test('推力有回弹，约一秒内回归原路径，不累积位移',()=>{
  assert.equal(pushResponse(-.1),0);
  assert.equal(pushResponse(0),0);
  assert.ok(pushResponse(.16)>.5);
  assert.ok(pushResponse(.54)<0);
  assert.equal(pushResponse(1.3),0);
});

test('命中最近的可见实体，左树、独立屏幕、机组、地面和墙体都可拾取',()=>{
  const scene=new T.Scene();
  buildAtrium(scene);
  const pick=pickScene(scene);
  const fire=(start,end)=>pick(new T.Raycaster(start,end.clone().sub(start).normalize()))?.kind;
  const v=(...p)=>new T.Vector3(...p);
  const panel=scene.children.find(g=>g.name==='LED/orbit');
  const p=panel.position;
  assert.equal(fire(p.clone().add(v(3,0,0)),p),'screen');
  panel.visible=false;
  assert.equal(fire(p.clone().add(v(3,0,0)),p),'wall');
  assert.equal(fire(v(0,8,0),v(0,0,0)),'injector');
  assert.equal(fire(v(7,3,7),v(7,0,7)),'floor');
  const tree=scene.getObjectByName('Garden/crown');
  const top=new T.Box3().setFromObject(tree).getCenter(v(0,0,0));
  assert.equal(fire(top.clone().add(v(5,0,0)),top),'tree');
});

test('视线被墙挡住的行人不接收点击',()=>{
  const scene=new T.Scene();
  buildAtrium(scene);
  const actor=new T.Group();
  actor.name='Staff/test';actor.userData.height=1.7;actor.position.set(0,1,1);
  scene.add(actor);
  const pick=pickScene(scene),ray=new T.Raycaster(new T.Vector3(0,2,4),new T.Vector3(0,0,-1));
  assert.equal(pick(ray).kind,'staff');
  actor.position.z=-68;actor.updateMatrixWorld();
  assert.equal(pick(ray).kind,'wall');
});

test('草丛里露出的小猫也能直接触发猫箱',()=>{
  const {scene,camera}=openRoom();
  const pick=pickScene(scene),cats=[];
  scene.traverse(o=>{if(o.name==='Garden/kitten'&&o.parent.visible)cats.push(o)});
  assert.equal(cats.length,1);
  assert.ok(cats[0].position.x>0);
  assert.ok(cats[0].geometry.index.count/3<=1500);
  const bounds=new T.Box3().setFromObject(cats[0]);
  assert.ok(bounds.max.y-bounds.min.y<.52);
  assert.ok(cats.some(cat=>{
    const ray=new T.Raycaster();
    ray.setFromCamera(cat.position.clone().add(new T.Vector3(0,.37,0)).project(camera),camera);
    return pick(ray)?.obj===cat;
  }));
});

test('手机横竖屏放大草丛里的猫和点击范围，开箱大小不变，收回后恢复',()=>{
  function sample(width,height,coarse,tapHeight){
    const scene=new T.Scene();
    buildAtrium(scene,{},renderProfile(width,height,coarse));
    const cat=scene.getObjectByName('Garden/kitten');
    const base=cat.position.clone(),idle=cat.scale.x;
    const ray=new T.Raycaster(base.clone().add(new T.Vector3(0,tapHeight,2)),new T.Vector3(0,0,-1));
    const hit=pickScene(scene)(ray);
    assert.ok(hit?.obj===cat,'点击猫的上缘应命中猫箱');
    const show=stories(scene);
    show.play(hit,ray.ray,0);
    show.update(2,1);
    const opened=cat.scale.x;
    assert.ok(opened>idle);
    show.update(5,1);
    assert.equal(cat.scale.x,idle);
    assert.ok(cat.position.equals(base));
    return {idle,opened};
  }
  const desktop=sample(1280,720,false,.37);
  assert.equal(desktop.idle,.52);
  for(const [w,h] of [[390,844],[844,390]]){
    const phone=sample(w,h,true,.55);
    assert.equal(phone.idle,desktop.idle*1.5);
    assert.equal(phone.opened,desktop.opened);
  }
});
