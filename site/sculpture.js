import {language} from './locale.js';
import {gravityGLSL} from './free-fall.js';
import {clockGlyphs} from './countdown.js';
import {countdownGLSL} from './lib/countdown-shader.js';
import {digitCount,filmSequence,outline} from './film.js';
import {liveLayer} from './room-renderer.js';
import * as T from 'three';
import {shellY} from './dimensions.js';
import {sampleCanvas,emblems,carousel,emblemAtlas,atlasWidth,grainCount,seededRandom} from './emblems.js';
import {interactionGLSL,beadGLSL} from './lib/grain.js';

export const emblemGLSL=`
  ${gravityGLSL}
  uniform sampler2D logoAtlas;
  uniform vec3 logoFrame;
  uniform float filmBlend;
  const int firstDigit=${grainCount-digitCount};
  const int filmIndex=${emblems.findIndex(mark=>mark.id==='film')};
  uniform float fieldYaw,fieldClock;
  vec4 relief(int id,float index){
    vec4 a=texelFetch(logoAtlas,ivec2(id%${atlasWidth},id/${atlasWidth}+int(index)*${grainCount/atlasWidth}),0);
    if(int(index)==filmIndex&&id>=firstDigit&&filmBlend>0.){
      int offset=id-firstDigit;
      vec4 b=texelFetch(logoAtlas,ivec2(offset%${atlasWidth},offset/${atlasWidth}+${grainCount*emblems.length/atlasWidth}),0);
      float phase=fract(float(offset)*.618034);
      float f=smoothstep(.22*phase,.78+.22*phase,filmBlend);
      a=mix(a,b,f);
      a.xyz+=4.*f*(1.-f)*vec3(.26*cos(phase*37.),.35*sin(phase*61.),phase-.5);
    }
    return a;
  }
  ${countdownGLSL}
  vec4 emblemPoint(int id,float clock){
    vec4 a=relief(id,logoFrame.x);
    float yaw=fieldYaw+.15*sin(clock*.79);
    vec4 p=a;
    if(logoFrame.z>0.&&timerBlend<1.){
      vec4 b=relief(id,logoFrame.y);
      float seed=fract(float(id%4093)*.61803399);
      float delay=.13*seed+.12*clamp(.5-.102*a.y,0.,1.);
      float travel=clamp((logoFrame.z-delay)/.75,0.,1.);
      float f=smoothstep(.08,.92,travel);
      float lift=sin(3.141593*travel);
      float phase=seed*6.283185+float(id%7)*.8976;
      p=mix(a,b,f);
      // Particles peel off in a descending wave, form a rotating column
      // of helical streams in the jet, then lock onto the next relief.
      float level=mix(a.y,b.y,f);
      float turn=phase+6.28*f+.44*level;
      float radius=1.74+2.73*fract(phase*3.479)+.38*cos(1.8*level+5.*f);
      vec3 stream=vec3(radius*cos(turn),level*1.18+1.9*sin(phase*2.5+4.7*f),radius*sin(turn));
      p.xyz=mix(p.xyz,stream,lift*lift);
      p.xyz+=lift*.67*vec3(sin(phase*137.+4.*f),cos(phase*75.+4.*f),sin(phase*51.));
      p.w=mix(p.w,.86+.25*sin(turn*2.),lift);
      yaw+=.51*lift;
    }
    if(timerBlend>0.){
      float arc=4.*timerBlend*(1.-timerBlend);
      float phase=fract(float(id)*.618034)*6.283185;
      p=mix(p,clockPoint(id),timerBlend);
      p.xyz+=arc*vec3(cos(phase),sin(phase),cos(phase*7.))*(.45+1.4*fract(phase*13.));
      yaw=mix(yaw,fieldYaw+.08,timerBlend);
    }
    // Incline the relief to compensate for the low eye position.
    float c=cos(yaw),s=sin(yaw);
    p.yz=mat2(.97367,.22798,-.22798,.97367)*p.yz;
    p.xz=mat2(c,-s,s,c)*p.xz;
    return p;
  }
`;

export async function createSculpture(scene,digit){
  const data=await emblemAtlas();
  const atlas=new T.DataTexture(data,atlasWidth,data.length/(atlasWidth*4),T.RGBAFormat,T.FloatType);
  atlas.needsUpdate=true;
  const cycle=carousel(),film=filmSequence();
  let last=-1;
  let clockLanguage;
  const shared={gravityAge:{value:-1},clockAtlas:{value:null},remaining:{value:new T.Vector4()},timerBlend:{value:0},filmBlend:{value:0},logoAtlas:{value:atlas},logoFrame:{value:new T.Vector3(0,1,0)},
    fieldYaw:{value:0},fieldClock:{value:0},breeze:{value:new T.Vector4(5,5,0,0)}};
  const uniforms={...shared,formation:{value:1},heightPx:{value:720}};
  const geometry=new T.BufferGeometry();
  const random=seededRandom(78813);
  geometry.setAttribute('position',new T.BufferAttribute(Float32Array.from({length:grainCount*3},random),3));
  const material=new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      ${emblemGLSL}
      ${interactionGLSL}
      uniform float formation,heightPx;
      varying vec3 tint;
      void main(){
        vec3 seed=position;
        float phase=seed.z*4371.46;
        vec4 data=emblemPoint(gl_VertexID,fieldClock);
        vec3 p=data.xyz;
        float title=mix(int(logoFrame.x)==filmIndex?1.:0.,int(logoFrame.y)==filmIndex?1.:0.,logoFrame.z);
        title=mix(title,1.,timerBlend);
        float drift=(.023+.37*pow(seed.x,26.))*(1.-.61*title)*(1.-.74*timerBlend);
        p+=drift*vec3(sin(phase+fieldClock),cos(phase*1.37-fieldClock),sin(phase*.46+fieldClock*2.));
        p.y-=.48*pow(seed.x,24.)*(1.-.55*title);
        vec3 world=(modelMatrix*vec4(p,1.)).xyz;
        float sink=gravityField(world,seed);
        vec4 mv=viewMatrix*vec4(world,1.);
        vec3 touch=grainResponse(mv,seed.z,.01);
        mv.xy+=touch.xy*(1.-sink);
        mv.xyz+=(1.-formation)*vec3(sin(phase),cos(phase),sin(phase*.44))*1.45;
        gl_Position=projectionMatrix*mv;
        float flight=sin(3.141593*logoFrame.z)*(1.-timerBlend);
        float radius=(.044+.078*seed.y)*(1.-.48*flight)*(1.-.36*title);
        if(gl_VertexID<8192&&remaining.x+remaining.y+remaining.z+remaining.w>0.)radius*=1.-.28*timerBlend;
        radius*=1.-.53*sink;
        gl_PointSize=clamp(radius*heightPx*projectionMatrix[1][1]*.5/max(-mv.z,1.),1.,12.);
        if(seed.x<.49*flight*flight)gl_Position=vec4(3.,3.,3.,1.);
        if(fract(phase*.178)>formation)gl_Position=vec4(3.,3.,3.,1.);
        tint=grainTint(data.xyz,data.w,phase,fieldClock)+vec3(.23,.31,.35)*touch.z;
        if(gl_VertexID>=firstDigit){
          tint=mix(tint,vec3(1.19,.55,.21)*(.80+.42*seed.z),title);
        }else{
          tint+=title*vec3(.41,.4,.34)*(.33+.67*data.w);
        }
        if(timerBlend>0.)tint=mix(tint,clockTint(gl_VertexID,seed.z)+vec3(.23,.31,.35)*touch.z,timerBlend);
        tint+=flight*vec3(.26,.29,.37)*sin(phase*6.+8.*fieldClock);
      }`,
    fragmentShader:`
      ${beadGLSL}
      varying vec3 tint;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        if(dot(q,q)>1.)discard;
        gl_FragColor=vec4(shadeGrain(tint,vec2(q.x,-q.y)),1.);
      }`
  });
  const form=new T.Points(geometry,material);
  form.frustumCulled=false;form.position.y=shellY;
  form.layers.set(liveLayer);
  scene.add(form);
  return {shared,next:cycle.next,setTime(values){
    shared.remaining.value.fromArray(values);
  },film(instant){
    cycle.film(instant);
    film.next(instant);
  },update(dt,time,yaw,field,build,breeze,screenHeight,running,timer=0){
    if(timer>0&&clockLanguage!==language){
      clockLanguage=language;
      shared.clockAtlas.value?.dispose();
      const texture=new T.DataTexture(clockGlyphs(sampleCanvas),512,96,T.RGBAFormat,T.FloatType);
      texture.needsUpdate=true;
      shared.clockAtlas.value=texture;
    }
    shared.timerBlend.value=timer;
    running=running&&shared.gravityAge.value<0;
    const blend=film.step(dt,running&&build===1);
    if(last!==blend){
      last=shared.filmBlend.value=blend;
      digit.setAttribute('d',outline(blend));
    }
    const state=cycle.step(dt,running&&timer===0&&field===1&&build===1);
    shared.logoFrame.value.set(state.from,state.to,state.blend);
    const f=T.MathUtils.smoothstep(field,.38,.98)*T.MathUtils.smoothstep(build,.18,.93);
    form.visible=f>.001;
    uniforms.formation.value=f;
    shared.fieldClock.value=time;
    shared.fieldYaw.value=yaw;
    shared.breeze.value.copy(breeze);
    uniforms.heightPx.value=screenHeight;
    return state.index;
  }};
}
