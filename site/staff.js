import {jetLift} from './physics.js';
import {orchard} from './orchard.js';
import {pushResponse} from './interactions.js';
import {liveLayer} from './room-renderer.js';
import {figureGeometry} from './figures.js';
import {clone} from './vendor/SkeletonUtils.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import * as T from 'three';
import {galleryY,hallScale} from './dimensions.js';

// Routes follow the clear aisles, in metres. Different speeds, dwell times
// and starting offsets keep the staff from falling into step together.
const roster=[
  {from:[-5.21,1.65],to:[-5.21,5.94],speed:.91,wait:3.3,offset:3.27,height:1.69,task:'inspect',body:'male'},
  {from:[-4.98,-6.12],to:[4.72,-6.12],speed:1.24,wait:1.86,offset:5.52,height:1.81,task:'carry',body:'male'},
  {from:[1.46,-9.56],yaw:1.48,height:1.76,task:'explain',body:'male'},
  {from:[2.69,-9.49],yaw:-1.74,height:1.69,task:'listen',body:'female'},
  {from:[-5.93,.26],yaw:1.02,height:1.73,task:'tablet',body:'female'},
  {from:[-11.59,-3.82],to:[-11.59,5.82],speed:1.08,wait:2.2,offset:1.83,height:1.78,task:'patrol',body:'male',upper:1},
  {from:[-4.82,-14.34],to:[-.84,-14.34],speed:.82,wait:5.32,offset:6.6,height:1.68,task:'inspect',body:'male',upper:1},
  {from:[-2.97,-13.86],yaw:.13,height:1.83,task:'observe',body:'female',upper:1},
  {from:[11.53,5.86],to:[11.53,-9.55],speed:1.32,wait:2.7,offset:4.06,height:1.74,task:'carry',body:'male',upper:1},
  {from:[-11.68,-3.68],to:[-11.68,5.2],speed:1.18,wait:3.4,offset:4.1,height:1.77,task:'inspect',body:'female',upper:2},
  {from:[-3.73,-13.95],yaw:.2,height:1.71,task:'observe',body:'male',upper:2},
  {from:[-11.65,4.87],to:[-11.65,-3.9],speed:1.29,wait:3.3,offset:3.51,height:1.74,task:'patrol',body:'male',upper:4},
  {from:[-3.73,-13.95],yaw:.35,height:1.68,task:'observe',body:'male',upper:5}
];
for(const route of roster){
  route.from=route.from.map(n=>n*hallScale);
  if(route.to)route.to=route.to.map(n=>n*hallScale);
}
const tau=Math.PI*2;
const clamp=T.MathUtils.clamp;
function ease(v){
  const x=clamp(v,0,1);
  return x*x*(3-2*x);
}

export function staffAt(time){
  return roster.map((member,i)=>{
    const {from,to,speed,offset,wait,upper,height,task,body}=member;
    const pose={x:from[0],y:upper?upper*galleryY:0,z:from[1],yaw:member.yaw,
      height,task,body,phase:0,motion:0,clock:time*(.86+.067*i)+i*4.719};
    if(!to)return pose;
    const dx=to[0]-from[0],dz=to[1]-from[1],length=Math.hypot(dx,dz);
    const ramp=.45,travel=length/speed+ramp,leg=travel+wait;
    const cycle=(time+offset)%(leg*2),back=cycle>=leg,t=cycle%leg;
    // Integrate a trapezoidal velocity profile so turns happen at rest.
    const distance=t<ramp?speed*t*t/(2*ramp):
      t<travel-ramp?speed*(t-ramp*.5):length-speed*Math.max(0,travel-t)**2/(2*ramp);
    const f=back?1-distance/length:distance/length;
    pose.x+=f*dx;pose.z+=f*dz;
    const turn=ease((t-travel-wait+.93)/.93);
    pose.yaw=Math.atan2(dx,dz)+Math.PI*(back?1-turn:turn);
    pose.phase=distance/(height*.706);
    pose.motion=clamp(Math.min(t,travel-t)/ramp,0,1);
    return pose;
  });
}

// Reuse the authored skeleton and clips with two sculpted adult meshes and
// walking clips. The floor route controls the distance travelled per stride.
export async function crewRig({scene,animations,parser}){
  const skeleton=await parser.getDependency('skin',0);
  const shapes=far=>({male:figureGeometry(skeleton,false,far),female:figureGeometry(skeleton,true,far)});
  const bodies=shapes(false),distant=shapes(true);
  const source=new T.SkinnedMesh(bodies.male);
  source.bind(skeleton,new T.Matrix4());
  scene.add(source);
  const walk=animations.find(a=>a.name==='walk');
  const idle=animations.find(a=>a.name==='idle');
  const glance=animations.find(a=>a.name==='look_around');
  if(!walk||!idle||!glance)throw Error('Incomplete staff rig');
  const mixer=new T.AnimationMixer(scene);
  mixer.clipAction(idle).play();
  mixer.update(0);
  scene.updateMatrixWorld(true);
  const rest=source.skeleton.bones.map(b=>b.getWorldPosition(new T.Vector3()));
  const height=new T.Box3().setFromObject(scene,true).max.y;
  mixer.stopAllAction();
  return {scene,walk,idle,glance,height,bodies,distant,geometry:source.geometry,rest};
}

function porcelain(shared,shade){
  return new T.ShaderMaterial({
    uniforms:{...shared,tone:{value:shade}},
    vertexShader:`
      #include <skinning_pars_vertex>
      varying vec3 p,n,rest;
      void main(){
        rest=position;
        #include <skinbase_vertex>
        #include <beginnormal_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        p=(modelMatrix*vec4(transformed,1.)).xyz;
        n=mat3(modelMatrix)*objectNormal;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 p,n,rest;
      uniform float tone;
      void main(){
        vec3 N=normalize(n),eye=normalize(cameraPosition-p);
        float rim=pow(1.-max(0.,dot(eye,N)),3.);
        float soft=max(0.,.29+.71*dot(N,normalize(vec3(-.7,.86,.25))));
        float fill=max(0.,dot(N,normalize(vec3(0.,4.,0.)-p)));
        vec3 reflected=vec3(.082,.058,.032)*max(0.,-N.y);
        vec3 color=vec3(.91,.954,1.)*tone*(.28+.49*soft+.29*fill)+rim*.18+reflected;
        color=mix(color,vec3(.112,.153,.197),1.-exp(-.030*max(0.,length(p-cameraPosition)-7.)));
        if(abs(rest.y+.844)<.026)color+=vec3(.12,.46,.66);
        gl_FragColor=vec4(color,1.);
      }`
  });
}

function staffMember(scene,shared,rig,member){
  const actor=clone(rig.scene),group=new T.Group();
  group.add(actor);scene.add(group);group.visible=false;
  const mixer=new T.AnimationMixer(actor);
  const walk=mixer.clipAction(rig.walk).play();
  const watch=['inspect','listen','observe'].includes(member.task);
  const idle=mixer.clipAction(watch?rig.glance:rig.idle).play();
  const material=porcelain(shared,1.08);
  const mesh=actor.getObjectByProperty('isSkinnedMesh',true);
  mesh.material=material;
  // Conservative local bounds cover the complete walk, bag and gestures.
  // Avoid Three.js recomputing a skinned bound from every vertex.
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,rig.height*.5,0),rig.height*.79);
  let far=false;
  const s=member.height/rig.height;
  actor.scale.setScalar(s);
  const shade=new T.Mesh(new T.PlaneGeometry(1.31,1.32),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v;
      void main(){v=2.*uv-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;void main(){gl_FragColor=vec4(.01,.015,.02,.69*exp(-3.8*dot(v,v)));}`
  }));
  shade.rotation.x=-Math.PI/2;shade.position.y=.009;
  group.add(shade);
  const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  function prop(w,h,d,color,parent=actor){
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color}));
    parent.add(mesh);return mesh;
  }
  const task=member.task;
  const right=actor.getObjectByName('hand_R');
  let bag;
  if(task==='carry'){
    bag=prop(.127,.263,.392,0x344150);
    prop(.021,.105,.123,0x181d22,bag).position.y=.17;
    prop(.131,.014,.368,0x9c9583,bag).position.y=.034;
  }
  if(task==='operate'){
    const hat=new T.Mesh(new T.SphereGeometry(.127,12,6,0,tau,0,Math.PI/2),new T.MeshBasicMaterial({color:0xffb833}));
    hat.scale.set(1,.95,1.12);
    actor.add(hat);
    hat.position.y=rig.height-.089;
    prop(.262,.026,.315,0xfb961e,hat).position.z=.026;
    const vest=prop(.407,.41,.257,0xad6328);
    vest.position.set(0,1.314,.012);
    prop(.423,.057,.27,0xd3bf94,vest).position.y=-.08;
    const control=prop(.29,.124,.205,0x2b3342);
    control.position.set(0,1.119,.37);
    prop(.155,.028,.104,0xffca70,control).position.y=.074;
  }
  if(task==='tablet'){
    const tablet=prop(.285,.186,.022,0x22303c);
    tablet.rotation.x=.91;tablet.position.set(0,1.229,.356);
    prop(.259,.156,.007,0x93d9ee,tablet).position.z=-.013;
  }
  // Rotate the actual arm chains about their joints for tool use and speech.
  function direct(name,child,goal){
    const joint=actor.getObjectByName(name),tip=actor.getObjectByName(child);
    const start=joint.getWorldPosition(v());
    const toward=actor.localToWorld(goal).sub(start).normalize();
    const dir=tip.getWorldPosition(v()).sub(start).normalize();
    const q=new T.Quaternion().setFromUnitVectors(dir,toward);
    const basis=joint.parent.getWorldQuaternion(new T.Quaternion());
    joint.quaternion.premultiply(q.multiply(basis).premultiply(basis.clone().invert()));
  }
  function update({x,y,z,yaw,phase,motion,clock,signal=0},distance){
    far=distance>(far?16:19);
    mesh.geometry=(far?rig.distant:rig.bodies)[member.body];
    group.position.set(x,y+.003,z);
    group.rotation.y=yaw;
    walk.time=(phase%1)*rig.walk.duration;
    idle.time=clock%idle.getClip().duration;
    idle.setEffectiveWeight(1-motion);walk.setEffectiveWeight(motion);
    mixer.update(0);
    if(task==='operate'){
      direct('upperarm_L','forearm_L',v(.27,1.087,.135));
      direct('forearm_L','hand_L',v(.154,1.15,.37));
      const up=.28+.69*signal+.09*Math.sin(3*clock);
      direct('upperarm_R','forearm_R',v(-.46,1.08+.46*up,.189));
      direct('forearm_R','hand_R',v(-.52+.135*Math.sin(clock*4),1.27+.71*up,.377));
      direct('neck','head',v(0,1.94,-.13*signal));
    }
    if(task==='tablet'||task==='observe'){
      const h=task==='tablet'?1.23:1.085;
      for(const side of [1,-1]){
        const suffix=side>0?'_L':'_R';
        direct('upperarm'+suffix,'forearm'+suffix,v(.239*side,1.116,.12));
        direct('forearm'+suffix,'hand'+suffix,v(.105*side,h,.353));
      }
    }
    if(task==='explain'){
      direct('forearm_L','hand_L',v(.154,1.19+.14*Math.sin(clock*2.17),.37));
    }
    if(bag){
      direct('upperarm_R','forearm_R',v(-.282,1.13,-.04));
      direct('forearm_R','hand_R',v(-.284,.88,.054));
      actor.worldToLocal(right.getWorldPosition(bag.position));
      bag.position.y-=.276;
      bag.rotation.x=.097*motion*Math.sin(phase*tau);
    }
  }
  function sit(x,z){
    update({x,y:.425,z,yaw:1.17,phase:0,motion:0,clock:0},10);
    actor.position.y=-.398;
    for(const side of [1,-1]){
      const end=side===1?'_L':'_R';
      direct('thigh'+end,'calf'+end,v(.163*side,.894,.39));
      direct('calf'+end,'foot'+end,v(.159*side,.486,.439));
      direct('foot'+end,'toe'+end,v(.16*side,.43,.57));
      direct('upperarm'+end,'forearm'+end,v(.235*side,1.076,.119));
      direct('forearm'+end,'hand'+end,v(.15*side,.985,.368));
    }
    const seat=prop(.98,.085,.54,0x38434a,group);
    seat.position.y=.355;
    prop(.73,.34,.34,0x212938,group).position.y=.17;
    prop(.86,.017,.015,0xffbb65,seat).position.z=.273;
    const spine=actor.getObjectByName('spine'),neck=actor.getObjectByName('neck');
    const base=spine.quaternion.clone(),rest=neck.quaternion.clone();
    group.updateMatrixWorld(true);
    const head=actor.getObjectByName('head').getWorldPosition(v());
    head.y=group.position.y+actor.position.y+member.height;
    group.name='Garden/reader';
    group.visible=true;
    group.traverse(o=>o.layers.set(liveLayer));
    return {group,head,bend(amount){
      spine.quaternion.copy(base);
      neck.quaternion.copy(rest);
      const axis=v(1,0,0).applyQuaternion(group.quaternion);
      function bow(bone,angle){
        const local=axis.clone().applyQuaternion(bone.parent.getWorldQuaternion(new T.Quaternion()).invert());
        bone.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(local,angle));
      }
      bow(spine,.33*amount);
      bow(neck,.43*amount);
      actor.position.y=-.398-.086*amount;
    }};
  }
  group.name='Staff/'+task;
  group.userData.height=member.height;
  const lean=new T.Vector3();
  let start=-Infinity;
  group.userData.push=(now,dir)=>{
    start=now;
    // Keep a sideways component visible even when the impulse runs along
    // the viewing direction. Displace the rig inside its protected bounds.
    lean.set(dir.x-dir.z*1.43,0,dir.z+dir.x*1.43).normalize();
  };
  function react(now){
    const response=pushResponse(now-start);
    actor.position.y=jetLift(now-start);
    group.position.addScaledVector(lean,.32*response);
    const {y}=group.rotation;
    actor.rotation.z=-.21*response*(lean.x*Math.cos(y)-lean.z*Math.sin(y));
    actor.rotation.x=.21*response*(lean.z*Math.cos(y)+lean.x*Math.sin(y));
  }
  group.traverse(o=>o.layers.set(liveLayer));
  return {group,update,react,sit};
}

export async function loadCrew(){
  return crewRig(await new GLTFLoader().loadAsync('assets/crew.glb'));
}

export function addStaff(scene,shared,guard,galleries,rig){
  if(!rig)return ()=>{};
  const crown=scene.getObjectByName('Garden/crown');
  if(crown){
    const {x,z}=crown.material.uniforms.treeBase.value;
    const reader=staffMember(scene,shared,rig,{task:'read',height:1.79,body:'male'});
    orchard(scene,crown,reader.sit(x+1.79,z+1.56));
  }
  const operator=staffMember(scene,shared,rig,{task:'operate',height:1.79,body:'male'});
  operator.group.name='Hoist/operator';
  operator.group.userData.pickSize=new T.Vector3(1.16,2.14,1.13);
  operator.group.userData.pickOffset=1.01;
  operator.group.userData.titleOffset=1.85;
  const station={x:15.65,y:0,z:-3.42,yaw:-2.34,phase:0,motion:0};
  const people=roster.map(person=>staffMember(scene,shared,rig,person));
  const bounds=roster.map(()=>new T.Box3());
  const hidden=roster.map(()=>false),position=new T.Vector3();
  const clip=new T.Matrix4(),frustum=new T.Frustum(),reflected=new T.Box3();
  return (time,camera,now,signal=0)=>{
    const eye=camera.position;
    operator.group.visible=shared.build.value>.965;
    if(operator.group.visible)operator.update({...station,clock:time,signal},eye.distanceTo(operator.group.position));
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    staffAt(time).forEach((pose,i)=>{
      const {x,y,z,height}=pose;
      const person=people[i],box=bounds[i];
      person.group.visible=false;
      if(shared.build.value<.98)return;
      position.set(x,y,z);
      box.min.set(x-.68,y,z-.68);box.max.set(x+.68,y+height+.08,z+.68);
      hidden[i]=guard.blocks(eye,box,hidden[i]);
      const distance=position.distanceTo(eye);
      if(hidden[i]||distance<4)return;
      if(y&&!galleries.some(g=>g.y===y&&g.group.visible&&g.bounds.containsPoint(position)))return;
      // Skip rig work only when both the body and its mirror are offscreen.
      if(!frustum.intersectsBox(box)){
        reflected.copy(box);
        reflected.min.y=-box.max.y;reflected.max.y=-box.min.y;
        if(!frustum.intersectsBox(reflected))return;
      }
      person.group.visible=true;
      person.update(pose,distance);
      person.react(now);
    });
  };
}
