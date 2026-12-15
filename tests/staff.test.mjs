import {test} from 'node:test';
import assert from 'node:assert/strict';
import {staffAt} from '../site/staff.js';
import {galleryY,hallScale} from '../site/dimensions.js';

test('不同楼层均有真人比例的工作人员，行走、停留与转身连续，避开装置及种植池',()=>{
  const previous=staffAt(0),speeds=new Set(),walking=new Set(),resting=new Set();
  assert.ok(previous.length>=6);
  assert.ok(previous.some(p=>p.y===galleryY)&&previous.some(p=>p.y===0)&&previous.some(p=>p.y===8.4)&&previous.some(p=>p.y===21));
  assert.ok(new Set(previous.map(p=>p.task)).size>=4);
  for(let j=1;j<=1200;j++){
    const team=staffAt(j/20);
    for(const [i,person] of team.entries()){
      const {x,y,z,height}=person;
      const prev=previous[i];
      assert.ok(height>=1.56 && height<=1.95);
      const speed=Math.hypot(x-prev.x,z-prev.z)*20;
      assert.ok(speed<1.65 && Number.isFinite(person.yaw));
      if(speed>.7){walking.add(i);speeds.add(speed.toFixed(1))}
      if(speed<.01)resting.add(i);
      if(y===0){
        assert.ok(Math.max(Math.abs(x),Math.abs(z))>7.1);
        for(const [cx,cz,w,d] of [[-8.08,.17,3.44,3.81],[7.57,-.48,2.93,4.32],[4.65,-10.65,2.24,5.6],[-8.45,-10.17,2.44,3.8],[-6.02,9.23,2.51,2.03],[10.67,4.11,2.56,3.32]]){
          assert.ok(Math.abs(x-cx*hallScale)>w*.63+.28 || Math.abs(z-cz*hallScale)>d*.63+.28);
        }
      }
      previous[i]=person;
    }
  }
  assert.ok(walking.size>=4&&speeds.size>=3);
  assert.ok([...walking].every(i=>resting.has(i)));
});
test('工作人员从人体网格读取完整的双侧四肢、关节权重和绑定姿态',async()=>{
  const {GLTFLoader}=await import('../site/vendor/GLTFLoader.js');
  const {readFileSync}=await import('node:fs');
  const {crewRig}=await import('../site/staff.js');
  const a=readFileSync('site/assets/crew.glb');
  assert.ok(a.length<150000);
  const rig=await crewRig(await new GLTFLoader().parseAsync(a.buffer.slice(a.byteOffset,a.byteOffset+a.length),''));
  const {skinWeight,position}=rig.geometry.attributes;
  assert.ok(rig.rest.length>=50);
  assert.ok(rig.rest[5].y-rig.rest[0].y>.58);
  assert.ok(rig.height>1.74&&rig.height<1.85);
  assert.ok(rig.walk.duration>1);
  assert.equal(skinWeight.count,position.count);
  assert.ok(position.count>3000 && rig.rest[4].y>rig.rest[0].y && rig.rest[47].x>rig.rest[51].x);
  assert.deepEqual([...new Set(staffAt(0).filter(p=>p.y===0).map(p=>p.body))].sort(),['female','male']);
  const bodies=rig.bodies;
  assert.notEqual(bodies.male,bodies.female);
  const shoulderWidths=[];
  for(const body of [bodies.male,bodies.female]){
    const {position,skinIndex,skinWeight,normal}=body.attributes;
    assert.ok(position.count>3000);
    let shoulder=0;
    for(let i=0;i<position.count;i++){
      assert.ok(Number.isFinite(normal.getY(i)));
      const weight=skinWeight.getX(i)+skinWeight.getY(i)+skinWeight.getZ(i)+skinWeight.getW(i);
      assert.ok(Math.abs(weight-1)<1e-5&&skinIndex.getX(i)<rig.rest.length);
      if(position.getY(i)>.54&&position.getY(i)<.61)shoulder=Math.max(shoulder,position.getX(i));
    }
    shoulderWidths.push(shoulder);
  }
  assert.ok(shoulderWidths[0]>shoulderWidths[1]);
  const T=await import('three');
  const mixer=new T.AnimationMixer(rig.scene);
  let mannequin;
  rig.scene.traverse(node=>{if(node.isSkinnedMesh)mannequin=node});
  for(const body of Object.values(bodies))assert.ok(body.index.count/3<6400);
  for(const body of Object.values(rig.distant))assert.ok(body.index.count/3<2100);
  for(const body of [...Object.values(bodies),...Object.values(rig.distant)]){
    mannequin.geometry=body;
    for(const clip of [rig.idle,rig.walk]){
      mixer.stopAllAction();
      mixer.clipAction(clip).play();
      for(let sample=0;sample<8;sample++){
        mixer.setTime(clip.duration*sample/8);
        rig.scene.updateMatrixWorld(true);
        mannequin.computeBoundingBox();
        const ground=mannequin.boundingBox.min.y;
        assert.ok(Math.abs(ground)<.026,'足底相对地面高度 '+ground);
      }
    }
  }
});
