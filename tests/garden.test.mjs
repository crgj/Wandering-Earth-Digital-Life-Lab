import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group} from 'three';
import {plantGarden} from '../site/garden.js';

test('稀疏树冠的每片叶子都着生在枝条上，独立于下层草丛消隐',()=>{
  const garden=new Group(),bed=new Group();
  garden.add(bed);
  let crown;
  plantGarden(bed,{},0,0,2.98,5.31,6.65,0,{register:object=>{crown=object}});
  assert.equal(crown.parent,garden);
  const {position,pigment}=crown.geometry.attributes;
  let leaves=0;
  for(let i=0;i<position.count;i++){
    assert.ok(Number.isFinite(position.getX(i)+position.getY(i)+position.getZ(i)));
    if(pigment.getZ(i)<0)continue;
    assert.equal(pigment.getY(i),0,'叶柄须随枝条摆动');
    leaves++;
    i+=4;
  }
  assert.ok(leaves>1500 && leaves<12000,'leaf count '+leaves);
});

test('中庭保留成年树冠，草木总三角面数低于 17 万',async()=>{
  const {buildAtrium}=await import('../site/atrium.js');
  const scene=new Group();
  buildAtrium(scene);
  let faces=0,leaves=0;
  scene.traverse(o=>{
    const p=o.geometry?.attributes.pigment;
    if(!p)return;
    faces+=o.geometry.index.count/3;
    if(o.parent===scene)for(let i=0;i<p.count;i++)if(p.getZ(i)>=0)leaves+=.2;
  });
  assert.ok(leaves>7000&&leaves<9000,'leaves '+leaves);
  assert.ok(faces<170000,'faces '+faces);
});
