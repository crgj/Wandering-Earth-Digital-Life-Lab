import {swayWood} from './garden.js';
import * as T from 'three';
import {liveLayer} from './room-renderer.js';

const gravity=9.81;
export function fruitFlight(drop,time,floor=-1.24){
  const fall=Math.sqrt(2*drop/gravity);
  const t=time-fall;
  if(t<0)return {height:drop-gravity*time*time/2,side:0,bend:0,scale:1};
  if(t>=1.33)return {height:drop,side:0,bend:0,scale:T.MathUtils.smoothstep(t,1.33,1.85)};
  const height=2.73*t-gravity*t*t/2;
  return {height:Math.max(floor,height),side:1.51*t,
    bend:Math.sin(6.6*t)*Math.exp(-2.15*t)*1.7,
    scale:1-T.MathUtils.smoothstep(t,1.07,1.31)};
}

// Place the stalk directly over the posed head. The nearest woody vertex
// above it is the anchor, so the twig is actually attached to this tree.
export function orchard(scene,crown,reader){
  const head=reader.head,at=head.clone();
  at.y+=2.49;
  const scale=.45,stemHeight=.305*scale,radius=.176*scale;
  const twigTip=at.clone();twigTip.y+=stemHeight;
  const {position,pigment}=crown.geometry.attributes;
  const p=new T.Vector3(),anchor=new T.Vector3();
  let best=Infinity;
  for(let i=0;i<position.count;i++){
    if(pigment.getZ(i)>=0)continue;
    p.fromBufferAttribute(position,i);
    if(p.y<twigTip.y+.12)continue;
    const d=p.distanceToSquared(twigTip);
    if(d<best){anchor.copy(p);best=d}
  }
  const bend=anchor.clone().lerp(twigTip,.56);bend.y+=.18;
  const tip=twigTip.clone().sub(anchor);
  const path=new T.CatmullRomCurve3([new T.Vector3(),bend.sub(anchor),tip]);
  const twig=new T.Mesh(new T.TubeGeometry(path,7,.016,5),
    new T.MeshBasicMaterial({color:0x766042}));
  twig.name='Garden/twig';twig.position.copy(anchor);
  twig.layers.set(liveLayer);scene.add(twig);
  const fruit=new T.Group();
  fruit.name='Garden/fruit';
  fruit.position.copy(at);fruit.scale.setScalar(scale);scene.add(fruit);
  const apple=new T.SphereGeometry(.212,22,14);
  const v=apple.attributes.position;
  for(let i=0;i<v.count;i++){
    const y=v.getY(i),phi=Math.atan2(v.getZ(i),v.getX(i));
    const k=(1+.48*y)*(1+.046*Math.cos(phi*5));
    v.setXYZ(i,v.getX(i)*k,y*(1-.33*Math.pow(Math.abs(y)/.212,8)),v.getZ(i)*k);
  }
  apple.computeVertexNormals();
  fruit.add(new T.Mesh(apple,new T.ShaderMaterial({
    vertexShader:`varying vec3 n;
    void main(){n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 n;
    void main(){
      vec3 N=normalize(n);
      float l=max(0.,dot(N,normalize(vec3(-.6,.7,.52))));
      float edge=pow(1.-abs(N.z),2.);
      gl_FragColor=vec4(vec3(.31,.057,.033)+vec3(.32,.082,.042)*l+vec3(.076,.044,.012)*edge+pow(l,18.)*.093,1.);
    }`
  })));
  const stem=new T.Mesh(new T.CylinderGeometry(.015,.022,.18,6),new T.MeshBasicMaterial({color:0x6e522e}));
  stem.position.y=.215;fruit.add(stem);
  const leaf=new T.Mesh(new T.SphereGeometry(1,10,6),new T.MeshBasicMaterial({color:0x727c3c}));
  leaf.scale.set(.156,.056,.069);leaf.rotation.z=.46;leaf.position.set(.11,.277,0);fruit.add(leaf);
  fruit.traverse(o=>o.layers.set(liveLayer));
  const fallen=head.clone();fallen.y+=radius;
  const release=new T.Vector3(),side=new T.Vector3(.81,0,-.587);
  let start=-Infinity,drop=0,fall=0,angle=0;
  crown.userData.fruitActive=()=>Number.isFinite(start);
  crown.userData.release=now=>{
    if(start!==-Infinity)return;
    release.copy(fruit.position);angle=fruit.rotation.z;
    drop=release.y-fallen.y;fall=Math.sqrt(2*drop/gravity);
    start=now;
  };
  crown.userData.updateFruit=(now,camera)=>{
    fruit.visible=twig.visible=reader.group.visible=crown.visible;
    const wind=swayWood(anchor,crown.material.uniforms,camera,twig.position);
    const t=now-start;
    twig.rotation.z=.067*wind+.35*(twig.position.x-anchor.x);
    const f=fruitFlight(drop,t,radius-fallen.y);
    fruit.scale.setScalar(scale*f.scale);
    if(t>=fall+1.33){
      // The stem and the tip share the same world-space attachment point.
      fruit.position.copy(tip).applyQuaternion(twig.quaternion).add(twig.position);
      fruit.rotation.z=twig.rotation.z+.075*wind;
      fruit.position.x+=Math.sin(fruit.rotation.z)*stemHeight;
      fruit.position.y-=Math.cos(fruit.rotation.z)*stemHeight;
      if(start!==-Infinity){
        reader.bend(0);
        if(t>=fall+1.85)start=-Infinity;
      }
      return;
    }
    fruit.position.lerpVectors(release,fallen,Math.min(1,t/fall)).addScaledVector(side,f.side);
    fruit.position.y=fallen.y+f.height;
    fruit.rotation.z=angle-4*f.side;
    reader.bend(f.bend);
  };
}
