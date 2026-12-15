import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildAtrium} from '../site/atrium.js';

test('只保留左侧立柱竖屏和正对中庭的中央后墙横屏，挡住视线时自动隐藏',()=>{
  const scene=new T.Scene(),update=buildAtrium(scene);
  const screens=scene.children.filter(o=>o.name.startsWith('LED/'));
  assert.equal(screens.length,2);
  const orientation=new Set();
  for(const panel of screens){
    const dims=new T.Box3().setFromObject(panel).getSize(new T.Vector3());
    const width=Math.max(dims.x,dims.z);
    assert.ok(Math.max(width,dims.y)>9);
    assert.ok(Math.max(width/dims.y,dims.y/width)>2.6);
    orientation.add(width>dims.y);
    const p=panel.position;
    const normal=panel.getWorldDirection(new T.Vector3());
    if(width>dims.y){
      assert.ok(Math.abs(p.x)<.01&&p.z < -20&&p.z > -21,'横屏贴在后墙中央回廊外沿');
      assert.ok(normal.z>.99&&dims.x>12,'向中庭内展示原有横向大屏');
    }else{
      assert.ok(p.x<-10&&normal.x>.99,'竖屏在左侧立柱上');
    }
    assert.ok(Math.hypot(p.x,p.z)>11);
    const camera=new T.PerspectiveCamera();
    camera.position.copy(p).multiplyScalar(1.35);
    update(1,1,camera);
    assert.equal(panel.visible,false);
    camera.position.negate();camera.position.y=1.2;
    update(1,1,camera);
    assert.equal(panel.visible,true);
  }
  assert.equal(orientation.size,2);
});

test('所内快讯独占竖屏，横屏交替播出联合政府新闻和技术简报，36 条都能看到',async()=>{
  const {channels,onAir}=await import('../site/news.js');
  const seen=new Set();
  for(let t=0;t<396;t++){
    const tall=onAir('orbit',t),wide=onAir('links',t);
    assert.equal(tall.channel,channels.orbit);
    assert.equal(wide.channel,t%33<15?channels.links:channels.compute);
    assert.notEqual(tall.story,wide.story);
    for(const {story} of [tall,wide]){
      assert.ok(story.headline.length<=12&&story.body.length>=20);
      seen.add(story.headline);
    }
  }
  assert.equal(seen.size,36);
  assert.equal(onAir('links',396).story,onAir('links',0).story);
});

test('两块屏都用绘图指令，换稿时才更新纹理，减少动态效果不冻结在扫描中',async t=>{
  const {mountScreens}=await import('../site/screens.js');
  const {onAir}=await import('../site/news.js');
  const text=new Set();
  const pen={
    scale(){},beginPath(){},lineTo(){},moveTo(){},quadraticCurveTo(){},save(){},restore(){},translate(){},
    fill(){},stroke(){},ellipse(){},fillRect(){},createLinearGradient(){return {addColorStop(){}}},
    fillText(value){text.add(value)}
  };
  globalThis.document={createElement(tag){
    assert.equal(tag,'canvas');
    return {getContext:()=>pen};
  }};
  t.after(()=>delete globalThis.document);
  const scene=new T.Scene(),time={value:3};
  const update=mountScreens(scene,{time,build:{value:1}},{register(){}});
  const displays=scene.children.map(panel=>panel.children.find(m=>m.material.uniforms?.diagram).material.uniforms);
  const versions=()=>displays.map(u=>u.diagram.value.version);
  assert.equal(displays.length,2);
  update(3);
  const first=versions();
  update(5);
  assert.deepEqual(versions(),first);
  update(11);
  assert.deepEqual(versions(),[first[0]+1,first[1]]);
  for(let i=11;i<=396;i++){
    text.clear();
    update(i,true);
    for(const panel of displays)assert.ok(panel.changed.value<=time.value-1);
    for(const panel of ['orbit','links']){
      const item=onAir(panel,i).story;
      if(item!==onAir(panel,i-1).story)assert.ok(text.has(item.headline)||item.lines.every(line=>text.has(line)));
    }
  }
});
