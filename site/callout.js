import {span,basinY,jetY} from './dimensions.js';
import * as T from 'three';
import {CSS3DObject,CSS3DRenderer} from './vendor/CSS3DRenderer.js';

// Place a physical pin on the right of the exhibit. The label floats
// alongside the bay and slides within the camera frustum at extreme zoom.
export function calloutFrame(camera,center,yaw,w,h,width,height){
  const mobile=w<=h,clamp=T.MathUtils.clamp;
  const azimuth=Math.atan2(camera.position.x,camera.position.z);
  const angle=azimuth+.32*Math.sin(yaw-azimuth);
  const right=new T.Vector3(Math.cos(angle),0,-Math.sin(angle));
  const pin=center.clone().addScaledVector(right,mobile?-1.53:2.62);
  pin.y+=mobile?-6.68:2.36;
  const position=center.clone().addScaledVector(right,mobile?0:13.41);
  position.y+=mobile?-9.14:4.13;
  const depth=-position.clone().applyMatrix4(camera.matrixWorldInverse).z;
  const projected=position.project(camera);
  const focal=camera.projectionMatrix.elements[5]*h*.5;
  const scale=depth/focal*(mobile?1:clamp((19.8/depth)**.36,.92,1.055));
  if(mobile){
    projected.x=0;
    projected.y=clamp(projected.y,-.615+height/h,-.57+height/h);
  }else{
    const approach=T.MathUtils.smoothstep(19.8-depth,.5,8.);
    projected.x=clamp(projected.x,.49,.525+.187*approach);
    projected.y=clamp(projected.y,.202,.378);
  }
  position.unproject(camera);
  const orientation=camera.quaternion.clone().multiply(new T.Quaternion().setFromEuler(
    new T.Euler(mobile?.045:-.045,mobile?.02:.132+azimuth-angle,0)));
  const local=(x,y)=>new T.Vector3(x,y,0).multiplyScalar(scale).applyQuaternion(orientation).add(position);
  const end=mobile?local(-width*.325,height*.5+7):local(-width*.5-13,height*.16);
  const elbow=end.clone().lerp(pin,.38);
  if(mobile){
    const vertical=new T.Vector3(0,1,0).applyQuaternion(orientation);
    elbow.copy(end).addScaledVector(vertical,.44*pin.distanceTo(end));
  }else{
    elbow.copy(end).addScaledVector(new T.Vector3(-1,0,0).applyQuaternion(orientation),.51*end.distanceTo(pin));
  }
  return {pin,position,orientation,scale,end,elbow};
}

// Test the pointer against the actual square emitter volume as the camera
// moves. Leave a short hand-off interval to reach the CSS3D action buttons.
export function displayHover(root,canvas,bio){
  const caster=new T.Raycaster(),mouse=new T.Vector2();
  const edge=span*1.93;
  const box=new T.Box3(new T.Vector3(-edge,basinY,-edge),new T.Vector3(edge,jetY,edge));
  let over=false,onLabel=false,touch=false,until=-Infinity;
  function point(e){
    over=true;onLabel=false;touch=e.pointerType==='touch';
    mouse.set(e.clientX*2/canvas.clientWidth-1,1-e.clientY*2/canvas.clientHeight);
  }
  for(const type of ['pointermove','pointerdown']){
    canvas.addEventListener(type,point);
    root.addEventListener(type,e=>{
      if(e.target===canvas)return;
      over=false;
      onLabel=bio.contains(e.target)&&!bio.inert;
    });
  }
  function clear(){over=onLabel=false}
  canvas.addEventListener('pointerup',e=>{if(e.pointerType==='touch')clear()});
  canvas.addEventListener('pointercancel',clear);
  root.addEventListener('pointerleave',clear);
  globalThis.addEventListener?.('blur',clear);
  return (camera,seconds)=>{
    if(over){
      caster.setFromCamera(mouse,camera);
      if(caster.ray.intersectsBox(box))until=seconds+(touch?1.4:.25);
    }else if(onLabel)until=seconds+.16;
    return seconds<until;
  };
}

export function callout(scene,camera,center,element){
  const hover=displayHover(document.getElementById('lab'),document.getElementById('viewport'),element);
  let alpha=0;
  const space=new T.Scene(),label=new CSS3DObject(element);
  element.inert=true;
  element.style.pointerEvents='none';
  space.add(label);
  const renderer=new CSS3DRenderer();
  renderer.domElement.className='annotation-space';
  // The first CSS3D render is deferred until hover. Keep the HTML caption
  // inside the transparent layer even during the initial inactive frames.
  renderer.domElement.appendChild(element);
  // overflow:hidden still lets focus scroll a perspective-transformed child.
  // A clipped viewport keeps the HTML buttons registered with the WebGL pin.
  renderer.domElement.style.overflow='clip';
  document.querySelector('#lab').appendChild(renderer.domElement);
  const geometry=new T.BufferGeometry().setFromPoints(Array.from({length:3},()=>new T.Vector3()));
  const path=new T.Line(geometry,new T.LineBasicMaterial({color:0xcbdce7,transparent:true,depthTest:false,depthWrite:false}));
  path.frustumCulled=false;
  const pin=new T.Group();
  for(const [inner,outer] of [[.82,1],[0,.32]]){
    const circle=new T.Mesh(new T.RingGeometry(inner,outer,48),new T.MeshBasicMaterial({
      color:0xf6fcff,transparent:true,depthTest:false,depthWrite:false
    }));
    pin.add(circle);
  }
  for(const obj of [pin,path]){
    obj.traverse(o=>{o.layers.set(1);o.renderOrder=12});
    scene.add(obj);
  }
  let w=0,h=0,width=0,height=0,dirty=true,lastYaw,lastOpacity;
  const view=new T.Matrix4(),projection=new T.Matrix4();
  new ResizeObserver(()=>{dirty=true;width=element.offsetWidth;height=element.offsetHeight}).observe(element);
  return (yaw,build,suppressed,dt,reduced)=>{
    if(w!==innerWidth||h!==innerHeight){
      dirty=true;w=innerWidth;h=innerHeight;renderer.setSize(w,h);
      width=element.offsetWidth;height=element.offsetHeight;
    }
    if(!width&&!element.hidden){width=element.offsetWidth;height=element.offsetHeight}
    const aim=!suppressed&&!element.hidden&&hover(camera,performance.now()/1000)?1:0;
    alpha=suppressed?0:T.MathUtils.damp(alpha,aim,16,dt);
    if(reduced||Math.abs(alpha-aim)<.004)alpha=aim;
    const opacity=element.hidden?0:alpha*T.MathUtils.smoothstep(build,.68,.99);
    if(!dirty&&lastOpacity===opacity&&lastYaw===yaw&&view.equals(camera.matrixWorld)&&projection.equals(camera.projectionMatrix))return;
    dirty=false;lastOpacity=opacity;lastYaw=yaw;
    view.copy(camera.matrixWorld);projection.copy(camera.projectionMatrix);
    if(element.inert!==(opacity<.03))element.inert=opacity<.03;
    path.visible=pin.visible=opacity>.008;
    renderer.domElement.style.opacity=opacity;
    if(!opacity)return;
    const f=calloutFrame(camera,center,yaw,w,h,width,height);
    label.position.copy(f.position);
    label.quaternion.copy(f.orientation);
    label.scale.setScalar(f.scale);
    const coords=geometry.attributes.position;
    const start=f.pin.clone().lerp(f.elbow,Math.min(.9,5.7*f.scale/f.pin.distanceTo(f.elbow)));
    [start,f.elbow,f.end].forEach((point,i)=>coords.setXYZ(i,point.x,point.y,point.z));
    coords.needsUpdate=true;
    path.material.opacity=opacity*.77;
    pin.position.copy(f.pin);
    pin.quaternion.copy(camera.quaternion);
    pin.scale.setScalar(5.5*f.scale);
    pin.children.forEach(c=>c.material.opacity=opacity);
    renderer.render(space,camera);
  };
}
