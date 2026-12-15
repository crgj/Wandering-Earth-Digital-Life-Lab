import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createPortrait} from '../site/portrait.js';
import {centerY,portraitY} from '../site/dimensions.js';

function projection(t,request){
  globalThis.window=new EventTarget();
  t.after(()=>delete globalThis.window);
  const canvas=Object.assign(new EventTarget(),{
    clientWidth:1280,clientHeight:720,setAttribute(){},getAttribute(){},
    getBoundingClientRect:()=>({width:1280,height:720,left:0,top:0})
  });
  const scene=new T.Scene(),renderer={domElement:canvas,getDrawingBufferSize:r=>r.set(1280,720)};
  const camera=new T.PerspectiveCamera(66,1280/720,.08,122);
  camera.position.set(11,1.18,15);
  camera.lookAt(0,centerY,0);
  camera.updateMatrixWorld();
  const shown=[];
  const portrait=createPortrait(scene,renderer,new T.Vector3(0,portraitY,0),item=>shown.push(item.name),{},request);
  const step=()=>portrait.update(.05,camera,0,1,false,false,0);
  const tap=(x,y)=>{
    for(const type of ['pointerdown','pointerup'])canvas.dispatchEvent(Object.assign(new Event(type),{
      clientX:x,clientY:y,button:0,pointerId:1,isPrimary:true
    }));
  };
  const load=(name,reveal)=>portrait.queue({
    item:{name,view:{back:[0,0,1],up:[0,1,0]}},count:0,order:{count:0,update(){}},dispose(){}
  },reveal);
  if(!request)load('first',false);
  for(let i=0;i<40;i++)assert.equal(step(),1);
  return {tap,load,shown,step};
}

test('首次进入只准备标志，点选后保留标志直至对应肖像可用',t=>{
  let requested=false;
  const {tap,shown,load,step}=projection(t,()=>requested=true);
  assert.equal(requested,false);
  tap(640,360);
  assert.equal(step(),1);
  assert.equal(requested,true);
  for(let i=0;i<100;i++)assert.equal(step(),1);
  assert.deepEqual(shown,[]);
  load('target',true);
  for(let i=0;i<30;i++)step();
  assert.deepEqual(shown,['target']);
  assert.equal(step(),0);
});

test('点击中庭背景保留粒子标志，点中标志才展开肖像',t=>{
  const {tap,step}=projection(t);
  tap(200,540);
  for(let i=0;i<40;i++)assert.equal(step(),1);
  tap(640,360);
  for(let i=0;i<40;i++)step();
  assert.equal(step(),0);
});

test('粒子标志模式下直接选择另一份档案，开始变形时已绑定新肖像',t=>{
  const {load,shown,step}=projection(t);
  load('second',true);
  assert.ok(step()<1);
  assert.deepEqual(shown,['first','second']);
  for(let i=0;i<40;i++)step();
  assert.equal(step(),0);
});
