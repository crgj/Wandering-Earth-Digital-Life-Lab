import {fallExperiment} from './free-fall.js';
import * as T from 'three';
import {jetLift,burnTime,landingTime} from './physics.js';
import {liveLayer} from './room-renderer.js';

const smooth=T.MathUtils.smoothstep,tau=Math.PI*2;
const ink=0x192735,steel=0x546777,ice=0x92eaff,amber=0xffaf34;
// All story props share three instanced draws. No texture uploads, scene
// traversal or animation timers while the room is idle.
export function stories(scene){
  const root=new T.Group();
  root.name='Atrium/stories';
  root.visible=false;scene.add(root);
  const material=new T.ShaderMaterial({
    vertexShader:`
      varying vec3 rgb;
      void main(){
        vec3 n=normalize(mat3(instanceMatrix)*normal);
        float key=dot(n,normalize(vec3(-.35,.86,.42)));
        rgb=instanceColor*(.73+.29*key);
        gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:'varying vec3 rgb;void main(){gl_FragColor=vec4(rgb,1.);}'
  });
  const parent=new T.Object3D(),pose=new T.Object3D(),tint=new T.Color(),world=new T.Matrix4();
  function batch(geometry,capacity){
    const mesh=new T.InstancedMesh(geometry,material,capacity);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.setColorAt(0,tint);mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled=false;mesh.layers.set(liveLayer);root.add(mesh);
    return (x,y,z,w,h,d,color,rx=0,ry=0,rz=0)=>{
      pose.position.set(x,y,z);pose.rotation.set(rx,ry,rz);
      pose.scale.set(w,h,d);pose.updateMatrix();
      mesh.setMatrixAt(mesh.count,world.multiplyMatrices(parent.matrix,pose.matrix));
      mesh.setColorAt(mesh.count++,tint.setHex(color,T.LinearSRGBColorSpace));
    };
  }
  const box=batch(new T.BoxGeometry(),168);
  const round=batch(new T.CylinderGeometry(.5,.5,1,16),48);

  const cone=batch(new T.ConeGeometry(.5,1,10),6);

  // Two possibilities are indicated while sealed. Opening the lid reveals
  // a single pose. The random choice is a playful analogy, not a quantum model.
  function cat(t,{awake,kitten}){
    const open=smooth(t,.94,1.6),rise=smooth(t,1.26,1.94);
    const tilt=-1.86*open;
    box(0,.35,0,1.76,.7,1.03,ink);
    box(0,.38,.521,1.62,.48,.03,0x394b56);
    for(const s of [-1,1]){
      box(s*.795,.345,0,.059,.694,1.098,steel);
      const on=t<1.26?Math.sin(t*17)*s>0:(s>0)===awake;
      box(s*.444,.37,.556,.46,.058,.025,on?(s>0?amber:ice):ink);
    }
    box(0,.72+.54*Math.sin(-tilt),-.52+.54*Math.cos(tilt),1.82,.117,1.08,steel,tilt);
    box(0,.711,0,1.65,.033,.997,0x0a1620);
    kitten.userData.stage?.(parent,rise,awake);
  }

  function jet(t){
    const lift=jetLift(t),flare=1-smooth(t,burnTime,burnTime+.12);
    for(const s of [-1,1]){
      if(flare>0){
        const h=(lift+.14)*flare;
        cone(.126*s,lift+.064-h/2,.061,.22*flare,h,.185,ice);
        for(let j=0;j<14;j++){
          const a=j*2.4,k=(j*.758+t*3.7)%1;
          box(s*.126+.25*k*Math.cos(a),lift+.085-k*h,.061+.25*k*Math.sin(a),.024,.109,.024,j%3?ice:amber);
        }
      }
    }
    const u=t<landingTime?t/.52:(t-landingTime)/.4;
    if(u<1)for(let j=0;j<22;j++){
      const a=j*tau/22;
      box(Math.cos(a)*u,.022,Math.sin(a)*u,.065*(1-u),.024,.12*(1-u),ice,0,-a);
    }
  }

  let trial;
  const cues={
    grass:{draw:cat,duration:4.57},
    staff:{draw:jet,duration:1.38}
  };
  const playing=new Map();
  function play(hit,ray,time){
    if(hit.kind==='injector'){
      trial??=fallExperiment(scene);
      trial.start(time);return;
    }
    const kitten=hit.kind==='grass'?hit.obj.parent.getObjectByName('Garden/kitten'):null;
    if(hit.kind==='grass'&&!kitten)return;
    const cue=cues[hit.kind];
    if(!cue)return;
    const pos=hit.point.clone(),yaw=Math.atan2(-ray.direction.x,-ray.direction.z);
    let scale=1;
    if(hit.kind==='grass'){
      kitten.userData.hideInGrass?.();
      pos.copy(kitten.position);pos.y=.53;
      scale=T.MathUtils.clamp(hit.distance*.049,.58,1.35);
    }
    playing.set(hit.kind,{cue,kitten,pos,yaw,scale,time,obj:hit.obj,awake:hit.kind==='grass'&&Math.random()<.5});
  }
  function update(now,build,camera){
    trial?.update(now,camera,build);
    if(!playing.size)return;
    for(const m of root.children)if(m.isInstancedMesh)m.count=0;
    for(const [kind,{cue,pos,yaw,scale,time,obj}] of playing){
      const t=now-time;
      if(build<.99||t>=cue.duration||!obj.visible||!obj.parent.visible){
        if(kind==='grass')playing.get(kind).kitten.userData.hideInGrass?.();
        playing.delete(kind);continue;
      }
      parent.position.copy(kind==='staff'?obj.position:pos);
      parent.rotation.set(0,yaw,0);
      const reveal=(.01+.99*smooth(t,0,.31))*(1-.99*smooth(t,cue.duration-.36,cue.duration));
      parent.scale.setScalar(kind==='staff'?1:scale*reveal);
      parent.updateMatrix();
      cue.draw(t,playing.get(kind));
    }
    root.visible=playing.size>0;
    for(const m of root.children){
      if(!m.isInstancedMesh)continue;
      m.visible=m.count>0;
      if(m.visible)m.instanceColor.needsUpdate=m.instanceMatrix.needsUpdate=true;
    }
  }
  return {play,update,playing(kind){
    return kind==='injector'?!!trial?.active:playing.has(kind);
  }};
}
