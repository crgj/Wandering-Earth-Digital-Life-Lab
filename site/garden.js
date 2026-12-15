import {treeScale,reactionSeconds} from './dimensions.js';
import * as T from 'three';
import {revealGLSL} from './surface.js';

const tau=Math.PI*2;
const vector=(x,y,z)=>new T.Vector3(x,y,z);
const polar=(a,h,r)=>vector(Math.cos(a)*r,h,Math.sin(a)*r);

// Evaluate the bark branch of the vertex shader at a single joint. This
// keeps attached objects, hit tests and the initial free-fall pose in sync.
export function swayWood(base,uniforms,camera,out){
  const {x,y,z}=base,t=uniforms.time.value,b=uniforms.breeze.value,touch=uniforms.touch.value;
  const flex=.86*T.MathUtils.smoothstep(y,.81,6.8);
  const wind=Math.sin(1.2*t+x*2.3+z*.95)+.52*Math.sin(t*2.3+y*2+z*2.7);
  out.copy(base).project(camera);
  const brush=Math.exp(-16*((out.x-b.x)**2+(out.y-b.y)**2));
  out.set(x+flex*(.043*wind+.34*b.z*brush),y-flex*Math.hypot(b.z,b.w)*brush*.095,
    z+flex*(.022*wind+.24*b.w*brush));
  if(touch.w<reactionSeconds){
    const dx=out.x-touch.x,dz=out.z-touch.z;
    const wave=Math.hypot(dx,out.y-touch.y,dz)-2.9*touch.w;
    const kick=flex*Math.sin(touch.w*12)*Math.exp(-wave*wave*.59-1.75*touch.w);
    const r=Math.max(.00001,Math.hypot(dx+.0001,dz+.0001));
    out.x+=(dx+.0001)*.82*kick/r;
    out.z+=(dz+.0001)*.82*kick/r;
    out.y-=Math.abs(kick)*.36;
  }
  return wind;
}

// Indexed ribbons for individual grasses and leaves, tapered branches for wood.
function nursery(shared,treeBase){
  const coords=[],pigment=[],indices=[];
  function vertex(p,shade,flex,warmth){
    coords.push(p.x,p.y,p.z);
    pigment.push(T.DataUtils.toHalfFloat(shade),T.DataUtils.toHalfFloat(flex),T.DataUtils.toHalfFloat(warmth));
  }
  // Sweep a tapered, fluted tube over a bent centre line. Parallel transport
  // keeps ridges continuous even when a limb changes direction at a fork.
  function limb(path,radii){
    const r=radii[0],n=r>.095?16:r>.042?10:r>.012?6:r>.007?4:3;
    let normal=vector(.07,.04,1);
    for(let k=0;k<path.length;k++){
      const prev=path[Math.max(0,k-1)],next=path[Math.min(path.length-1,k+1)];
      const axis=next.clone().sub(prev).normalize();
      normal.addScaledVector(axis,-normal.dot(axis)).normalize();
      const side=axis.clone().cross(normal),base=coords.length/3;
      for(let i=0;i<n;i++){
        const a=tau*i/n;
        const v=normal.clone().multiplyScalar(Math.cos(a)).addScaledVector(side,Math.sin(a));
        const ridge=.09*Math.sin(a*5+k*.46)+.048*Math.cos(a*3-k*.63);
        const light=.43+.67*Math.max(0,-v.x*.8+v.z*.47+v.y*.46+.24)+ridge;
        vertex(path[k].clone().addScaledVector(v,radii[k]*(1+ridge)),light,0,-1);
        if(k){
          const j=base+i,m=base+(i+1)%n;
          indices.push(j-n,m-n,j,m-n,m,j);
        }
      }
    }
  }
  function wood(start,end,r0,r1){limb([start,end],[r0,r1])}
  function blade(point,delta,bend,width,angle,light,tint,grass=false){
    const i=coords.length/3,side=polar(angle,0,width);
    const tip=point.clone().add(delta);
    if(grass){
      vertex(point.clone().add(side),light*.19,.04,tint);
      vertex(point.clone().sub(side),light*.19,.04,tint);
      vertex(tip,light,1,tint);
      indices.push(i,i+1,i+2);
      return;
    }
    const mid=point.clone().addScaledVector(delta,.51);
    mid.y+=bend;
    vertex(point.clone().addScaledVector(side,.063),light*.6,0,tint);
    vertex(point.clone().addScaledVector(side,-.063),light*.6,0,tint);
    vertex(mid.clone().add(side),light*.66,.4,tint);
    vertex(mid.clone().sub(side),light*.81,.4,tint);
    vertex(tip,light,1,tint);
    indices.push(i,i+1,i+2,i+2,i+1,i+3,i+2,i+3,i+4);
  }
  function finish(){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));
    geo.setAttribute('pigment',new T.Float16BufferAttribute(pigment,3));
    geo.setIndex(indices);
    return new T.Mesh(geo,new T.ShaderMaterial({
      uniforms:{...shared,treeBase:{value:treeBase},canopyScale:{value:treeScale}},side:T.DoubleSide,
      vertexShader:`
        uniform float time;
        uniform vec4 breeze,touch;
        attribute vec3 pigment;
        varying vec3 rgb;
        varying float bark;
        varying vec3 p;
        void main(){
          p=position;
          bark=step(pigment.z,-.5);
          float wind=sin(1.2*time+position.x*2.3+position.z*.95)+.52*sin(time*2.3+position.y*2.+position.z*2.7);
          float crown=smoothstep(.81,6.8,p.y);
          float flex=crown*.86+pigment.y*mix(1.,.24,smoothstep(.8,1.8,p.y));
          p.xz+=flex*wind*vec2(.043,.022);
          if(any(notEqual(breeze.zw,vec2(0.)))){
            vec4 clip=projectionMatrix*viewMatrix*vec4(position,1.);
            vec2 delta=clip.xy/max(.001,clip.w)-breeze.xy;
            float brush=exp(-16.*dot(delta,delta));
            p.xz+=breeze.zw*brush*flex*vec2(.34,.24);
            p.y-=flex*length(breeze.zw)*brush*.095;
          }
          if(touch.w<${reactionSeconds}){
            vec2 deltaTouch=p.xz-touch.xz;
            float wave=length(p-touch.xyz)-2.9*touch.w;
            float kick=sin(touch.w*12.)*exp(-wave*wave*.59-1.75*touch.w);
            p.xz+=flex*normalize(deltaTouch+vec2(.0001))*.82*kick;
            p.y-=flex*abs(kick)*.36;
          }
          float illumination=.5+.5*sin(p.x*3.2+p.z*2.8+.6*sin(p.y*4.));
          float shaft=smoothstep(-.8,.9,sin(p.x*1.52+p.z*.86+p.y*.63));
          float sideLight=.5+.5*cos(p.z*4.2+p.x*3.2);
          vec3 cool=vec3(.065,.19,.154);
          vec3 sunny=mix(vec3(.21,.45,.19),vec3(.57,.64,.26),pigment.z);
          rgb=mix(cool,sunny,.28+.42*shaft+.30*illumination)*pigment.x;
          if(pigment.z<0.){
            rgb=mix(vec3(.135,.112,.083),vec3(.43,.376,.303),.43+.42*sideLight)*pigment.x;
          }
          float fog=1.-exp(-max(0.,distance(cameraPosition,p)-11.)*.041);
          rgb=mix(rgb,vec3(.135,.176,.214),fog);
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`
        ${revealGLSL}
        uniform sampler2D grain;
        uniform vec3 treeBase;
        uniform float canopyScale;
        varying vec3 rgb;
        varying float bark;
        varying vec3 p;
        void main(){
          float dither=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
          if(constructed(p)<=dither)discard;
          vec3 surface=rgb;
          if(bark>.5){
            vec2 uv=vec2(.72*p.x+.84*p.z,p.y);
            vec4 clouds=texture2D(grain,uv*vec2(1.42,.53));
            uv.x+=.033*clouds.x;
            float furrow=texture2D(grain,uv*vec2(1.29,.68)).z;
            vec3 N=normalize(cross(dFdx(p),dFdy(p)));
            float rim=pow(1.-clamp(dot(N,normalize(cameraPosition-p)),0.,1.),2.);
            surface*=.38+.8*furrow+.63*clouds.x;
            surface+=.044*rim+vec3(.056,.079,.048)*smoothstep(.49,.74,clouds.y);
          }
          // Two warm uplights with a feathered penumbra.
          if(treeBase.y>0.){
            vec3 q=(p-treeBase)/canopyScale;
            float along=dot(q.xz,vec2(.728,.686));
            float radius=length(vec2(dot(q.xz,vec2(.686,-.728)),q.y-3.16));
            float backlight=exp(-pow(abs(radius-2.38)/.95,2.));
            float shafts=smoothstep(.24,.79,texture2D(grain,p.xy*.49+p.z*.31).g);
            float sun=(.25+.75*shafts)*(.52+backlight*1.9)*smoothstep(1.24,3.85,q.y);
            float facing=1.-smoothstep(-1.85,1.94,along);
            float transmission=sun*(.41+.88*facing);
            if(bark<.5){
              surface=mix(surface,surface*vec3(1.32,.92,.51),smoothstep(.5,2.3,q.y));
              surface+=transmission*vec3(.39,.31,.066)*(.25+1.99*surface.g);
            }else{
              surface+=vec3(.24,.19,.088)*transmission;
            }
            vec3 N=normalize(cross(dFdx(p),dFdy(p)));
            for(int k=0;k<2;k++){
              vec3 lamp=treeBase+vec3(.91,0.,-.74)*(k==0?-1.:1.);
              vec3 L=lamp-p;
              float r=max(length(L),.001);
              vec3 axis=normalize(treeBase+vec3(0.,1.85,0.)-lamp);
              float cone=smoothstep(.68,.986,dot(-L/r,axis));
              float incidence=max(0.,dot(L/r,N));
              float light=(.11+.89*cone)*(.22+.78*incidence)*6./(.53+.29*r*r);
              surface+=light*(surface+.042)*vec3(.84,.55,.29);
            }
          }
          gl_FragColor=vec4(surface+.009*dither,1.);
        }`
    }));
  }
  return {wood,limb,blade,finish,indexCount:()=>indices.length};
}

export function plantGarden(bed,shared,x,z,w,d,h,index,guard){
  let seed=451+index*127;
  function rand(){seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
  const treeBase=vector(x,h?.54:0,z);
  const grass=nursery(shared,treeBase),ends=[];
  for(let i=0;i<w*d*23;i++){
    const root=vector(x+(rand()-.5)*(w-.29),.414,z+(rand()-.5)*(d-.29));
    const height=.082+.162*rand()**1.8+.041*Math.sin(root.x*2.+root.z*2.);
    const tone=rand(),sun=.51+.77*rand();
    for(let j=0;j<17;j++){
      const a=tau*rand(),length=height*(.49+.79*rand());
      const base=root.clone().add(polar(a,0,.112*rand()));
      grass.blade(base,polar(a,length*.81,length*(.21+.93*rand())),length*.18,
        .005+.009*rand(),a+1.57,sun*(.58+.78*rand()),tone,true);
    }
    ends.push(grass.indexCount());
  }
  for(let i=0;i<w*d*.76;i++){
    const root=vector(x+(rand()-.5)*w*.85,.428,z+(rand()-.5)*d*.92);
    for(let k=0;k<7;k++){
      const a=tau*rand(),size=.126+.25*rand();
      let previous=root;
      for(let j=1;j<=10;j++){
        const q=j/10,base=root.clone().add(polar(a,size*(q*1.85-1.23*q*q),size*q));
        if(j%2===0){
          grass.wood(previous,base,.005,.003);
          previous=base;
        }
        for(const side of [-1,1]){
          const l=size*(.26-.17*q),angle=a+side*1.03;
          grass.blade(base,polar(angle,l*.36,l),.027,l*.18,angle+1.58,.55+q*.51,rand()*.52);
        }
      }
      ends.push(grass.indexCount());
    }
  }
  const meadow=grass.finish(),indices=meadow.geometry.index.count;
  // Tufts are generated uniformly over the bed. Stop only at a whole tuft
  // or fern frond, preserving the root attachment in the distance.
  meadow.onBeforeRender=(_renderer,_scene,camera)=>{
    const fade=T.MathUtils.smoothstep(camera.position.distanceTo(treeBase),12,32);
    const limit=indices*(1-.76*fade);
    let hi=ends.length,lo=0;
    while(lo<hi){
      const mid=(lo+hi)>>>1;
      if(ends[mid]<limit)lo=mid+1;
      else hi=mid;
    }
    meadow.geometry.setDrawRange(0,ends[lo]??indices);
  };
  meadow.name='Garden/grass';bed.add(meadow);
  if(!h)return;
  const tree=nursery(shared,treeBase);
  const root=vector(x,.41,z),lean=rand()*tau;
  // Sparse, asymmetric crown. Paired leaves emerge directly from the
  // current growth year's shoots. Exposed secondary twigs break the outline.
  function tuft(start,tip,dir){
    if(rand()<.17)return;
    const light=.53+.62*Math.min(1,tip.y/h)+.22*rand(),tint=.09+.71*rand();
    const turn=Math.atan2(dir.z,dir.x),count=7+Math.floor(rand()*9);
    for(let j=0;j<count;j++){
      const f=(j+rand()*.7)/count;
      const base=start.clone().lerp(tip,f);
      const angle=turn+(j%2?1:-1)*(.7+rand()*.74);
      const len=(.173+.238*rand())*(1.14-.4*f);
      // Consume the same seed sequence so thinning leaves preserves the branch layout.
      const rise=len*(rand()-.51)*1.46,width=len*(.187+rand()*.106);
      const twist=angle+1.57+(rand()-.5)*.98,shade=light*(.51+.91*rand());
      if(j%5!==2)tree.blade(base,polar(angle,rise,len),.026,width,twist,shade,tint);
    }
  }
  function shoot(start,dir,length,r,level){
    const mid=start.clone().addScaledVector(dir,length*.48).add(polar(rand()*tau,(level>2?.046:-.056)*length,.114*length));
    const tip=start.clone().addScaledVector(dir,length);
    const bend=mid.clone().lerp(tip,.57).add(polar(rand()*tau,.011,.042*length));
    if(!level){
      tree.limb([start,bend,tip],[r*1.09,r*.59,r*.15]);
      tuft(bend,tip,dir);return;
    }
    tree.limb([start,mid,bend,tip],[r*1.09,r*.78,r*.59,r*.45]);
    if(level===1){
      const spur=mid.clone().addScaledVector(dir,.68*length).add(polar(rand()*tau,.052,.137));
      tree.wood(mid,spur,r*.53,.0009);
    }
    const a=rand()*tau;
    for(let j=0;j<3;j++){
      const branch=dir.clone().add(polar(a+j*2.094,rand()*.8-.35,.54+rand()*.67)).normalize();
      shoot([mid,bend,tip][j],branch,length*(.53+.29*rand()),r*(j===0?.61:.51),level-1);
    }
  }
  const trunk=[root],radii=[h*.044];
  for(let i=1;i<=14;i++){
    const q=i/14;
    const next=root.clone().add(polar(lean,h*q*.67,h*.066*q))
      .add(polar(q*10,0,.16*Math.sin(q*6))).add(polar(rand()*tau,0,.024));
    trunk.push(next);
    radii.push(h*(.029-.021*q+.013*Math.exp(-15*q)));
  }
  tree.limb(trunk,radii);
  for(let i=0;i<8;i++){
    const a=i*.785+rand()*.51,l=h*(.064+.078*rand());
    tree.limb([trunk[1],root.clone().add(polar(a,.078,l*.33)),root.clone().add(polar(a+.2,.024,l*.68)),
      root.clone().add(polar(a+.09,-.042,l))],[.094,.107,.047,.009]);
  }
  // A short trunk divides into offset scaffold limbs, each bearing an
  // irregular tufted crown. Leave a window between the lower bifurcations.
  for(let i=0;i<12;i++){
    const q=i/11,angle=lean+i*2.4+rand()*.4;
    const a=4+Math.floor(q*9);
    const start=trunk[a],radius=h*(.32-.13*q)*(.83+rand()*.24);
    const fork=root.clone().add(polar(angle,h*(.461+.238*q+rand()*.071),radius));
    const mid=start.clone().lerp(fork,.46).add(polar(angle+1.35,.21,.201));
    const bend=mid.clone().lerp(fork,.64).add(polar(angle-.77,.078,.125));
    const width=radii[a]*.67;
    tree.limb([start,mid,bend,fork],[width,width*.77,width*.53,width*.34]);
    for(let j=0;j<3;j++){
      const origin=j===0?mid:j===1?bend:fork;
      const dir=polar(angle+(j-1)*1.43,.47+rand()*.85,.62+rand()*.42).normalize();
      shoot(origin,dir,h*(.091+.052*rand())*(1-.18*q),width*(.46-.075*j),3);
    }
  }
  // Arch a few lower boughs back down through the illuminated edge.
  for(const [angle,k] of [[2.44,4],[-.62,6],[1.2,5],[-2.02,7]]){
    const shoulder=root.clone().add(polar(angle,h*.473,h*.246));
    const tip=root.clone().add(polar(angle+.22,h*.388,h*.366));
    tree.limb([trunk[k],trunk[k].clone().lerp(shoulder,.48).add(vector(0,.29,0)),shoulder,tip],
      [.063,.046,.027,.009]);
    for(let j=0;j<5;j++){
      const dir=polar(angle+rand()*2.4-1.2,.48-j*.17,1.).normalize();
      shoot(shoulder.clone().lerp(tip,j*.24),dir,.37+rand()*.18,.019,2);
    }
  }
  const crown=tree.finish();
  crown.name='Garden/crown';bed.parent.add(crown);
  guard.register(crown,.56);
}

// A vertical horticultural light behind the living canopy. Branches and
// individual leaves occlude its luminous core in the depth buffer.
export function growLight(scene,shared,x,z,guard){
  const light=new T.Mesh(new T.PlaneGeometry(7.36,7.36),new T.ShaderMaterial({
    uniforms:shared,transparent:true,depthWrite:false,side:T.DoubleSide,
    forceSinglePass:true,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 st;
      void main(){st=(uv-.5)*7.36;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      uniform float build;
      varying vec2 st;
      void main(){
        float r=length(st),d=abs(r-2.46);
        float aa=fwidth(r)*.72;
        float core=1.-smoothstep(.029-aa,.029+aa,d);
        float halo=.49*exp(-14.*d)+.235*exp(-2.6*d)+.067*exp(-.15*r*r);
        vec3 rgb=vec3(1.,.75,.31)*halo+vec3(1.16,1.05,.73)*core;
        gl_FragColor=vec4(rgb,smoothstep(.38,.9,build)*(1.-smoothstep(3.32,3.67,r)));
      }`
  }));
  light.scale.setScalar(treeScale);
  light.position.set(x-1.38,6.95,z-1.31);
  light.rotation.y=.804;
  scene.add(light);guard.register(light);
}
