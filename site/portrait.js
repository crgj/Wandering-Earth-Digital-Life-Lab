import {portraitSize,shellY,shellRadius} from './dimensions.js';
import {idleField} from './idle-field.js';
import * as T from 'three';
import {entries,loadTarget} from './lib/sog.js';
import {vertexShader,fragmentShader} from './lib/splat-shader.js';
import {splatLighting} from './lib/splat-material.js';
import {portraitInput} from './lib/portrait-input.js';
import {createInstability} from './instability.js';
import {desktopBudget} from './fps.js';
import {depthOrder} from './lib/splat-order.js';

// Cache only the compressed files after a successful decode. The GPU and
// sorting buffers remain owned by the active and incoming models.
const cache=new Map();
async function download(src,signal,progress){
  const response=await fetch(src,{signal});
  if(!response.ok)throw Error('SOG HTTP '+response.status);
  const length=Number(response.headers.get('Content-Length'));
  if(!response.body||!length||response.headers.has('Content-Encoding'))return response.arrayBuffer();
  const bytes=new Uint8Array(length),reader=response.body.getReader();
  let received=0;
  while(true){
    const {value,done}=await reader.read();
    if(done)break;
    bytes.set(value,received);
    received+=value.length;
    progress(received,length);
  }
  if(received!==length)throw Error('Incomplete SOG');
  return bytes.buffer;
}

export async function fetchPortrait(item,signal,renderer,progress=()=>{},{budget=desktopBudget,cacheEntries=5}={}){
  const patch=budget===desktopBudget?item.extra:item.mobile;
  const paths=patch?[item.src,patch]:[item.src];
  const key=paths.join('|');
  let bytes=cache.get(key);
  if(!bytes){
    const totals=[],received=[];
    bytes=await Promise.all(paths.map((path,i)=>download(path,signal,(n,size)=>{
      totals[i]=size;received[i]=n;
      if(paths.length===1)progress(n/size);
      else if(totals[0]&&totals[1])progress((received[0]+received[1])/(totals[0]+totals[1]));
    })));
  }
  signal.throwIfAborted();
  progress(1);
  const target=await loadTarget(item,signal,renderer.getContext(),entries(bytes[0]),budget,bytes[1]&&entries(bytes[1]));
  cache.delete(key);
  cache.set(key,bytes);
  if(cache.size>cacheEntries)cache.delete(cache.keys().next().value);
  target.order=depthOrder(target);
  target.dispose=()=>{
    target.texture.dispose();target.shTexture.dispose();target.order.texture.dispose();
  };
  try{
    renderer.initTexture(target.texture);
    renderer.initTexture(target.shTexture);
  }catch(error){
    target.dispose();
    throw error;
  }
  return target;
}

// Map the anatomical source frame onto the *neutral* camera ray. The live
// camera only supplies depth ordering and SH direction, never model rotation.
export function portraitFrame(view,homeEye,origin){
  const back=new T.Vector3(...view.back).normalize();
  const right=new T.Vector3(...view.up).cross(back).normalize();
  const up=back.clone().cross(right);
  const source=new T.Matrix3().setFromMatrix4(new T.Matrix4().makeBasis(right,up,back)).transpose();
  const world=new T.Matrix4().lookAt(homeEye,origin,new T.Vector3(0,1,0));
  return new T.Matrix3().setFromMatrix4(world).multiply(source);
}

export function createPortrait(scene,renderer,origin,onShow,shared={},requestPortrait,interact,homeEye){
  const canvas=renderer.domElement;
  const field=idleField();
  const instability=createInstability();
  const v=value=>({value});
  const u={
    portraitBasis:v(new T.Matrix3()),portraitOrigin:v(origin),portraitEye:v(new T.Vector3()),
    portraitData:v(null),portraitSH:v(null),portraitOrder:v(null),
    portraitMix:v(0),blueprint:v(0),resolution:v(new T.Vector2()),
    scanHeight:v(8),grainLighting:v(splatLighting()),
    agitation:v(0),fieldMix:v(1),fieldClock:v(0),fieldYaw:v(0),fieldHeight:v(shellY),gravityAge:v(-1),...shared
  };
  const input=portraitInput(canvas);
  const geom=new T.InstancedBufferGeometry(), quad=new T.PlaneGeometry(2,2);
  geom.index=quad.index;geom.attributes=quad.attributes;
  const mesh=new T.Mesh(geom,new T.ShaderMaterial({
    uniforms:u,vertexShader,fragmentShader,glslVersion:T.GLSL3,
    transparent:true,premultipliedAlpha:true,depthWrite:false,toneMapped:false
  }));
  mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=3;
  mesh.layers.set(1);scene.add(mesh);
  const ray=new T.Raycaster(),shell=new T.Sphere(new T.Vector3(0,shellY,0),shellRadius);
  let active=null,queued=null,mix=0,revealOnBind=false;
  function queue(next,reveal){
    queued?.dispose();
    queued=next;
    revealOnBind=reveal;
  }
  function bind(){
    active?.dispose();active=queued;queued=null;
    framedForPortrait=null;
    if(revealOnBind)field.showPortrait();
    u.portraitData.value=active.texture;u.portraitSH.value=active.shTexture;
    u.portraitOrder.value=active.order.texture;
    geom.instanceCount=active.order.count;
    mesh.visible=true;
    onShow(active.item,active.count);
  }
  const inverse=new T.Matrix3(),axis=new T.Vector3();
  const basis=u.portraitBasis.value;
  let framedForPortrait=null;
  function update(dt,camera,yaw,build,reduced,paused,time){
    const tap=input.takeTap();
    if(tap&&!paused&&build===1){
      ray.setFromCamera(tap,camera);
      if(ray.ray.intersectsSphere(shell)){
        if(u.fieldMix.value>.5)(requestPortrait??field.showPortrait)();
      }else interact?.(ray,reduced);
    }
    if(queued){
      // While the sculpture fills the bay, swap the hidden portrait in one
      // frame. Start its transition only after the new textures are bound.
      const hidden=u.fieldMix.value>=.97;
      mix=reduced||hidden?0:Math.max(0,mix-dt/.63);
      if(mix===0) bind();
      if(hidden)mix=1;
    }
    if(!active)return 1;
    if(!queued)mix=reduced?1:Math.min(1,mix+dt/1.07);
    u.portraitMix.value=mix;
    u.blueprint.value=1-build;
    renderer.getDrawingBufferSize(u.resolution.value);
    const portraitViewport=canvas.clientWidth<=canvas.clientHeight;
    if(framedForPortrait!==portraitViewport){
      const eye=homeEye?homeEye():camera.position;
      basis.copy(portraitFrame(active.item.view,eye,origin)).multiplyScalar(portraitSize);
      framedForPortrait=portraitViewport;
    }
    axis.setFromMatrixColumn(camera.matrixWorld,2);
    u.portraitEye.value.copy(camera.position).sub(origin).applyMatrix3(inverse.copy(basis).invert());
    const ready=mix===1 && build===1 && !paused && !reduced;
    u.fieldMix.value=field.step(dt,reduced);
    mesh.visible=u.fieldMix.value<.97;
    if(mesh.visible)active.order.update(axis.applyMatrix3(inverse.copy(basis).transpose()).normalize());
    u.fieldClock.value=time;
    u.fieldYaw.value=yaw;
    u.agitation.value=instability.step(dt,ready&&u.fieldMix.value===0);
    u.scanHeight.value=reduced?20:7.5-14.4*((time%5.2)/5.2);
    return u.fieldMix.value;
  }
  return {
    queue,update,showPortrait:field.showPortrait,showLogo:field.showLogo,
    cancelPending(){queued?.dispose();queued=null},
    // Dispose listeners still belong to the previous GL context. Detach
    // them while it is lost, retaining typed arrays for Three.js to upload.
    releaseTextures(){active?.dispose()}
  };
}
