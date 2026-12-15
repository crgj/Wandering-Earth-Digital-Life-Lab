import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {span} from '../site/dimensions.js';
import {sightline} from '../site/occlusion.js';

test('自动消隐保护方形显示器的四角，移开相机后恢复，背后物体始终保留',()=>{
  const scene=new T.Scene();
  const protect=sightline();
  const obstacle=(x,z)=>{
    const obj=new T.Mesh(new T.BoxGeometry(.4,6,.4));
    scene.add(obj);obj.position.set(x,3,z);
    protect.register(obj);
    return obj;
  };
  const halfWidth=1.93*span;
  const projectedEdge=halfWidth*(23-11)/(23-halfWidth);
  const trunk=obstacle(0,11),edge=obstacle(projectedEdge,11),rear=obstacle(0,-12);
  const clear=obstacle(projectedEdge+.81,11);
  protect.update(new T.Vector3(0,1,23));
  assert.deepEqual([trunk.visible,edge.visible,rear.visible],[false,false,true]);
  assert.equal(clear.visible,true,'显示器外侧的物体保持可见');
  protect.update(new T.Vector3(-23,1,0));
  assert.deepEqual([trunk.visible,edge.visible,rear.visible],[true,true,true]);
});
