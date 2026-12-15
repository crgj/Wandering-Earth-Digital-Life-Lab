import {liveLayer} from './room-renderer.js';
import {centerY,span,basinY,jetY,shellRadius,shellY} from './dimensions.js';
import {grainCount} from './emblems.js';
import {emblemGLSL} from './sculpture.js';
import * as T from 'three';

export function atmosphere(scene,shared,lights){
  const shader=(vertexShader,fragmentShader)=>new T.ShaderMaterial({
    uniforms:shared, vertexShader,fragmentShader, depthWrite:false, transparent:true,
    blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true
  });
  const plane=new T.PlaneGeometry();
  const geometry=new T.InstancedBufferGeometry();
  geometry.index=plane.index;geometry.attributes=plane.attributes;
  geometry.setAttribute('origin',new T.InstancedBufferAttribute(new Float32Array(lights.flatMap(l=>l.slice(0,3))),3));
  geometry.setAttribute('info',new T.InstancedBufferAttribute(new Float32Array(lights.flatMap(l=>l.slice(3))),4));
  const glow=new T.Mesh(geometry,shader(`
    attribute vec3 origin;
    attribute vec4 info;
    varying vec2 v;
    varying vec4 color;
    uniform float build;
    void main(){
      vec4 point=viewMatrix*vec4(origin,1.);
      point.xy+=position.xy*info.xy;
      // Put the injector halo just ahead of its emitting plane to
      // prevent the housing cutting a straight edge through the glow.
      float depth=-point.z;
      if(info.z<.5&&origin.y>10.)point.xyz*=.79;
      gl_Position=projectionMatrix*point;
      v=uv*2.-1.;
      if(depth<distance(cameraPosition,vec3(0.,${centerY},0.))*.82)gl_Position=vec4(3.,3.,3.,1.);
      color=vec4(mix(vec3(.33,.78,1.),vec3(1.,.66,.37),info.z),info.w*build);
    }`,`
    varying vec2 v;
    varying vec4 color;
    void main(){
      float d=dot(v,v);
      gl_FragColor=vec4(color.rgb,color.a*(.72*exp(-6.*d)+.28*exp(-33.*d)));
    }`));
  glow.frustumCulled=false;glow.renderOrder=1;scene.add(glow);

  // Integrate the upper-left skylight through a finite, mist-filled slab.
  const shafts=new T.Mesh(new T.PlaneGeometry(66,34),shader(`
    varying vec3 world;
    void main(){
      world=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,`
    varying vec3 world;
    uniform sampler2D grain;
    uniform float time,build;
    void main(){
      vec3 ray=normalize(world-cameraPosition);
      float scatter=0.;
      float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      for(int i=0;i<8;i++){
        vec3 q=world+ray*((float(i)+noise)*1.04);
        vec2 sky=vec2(q.x+.58*q.y+2.51,q.z-.17*q.y+5.8);
        float d=dot(sky*vec2(.19,.235),sky*vec2(.19,.235));
        vec2 gap=abs(fract(sky*vec2(.72,.56))-.5);
        float windowMask=smoothstep(.046,.18,gap.x)*smoothstep(.04,.13,gap.y);
        scatter+=exp(-d)*(.12+.96*windowMask);
      }
      float haze=texture2D(grain,world.xy*.16+time*vec2(.015,.002)).r;
      gl_FragColor=vec4(.57,.77,1.,scatter*.0715*build*(.84+.36*haze)*smoothstep(-.25,4.,world.y)*(1.-smoothstep(19.,25.,world.y)));
    }`));
  shafts.position.set(0,11,-1.84);shafts.renderOrder=0;scene.add(shafts);

  const mist=new T.Mesh(new T.BoxGeometry(2.94,4.98,2.94),shader(`
    varying vec2 st;
    varying vec3 n,e;
    void main(){
      st=uv;n=normal;
      vec4 pt=modelMatrix*vec4(position,1.);
      e=normalize(cameraPosition-pt.xyz);
      gl_Position=projectionMatrix*viewMatrix*pt;
    }`,`
    uniform float build,time;
    uniform sampler2D grain;
    varying vec2 st;
    varying vec3 n,e;
    void main(){
      float y=abs(st.y-.5)*2.;
      float edge=1.-abs(dot(normalize(n),normalize(e)));
      float v=texture2D(grain,vec2(st.x*4.+.013*time,.25*st.y-.051*time)).b;
      float cloud=texture2D(grain,st*vec2(3.,1.2)+vec2(.035*time,-.04*time)).r;
      float glow=pow(y,9.)*cloud*.46+.002+.005*pow(edge,3.);
      glow+=pow(v,4.)*.13*(.24+y*y);
      gl_FragColor=vec4(.44,.61,.89,glow*.64*build);
    }`));
  mist.scale.set(span,(jetY-basinY)/4.98,span);
  mist.position.y=centerY;mist.renderOrder=2;scene.add(mist);

  // Keep ambient motes, nozzle streams, emblem droplets and rebounds in disjoint ranges.
  const ambient=2120,release=18000,rebound=19600,points=24840;
  const field=new T.BufferGeometry();
  let rng=778;
  const random=()=>((rng=Math.imul(rng,1664525)+1013904223|0)>>>0)/4294967296;
  field.setAttribute('position',new T.BufferAttribute(Float32Array.from({length:points*3},random),3));
  const dust=new T.Points(field,shader(`
    ${emblemGLSL}
    uniform vec3 jetTransform;
    uniform float fieldMix;
    uniform vec2 collision;
    uniform float time,build;
    uniform vec4 breeze;
    varying vec4 light;
    void main(){
      vec3 seed=position;
      float flowClock=time-max(0.,gravityAge)*(1.-smoothstep(3.4,5.85,gravityAge));
      float pulse=.6+.4*sin(4.*flowClock+seed.y*312.);
      float br=pow(seed.z,6.);
      vec3 pt;
      float size;
      if(gl_VertexID<${ambient}){
        pt=vec3(seed.x*36.-18.,fract(seed.y+flowClock*.009)*24.,seed.z*34.-14.);
        pt.x+=sin(flowClock*.13+seed.z*38.)*.32;
        size=.027+.039*br;
        light=vec4(.77,.85,1.,(.25+.35*pulse)*(.4+.6*seed.x));
      }else{
        // Uniformly spaced injectors. Each drop falls along a parabola,
        // then follows a short ballistic rebound above the catch basin.
        float column=mod(float(gl_VertexID),841.);
        vec2 nozzle=vec2(mod(column,29.),floor(column/29.))*.104-1.456;
        float life=fract(seed.y+flowClock*(.361+.114*seed.z));
        float drift=seed.x*6.283185;
        vec2 dir=vec2(cos(drift),sin(drift));
        float radius=max(abs(nozzle.x),abs(nozzle.y));
        float y=5.20-4.97*(.38*life+.62*life*life);
        vec2 xz=nozzle+dir*(.008+.072*life*seed.z);
        float contact=abs(y-2.71)/2.49;
        float strength=(.175+br*.43)*(.31+.69*pulse);
        strength*=.14+.86*max(smoothstep(1.12,1.49,radius),pow(contact,3.));
        if(gl_VertexID>=${rebound}){
          float bounce=fract(seed.y+flowClock*(1.2+.52*seed.z));
          float speed=.34+.47*seed.z;
          y=.224+speed*speed*2.05*bounce*(1.-bounce);
          xz=nozzle+dir*bounce*speed*.56;
          strength=(.24+.53*pulse)*(1.-bounce);
        }
        pt=vec3(xz.x*jetTransform.x,jetTransform.y+(y-.224)*jetTransform.z,xz.y*jetTransform.x);
        strength*=mix(1.,.71,fieldMix);
        size=.023+.041*br;
        light=vec4(mix(vec3(.47,.68,.94),vec3(1.,.99,.91),seed.z),strength);
        if(fieldMix>0. && gl_VertexID>=${release} && gl_VertexID<${rebound}){
          // Release droplets from the actual points of the current relief.
          float age=fract(seed.y+flowClock*.73);
          int id=(gl_VertexID*107)%${grainCount};
          vec3 start=emblemPoint(id,flowClock-age/.73).xyz+vec3(0.,collision.x,0.);
          vec3 end=vec3(nozzle.x*jetTransform.x,jetTransform.y,nozzle.y*jetTransform.x);
          float drop=age*age;
          vec3 falling=mix(start,end,vec3(drop*drop,drop,drop*drop));
          falling.xz+=dir*age*(1.-age)*1.67;
          float f=smoothstep(.4,1.,fieldMix)*(1.-smoothstep(-.2,1.4,start.y-collision.x));
          pt=mix(pt,falling,f);
          size=mix(size,.026+.059*br,f);
          float glow=(.19+.64*br)*(.46+.54*pulse)*(1.-smoothstep(.55,1.,age));
          light=mix(light,vec4(1.,.946,.795,glow),f);
        }
      }
      float sink=gravityField(pt,seed);
      light.a=mix(light.a,max(light.a,.31),sink);
      vec4 mv=viewMatrix*vec4(pt,1.);
      if(any(notEqual(breeze.zw,vec2(0.)))){
        vec4 clip=projectionMatrix*mv;
        vec2 delta=clip.xy/max(.01,clip.w)-breeze.xy;
        float response=exp(-21.*dot(delta,delta));
        mv.xy+=breeze.zw*(1.-sink)*response*(.3+.78*seed.z);
        light.rgb+=vec3(.4,.45,.51)*response*length(breeze.zw);
      }
      gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(size*1260./max(-mv.z,1.),1.,9.);
      light.a*=mix(.31,1.35,build);
    }`,`
    varying vec4 light;
    void main(){
      vec2 uv=gl_PointCoord*2.-1.;
      float d=dot(uv,uv);
      if(d>1.)discard;
      gl_FragColor=vec4(light.rgb,light.a*exp(-3.85*d));
    }`));
  dust.material.uniforms={...shared,collision:{value:new T.Vector2(shellY,shellRadius)},jetTransform:{value:new T.Vector3(span,basinY,(jetY-basinY)/4.976)}};
  dust.frustumCulled=false;dust.renderOrder=4;dust.layers.set(liveLayer);scene.add(dust);
}
