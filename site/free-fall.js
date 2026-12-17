import {t as translate} from './locale.js';
import * as T from 'three';
import {jetY} from './dimensions.js';
import {liveLayer} from './room-renderer.js';

export const gravityGLSL=`
  uniform float gravityAge;
  // Age follows the same room clock as the two spheres. Work in world
  // coordinates, then recover the original field without modifying sources.
  float gravityField(inout vec3 world,vec3 seed){
    float t=gravityAge;
    if(t<0. || t>=5.98)return 0.;
    float delay=seed.y*.43;
    float back=smoothstep(3.45+delay,5.54+delay,t);
    float hit=sqrt(max(0.,world.y-.54)/4.905);
    float elapsed=max(0.,t-hit);
    float scatter=1.-exp(-elapsed*2.3);
    float angle=seed.x*6.283185;
    vec2 dir=vec2(cos(angle),sin(angle));
    vec2 floorXZ=world.xz+dir*scatter*(.82+4.51*seed.z);
    float edge=max(abs(floorXZ.x),abs(floorXZ.y));
    float base=mix(.56,.066,smoothstep(3.78,4.15,edge));
    float bounce=abs(sin(elapsed*9.1))*.69*exp(-elapsed*2.63)*seed.y;
    float altitude=max(base+.124*seed.z+bounce,world.y-4.905*t*t);
    vec3 falling=vec3(floorXZ.x,altitude,floorXZ.y);
    world=mix(falling,world,back);
    world.xz+=dir*(4.*back*(1.-back)*(.46+seed.z));
    return smoothstep(0.,.43,t)*(1.-back);
  }
`;

const g=9.81,deck=.57,largeRadius=.863,startX=1.43;
const drop=jetY-.16-2*largeRadius-deck;
const impact=Math.sqrt(2*drop/g);
const speed=2.28,stopTime=.96;
const smooth=T.MathUtils.smoothstep;

// Evaluate each contact analytically, including the drop over the square
// lip. A slow frame can skip a bounce without tunnelling through the floor.
function rebound(t,vy){
  for(let i=0;i<3;i++){
    const flight=2*vy/g;
    if(t<flight)return Math.max(0,vy*t-g*t*t/2);
    t-=flight;vy*=.31;
  }
  return 0;
}
export function ballMotion(time,edge){
  const u=time-impact;
  if(u<0)return {x:startX,height:deck+drop-.5*g*Math.max(0,time)**2,
    speed:0,surface:deck,pulse:-1};
  // The outward-canted receivers redirect part of the impact sideways.
  const over=u-(edge-startX)/speed;
  const floorTime=over-Math.sqrt(2*deck/g);
  const rolling=T.MathUtils.clamp(floorTime-.31,0,stopTime);
  const coasting=u-Math.max(0,floorTime-.31);
  const x=startX+speed*(coasting+rolling*(1-.5*rolling/stopTime));
  const height=over<0?deck+rebound(u,2.71):
    floorTime<0?deck-.5*g*over*over:rebound(floorTime,.31*Math.sqrt(2*g*deck));
  return {x,height:Math.max(0,height),surface:over<0?deck:0,
    speed:speed*(1-rolling/stopTime),pulse:over<0?u:floorTime};
}

function statusPlate(){
  if(typeof document==='undefined')return;
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=128;
  const g=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  const width=4.5;
  const plate=new T.Mesh(new T.PlaneGeometry(width,width/6),new T.MeshBasicMaterial({
    map,transparent:true,depthTest:false,depthWrite:false
  }));
  plate.layers.set(1);plate.renderOrder=10;
  // Track the fall in 3D, but keep the text below the mobile index and
  // large enough to read at the overview camera's greater distance.
  plate.userData.place=(height,falling,camera,rotation)=>{
    const point=plate.position.set(0,falling?height+largeRadius:5.4,0);
    const inverse=plate.quaternion.copy(rotation).invert();
    if(camera.view?.enabled){
      const {fullWidth:w,fullHeight:h}=camera.view;
      const depth=-point.applyMatrix4(camera.matrixWorldInverse).z;
      const pixels=Math.min(w*.68,T.MathUtils.clamp(h*.24,160,220));
      plate.scale.setScalar(2*pixels*depth/(width*w*camera.projectionMatrix.elements[0]));
      const top=h>=w ? T.MathUtils.clamp(214/h,.35,.43) : .36;
      point.applyMatrix4(camera.projectionMatrix);
      if(falling){
        // Leave a full radius plus half the caption on either side of the pair.
        const gap=1.3*largeRadius*camera.projectionMatrix.elements[5]/depth+(pixels/6+10)/h;
        point.y+=point.y+gap<=1-2*top ? gap : -gap;
      }
      point.y=T.MathUtils.clamp(point.y,-.32,1-2*top);
      point.unproject(camera).applyQuaternion(inverse);
    }
    plate.quaternion.multiply(camera.quaternion);
  };
  let previous;
  plate.userData.caption=(title,fade)=>{
    plate.material.opacity=fade;
    if(title===previous)return;
    previous=title;
    g.clearRect(0,0,768,128);
    const wash=g.createLinearGradient(0,0,768,0);
    for(const [x,c] of [[0,'#07182700'],[.16,'#071827ee'],[.84,'#071827ee'],[1,'#07182700']])wash.addColorStop(x,c);
    g.fillStyle=wash;g.fillRect(0,0,768,128);
    g.fillStyle='#effaff';g.textAlign='center';
    g.font='600 53px "Microsoft YaHei",sans-serif';g.fillText(title,384,83,665);
    map.needsUpdate=true;
  };
  return plate;
}

function ball(parent,side,radius,color){
  const tint=new T.Color().setHex(color,T.LinearSRGBColorSpace);
  const material=new T.ShaderMaterial({
    uniforms:{tint:{value:tint},alpha:{value:1}},
    transparent:true,depthWrite:false,
    vertexShader:`varying vec3 N,local;
      void main(){N=normalMatrix*normal;local=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform vec3 tint;uniform float alpha;varying vec3 N,local;
      void main(){
        vec3 n=normalize(N);
        float key=max(0.,dot(n,normalize(vec3(-.52,.84,.5))));
        float edge=pow(1.-abs(n.z),3.);
        float line=1.-smoothstep(.019,.037,abs(abs(local.y)-.21));
        float mark=1.-smoothstep(.072,.096,length(local.xy-vec2(.43,.39)));
        vec3 c=mix(tint,vec3(.98,.97,.86),max(line,mark));
        c=c*(.39+.67*key)+.71*pow(key,26.)+edge*vec3(.18,.28,.38);
        gl_FragColor=vec4(c,alpha);
      }`
  });
  const sphere=new T.Mesh(new T.SphereGeometry(radius,40,24),material);
  sphere.name=side<0?'Galileo/large':'Galileo/small';
  sphere.renderOrder=8;
  const shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{dark:{value:0}},
    vertexShader:'varying vec2 st;void main(){st=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 st;uniform float dark;void main(){gl_FragColor=vec4(.005,.014,.024,dark*exp(-21.*dot(st,st)));}'
  }));
  const shock=new T.Mesh(new T.RingGeometry(.942,1,56),new T.MeshBasicMaterial({
    color,transparent:true,depthWrite:false,side:T.DoubleSide
  }));
  const pad=new T.Mesh(new T.CylinderGeometry(1.15,1.21,.062,40),new T.MeshBasicMaterial({
    color:0x38515d,transparent:true,depthWrite:false
  }));
  const lip=new T.Mesh(new T.TorusGeometry(1.095,.036,8,48),new T.MeshBasicMaterial({color,transparent:true,depthWrite:false}));
  lip.rotation.x=shadow.rotation.x=shock.rotation.x=-Math.PI/2;
  lip.position.y=.037;pad.add(lip);
  pad.position.set(side*startX,deck-.031,0);
  parent.add(sphere,shadow,shock,pad);
  return (m,t,fade)=>{
    const x=side*m.x,air=m.height-m.surface;
    sphere.position.set(x,m.height+radius,0);
    sphere.rotation.z=-side*(m.x-startX)/radius;
    material.uniforms.alpha.value=fade;
    const desk=1-smooth(t-impact,.3,.84);
    pad.material.opacity=lip.material.opacity=fade*desk;
    pad.rotation.z=-side*.13*smooth(t-impact,-.09,.02)*desk;
    shadow.position.set(x,m.surface+.012,0);
    shadow.scale.setScalar(radius*(3.44+Math.min(air,2)));
    shadow.material.uniforms.dark.value=fade*.93/(1+air*3);
    shock.visible=m.pulse>=0&&m.pulse<.64;
    if(shock.visible){
      shock.position.set(side*(m.surface?startX:m.x-speed*m.pulse),m.surface+.031,0);
      shock.scale.setScalar(.37+2.16*m.pulse);
      shock.material.opacity=fade*(1-smooth(m.pulse,.04,.64));
    }
  };
}

export function fallExperiment(scene){
  const group=new T.Group();group.name='Galileo/display';
  const large=ball(group,-1,largeRadius,0xff9739),small=ball(group,1,.425,0x59deff);
  group.traverse(o=>o.layers.set(liveLayer));
  const plate=statusPlate();
  if(plate)group.add(plate);
  scene.add(group);group.visible=false;
  let start=-Infinity,edge;
  return {
    get active(){return group.visible},
    start(t){
      start=t;edge=0;
    },
    update(now,camera,build){
      const t=now-start;
      if(t>=6.72||build<.99){group.visible=false;start=-Infinity;return}
      if(!edge){
        const yaw=Math.atan2(camera.position.x,camera.position.z);
        group.rotation.y=yaw;
        edge=3.86/Math.max(Math.abs(Math.cos(yaw)),Math.abs(Math.sin(yaw)));
      }
      const m=ballMotion(t,edge);
      group.visible=true;
      const fade=1-smooth(t,6.03,6.72);
      large(m,t,fade);small(m,t,fade);
      if(plate){
        plate.userData.place(m.height,t<impact,camera,group.quaternion);
        plate.userData.caption(t<impact?translate('同时释放','Released together'):t<impact+1.49?translate('同时触台','Landed together'):translate('忽略空气阻力，加速度相同','Equal acceleration without drag'),
          fade*(1-smooth(t,5.26,5.78)));
      }
    }
  };
}
