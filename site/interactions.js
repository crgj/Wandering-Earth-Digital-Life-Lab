import {feedback} from './feedback.js';
import {reactionSeconds} from './dimensions.js';
import * as T from 'three';
import {architectureLayer,liveLayer} from './room-renderer.js';
import {seededRandom} from './emblems.js';
import {stories} from './stories.js';

// Staff sway returns to zero without changing the authored walk phase.
export function pushResponse(age){
  if(age<=0||age>=1.2)return 0;
  return 1.75*Math.sin(8*age)*Math.exp(-3.7*age)*(1-T.MathUtils.smoothstep(age,.82,1.2));
}

// Keep openings between limbs, but treat wind-blown sprays of leaves as
// clusters. A tap through a leaf-sized gap should still shake that branch.
function crownCells(obj){
  const cells=new Map(),p=new T.Vector3(),positions=obj.geometry.attributes.position;
  for(let i=0;i<positions.count;i+=4){
    p.fromBufferAttribute(positions,i).applyMatrix4(obj.matrixWorld);
    const id=Math.floor(p.x/.8)*65536+Math.floor(p.y/.8)*256+Math.floor(p.z/.8);
    if(!cells.has(id))cells.set(id,new T.Box3());
    cells.get(id).expandByPoint(p);
  }
  return Array.from(cells.values(),box=>box.expandByScalar(.23));
}

// Pick against independently hidden sections, never the combined GPU copy.
// Build the broad phase once. Only a completed tap visits the narrow phase.
export function pickScene(scene){
  scene.updateMatrixWorld(true);
  const targets=[],unit=new T.Matrix4(),world=new T.Matrix4();
  scene.traverse(obj=>{
    const add=(kind,bounds,detail=false)=>targets.push({obj,bounds,kind,detail});
    if(obj.isInstancedMesh&&obj.layers.isEnabled(architectureLayer)){
      const kind=obj.parent.userData.target??'wall';
      const bounds=new T.Box3().setFromObject(obj);
      // All boxes in the building are axis aligned, including the jets.
      add(kind,bounds,'boxes');
    }else if(obj.name==='IQC/slits'){
      add('wall',new T.Box3().setFromObject(obj).expandByScalar(.115),'slits');
    }else if(obj.name.startsWith('Hoist/')&&obj.userData.pickSize){
      add('hoist',new T.Box3());
    }else if(obj.name.startsWith('Staff/')){
      add('staff',new T.Box3());
    }else if(obj.name==='Garden/fruit'){
      add('tree',new T.Box3(),'fruit');
    }else if(obj.name==='Garden/crown'){
      add('tree',new T.Box3().setFromObject(obj).expandByScalar(.23),crownCells(obj));
    }else if(obj.name==='Garden/kitten'){
      add('grass',new T.Box3().setFromObject(obj).expandByScalar(.19));
    }else if(obj.name==='Garden/grass'){
      add('grass',new T.Box3().setFromObject(obj).expandByScalar(.06));
    }else if(obj.name==='LED/display'){
      add('screen',new T.Box3().setFromObject(obj).expandByScalar(.045));
    }else if(obj.isReflector){
      add('floor',new T.Box3().setFromObject(obj));
    }
  });
  const point=new T.Vector3(),cell=new T.Box3();
  const cast=caster=>{
    const ray=caster.ray;
    let closest=null,distance=Infinity;
    function consider(target,pt){
      const depth=ray.origin.distanceTo(pt);
      if(depth<distance){
        distance=depth;
        closest={kind:target.kind,obj:target.obj,point:pt.clone(),distance};
      }
    }
    for(const target of targets){
      const {obj,bounds,kind,detail}=target;
      if(!obj.visible||!obj.parent.visible)continue;
      if(detail==='fruit'){
        const pad=T.MathUtils.clamp(ray.origin.distanceTo(obj.position)*.021,.33,.75);
        bounds.min.copy(obj.position).addScalar(-pad);
        bounds.max.copy(obj.position).addScalar(pad);
      }
      if(kind==='hoist'){
        obj.getWorldPosition(point);
        point.y+=obj.userData.pickOffset??0;
        bounds.setFromCenterAndSize(point,obj.userData.pickSize);
      }
      if(kind==='staff'){
        const {x,y,z}=obj.position;
        const pad=T.MathUtils.clamp(ray.origin.distanceTo(obj.position)*.015,.36,.63);
        bounds.min.set(x-pad,y,z-pad);
        bounds.max.set(x+pad,y+obj.userData.height+.08,z+pad);
      }
      if(!ray.intersectBox(bounds,point))continue;
      if(!bounds.containsPoint(ray.origin)&&point.distanceTo(ray.origin)>distance)continue;
      if(detail==='slits'){
        // Test the two individual apertures on the actual facade plane.
        const m=obj.matrixWorld.elements;
        if(Math.abs(ray.direction.z)<1e-6)continue;
        const t=(m[14]-ray.origin.z)/ray.direction.z;
        if(t<=0)continue;
        ray.at(t,point);
        if(Math.abs(point.y-m[13])<.59&&obj.children.some(lamp=>Math.abs(point.x-lamp.matrixWorld.elements[12])<.21))
          consider(target,point);
      }else if(detail==='boxes'){
        for(let i=0;i<obj.count;i++){
          obj.getMatrixAt(i,unit);
          const m=world.multiplyMatrices(obj.matrixWorld,unit).elements;
          const dx=Math.abs(m[0])*.5,dy=Math.abs(m[5])*.5,dz=Math.abs(m[10])*.5;
          cell.min.set(m[12]-dx,m[13]-dy,m[14]-dz);
          cell.max.set(m[12]+dx,m[13]+dy,m[14]+dz);
          if(ray.intersectBox(cell,point))consider(target,point);
        }
      }else if(kind==='tree'&&detail!=='fruit'){
        for(const branch of detail)if(ray.intersectBox(branch,point))consider(target,point);
      }else consider(target,point);
    }
    return closest;
  };
  return cast;
}

// Reuse a bounded pool of folded leaves. Gravity reaches terminal velocity,
// while drag, petiole rotation and a small lift oscillation vary per leaf.
export function leafFall(scene){
  const capacity=15;
  const leaf=new T.BufferGeometry();
  leaf.setAttribute('position',new T.Float32BufferAttribute([
    0,-.11,0, -.048,-.027,.012, 0,-.025,.041, .048,-.027,.012,
    -.036,.048,.002, 0,.055,.033, .036,.048,.002, 0,.125,-.012
  ],3));
  leaf.setIndex([0,2,1,0,3,2,1,2,4,2,5,4,2,3,6,2,6,5,4,5,7,5,6,7]);
  leaf.computeVertexNormals();
  const mesh=new T.InstancedMesh(leaf,new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`
      varying vec3 tint;
      void main(){
        vec4 world=instanceMatrix*vec4(position,1.);
        vec3 n=normalize(mat3(instanceMatrix)*normal);
        float light=abs(dot(n,normalize(vec3(.44,.75,.42))));
        tint=instanceColor*(.8+.58*light)+vec3(.34,.25,.07)*pow(light,8.);
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:'varying vec3 tint;void main(){gl_FragColor=vec4(tint,1.);}'
  }),capacity);
  mesh.name='Garden/falling';mesh.layers.set(liveLayer);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);
  const random=seededRandom(7719),pose=new T.Object3D(),leaves=[];
  const tint=new T.Color();
  for(let i=0;i<capacity;i++)mesh.setColorAt(i,tint.setRGB(.91+random()*.17,.48+random()*.47,.06+random()*.18));
  function release(p,time){
    for(let i=0;i<5;i++){
      if(leaves.length>=capacity)leaves.shift();
      const angle=random()*Math.PI*2,spread=random()*1.57;
      leaves.push({start:time+.36*random(),x:p.x+Math.cos(angle)*spread,
        y:Math.max(2.6,p.y-.48+random()*1.15),z:p.z+Math.sin(angle)*spread,
        twist:angle,spin:3.1+random()*4.3,drift:random()*.83-.31,
        speed:1.26+random()*.94,size:1.04+random()*.69});
    }
  }
  function update(time){
    if(!leaves.length){mesh.visible=false;return}
    let count=0;
    for(let i=leaves.length-1;i>=0;i--){
      const l=leaves[i],t=time-l.start;
      if(t<0)continue;
      const height=l.y-l.speed*(t-.34*(1-Math.exp(-t/.34)));
      if(height<=.42){leaves.splice(i,1);continue}
      const a=l.twist+t*l.spin;
      pose.position.set(l.x+t*l.drift+.34*Math.sin(a*.68),height+.062*Math.cos(a),l.z+.39*Math.cos(a*.48));
      pose.rotation.set(a,.73*a,l.twist+.66*Math.sin(1.3*a));
      pose.scale.setScalar(l.size*Math.min(1,t*5,(height-.42)*2));
      pose.updateMatrix();
      mesh.setMatrixAt(count++,pose.matrix);
    }
    mesh.count=count;mesh.visible=count>0;
    mesh.instanceMatrix.needsUpdate=true;
  }
  return {release,update};
}

export function interactions(scene,shared,discover,hoist){
  const tree=scene.getObjectByName('Garden/crown');
  let last=-Infinity,now=0,release=-Infinity;
  const pick=pickScene(scene),leaves=leafFall(scene),show=stories(scene);
  const slitsActive=()=>shared.slitAge.value<3.64;
  const labels=feedback(scene,(kind,obj)=>{
    if(kind==='tree')return tree?.userData.fruitActive?.();
    if(kind==='hoist')return hoist.active;
    if(kind==='wall')return slitsActive();
    if(kind==='screen')return obj.userData.program.read(now)!=='live';
    return show.playing(kind);
  });
  function tap(caster,ripple,reduced){
    const hit=pick(caster);
    if(!hit)return;
    const {kind,obj,point:p}=hit;
    if(kind==='screen')obj.userData.program.tap(now);
    const fruit=kind==='tree'&&obj.name==='Garden/fruit';
    const slits=obj.name==='IQC/slits';
    const kitten=kind==='grass'&&obj.parent.getObjectByName('Garden/kitten');
    const active=kind!=='floor'&&(kind!=='tree'||fruit)&&(kind!=='wall'||slits)&&(kind!=='grass'||kitten);
    if(active&&discover){
      const point=fruit?obj.position.clone():kitten?kitten.position.clone():slits?obj.getWorldPosition(new T.Vector3()):p;
      const cue=discover(kind,reduced);
      if(cue?.entry)labels.play(cue,{object:obj,point},now);
    }
    if(reduced)return kind;
    if(kind==='hoist')hoist.start(now);
    show.play(hit,caster.ray,now);
    if(kind==='staff')obj.userData.push(now,caster.ray.direction);
    if(kind==='tree'){
      if(fruit)tree?.userData.release?.(now);
      const source=p.clone().addScaledVector(caster.ray.direction,-.65);
      source.y=Math.max(source.y,5);
      leaves.release(source,now);
    }
    if(slits){
      const source=obj.getWorldPosition(new T.Vector3());
      shared.slits.value.set(source.x,source.y,source.z,now);
    }
    if(kind==='floor')ripple?.set(p.x,p.z,shared.time.value);
    if(kind==='injector')release=now;
    last=now;
    shared.touch.value.set(p.x,p.y,p.z,0);
    return kind;
  }
  return {tap,isFalling:()=>show.playing('injector'),update(seconds,camera){
    now=seconds;
    if(shared.build.value<.99||seconds-release>=6)release=-Infinity;
    shared.gravityAge.value=Number.isFinite(release)?seconds-release:-1;
    show.update(seconds,shared.build.value,camera);
    leaves.update(seconds);
    const age=seconds-last;
    shared.touch.value.w=Math.min(10,age);
    tree?.userData.updateFruit?.(seconds,camera);
    shared.slitAge.value=seconds-shared.slits.value.w;
    labels.update(seconds,camera,shared.build.value,!!discover?.labelsVisible);
    return age<reactionSeconds||slitsActive();
  }};
}
