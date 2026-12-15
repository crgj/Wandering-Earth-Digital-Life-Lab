import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {calloutFrame} from '../site/callout.js';
import {centerY} from '../site/dimensions.js';

test('三维指引线连接标注与显示器，相机转动时跟随，竖屏与缩放时不越界',()=>{
  const camera=new T.PerspectiveCamera(64,1,.08,70);
  const center=new T.Vector3(0,centerY,0);
  for(const [w,h] of [[1280,720],[390,844],[900,840],[2560,1080]]){
    const mobile=w<=h;
    const width=w*(mobile?.9:.24),height=mobile?70:158;
    for(const distance of [10.3,18.4,32])for(const angle of [-.72,.65,1.99]){
      camera.position.set(distance*Math.sin(angle),2,distance*Math.cos(angle));
      camera.lookAt(center);
      camera.setViewOffset(w,h,0,mobile?.139*h:0,w,h);
      camera.updateMatrixWorld();
      const f=calloutFrame(camera,center,.56,w,h,width,height);
      assert.ok(f.pin.distanceTo(center)<7.1);
      assert.ok(Math.abs(f.pin.y-f.end.y)>.05);
      for(const i of [-1,1])for(const j of [-1,1]){
        const ndc=new T.Vector3(i*width/2,j*height/2,0).multiplyScalar(f.scale)
          .applyQuaternion(f.orientation).add(f.position).project(camera);
        assert.ok(Math.abs(ndc.x)<1 && Math.abs(ndc.y)<1);
      }
    }
  }
});
test('主标注初始隐藏，只在命中中央显示体或移动到标注控件时保留',async()=>{
  const {displayHover}=await import('../site/callout.js');
  const T=await import('three');
  const camera=new T.PerspectiveCamera(65,16/9,.08,122);
  camera.position.set(10,1.2,15);camera.lookAt(0,8.8,0);camera.updateMatrixWorld();
  const root=new EventTarget(),canvas=new EventTarget(),bio={contains:n=>n===root};
  Object.assign(canvas,{clientWidth:1280,clientHeight:720});
  const visible=displayHover(root,canvas,bio);
  const send=(where,type,x,y,pointerType='mouse')=>where.dispatchEvent(Object.assign(new Event(type),{clientX:x,clientY:y,pointerType}));
  assert.equal(visible(camera,0),false);
  send(canvas,'pointermove',640,360);
  assert.equal(visible(camera,.1),true);
  send(canvas,'pointermove',20,60);
  assert.equal(visible(camera,.8),false);
  send(canvas,'pointermove',640,360);
  assert.equal(visible(camera,1),true);
  send(root,'pointermove',950,275);
  assert.equal(visible(camera,3),true);
  send(root,'pointerleave',1290,390);
  assert.equal(visible(camera,3.6),false);
  send(canvas,'pointerdown',640,360,'touch');
  assert.equal(visible(camera,4),true);
  send(canvas,'pointerup',640,360,'touch');
  assert.equal(visible(camera,7),false);
});
