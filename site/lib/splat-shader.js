import {emblemGLSL} from '../sculpture.js';
import {grainCount} from '../emblems.js';
import {interactionGLSL} from './grain.js';
// Projection and SH kernels adapted from TrueSplats spore/gaussian.cjs.
// Local additions drive the emitter assembly in camera space. Nothing is written
// to the source Gaussian textures by the effects.
import {splatBRDF} from './splat-material.js';

export const vertexShader=`
uniform sampler2D portraitData,portraitSH;
uniform highp usampler2D portraitOrder;
uniform mat3 portraitBasis;
uniform vec3 portraitOrigin,portraitEye;
uniform float portraitMix,blueprint;
uniform float agitation,fieldMix;
out float vRibbon;
flat out float samplingGain;
${emblemGLSL}
${interactionGLSL}
uniform float fieldHeight;
out float vHeight;
out float vScan;
uniform vec2 resolution;
out vec4 vPortrait;
out vec2 vQuad;
out float vGrain;
void main(){
  uint entry=texelFetch(portraitOrder,ivec2(gl_InstanceID%1024,gl_InstanceID/1024),0).r;
  int index=int(entry&0xffffffu);
  samplingGain=1./max(.25,1.-float(entry>>24u)/255.);
  int idx=index*4;
  vec2 p=position.xy;
  vQuad=p;
  mat3 frame=transpose(mat3(viewMatrix));
  vec3 right=frame[0],up=frame[1],back=frame[2];
  ivec2 uv=ivec2(idx%1024,idx/1024);
  vec4 centerLabel=texelFetch(portraitData,uv,0);
  vec3 pos=portraitOrigin+portraitBasis*centerLabel.xyz;
  vec4 axesAndID=texelFetch(portraitData,uv+ivec2(1,0),0);
  vec3 sig=axesAndID.xyz;
  int portraitID=int(axesAndID.w);
  vec4 q=texelFetch(portraitData,uv+ivec2(2,0),0);
  {
    vPortrait=texelFetch(portraitData,uv+ivec2(3,0),0);
    int label=centerLabel.w<0.?portraitID:int(centerLabel.w);
    ivec2 shUV=ivec2((label%64)*8,label/64);
    vec3 dir=normalize(centerLabel.xyz-portraitEye);
    float x=dir.x,y=dir.y,z=dir.z;
    float basis[8]=float[8](-.48860251*y,.48860251*z,-.48860251*x,1.09254843*x*y,
      -1.09254843*y*z,.315391565*(2.*z*z-x*x-y*y),-1.09254843*x*z,.546274215*(x*x-y*y));
    for(int j=0;j<8;j++)vPortrait.rgb+=texelFetch(portraitSH,shUV+ivec2(j,0),0).rgb*basis[j];
  }
  mat3 rotation=mat3(
    1.-2.*(q.y*q.y+q.z*q.z),2.*(q.x*q.y+q.w*q.z),2.*(q.x*q.z-q.w*q.y),
    2.*(q.x*q.y-q.w*q.z),1.-2.*(q.x*q.x+q.z*q.z),2.*(q.y*q.z+q.w*q.x),
    2.*(q.x*q.z+q.w*q.y),2.*(q.y*q.z-q.w*q.x),1.-2.*(q.x*q.x+q.y*q.y));
  mat3 axes=portraitBasis*rotation;
  vec4 eye=viewMatrix*modelMatrix*vec4(pos,1.);
  vec2 slope=eye.xy/max(.001,-eye.z);
  vec3 rx=((right+back*slope.x)*axes)*sig;
  vec3 ry=((up+back*slope.y)*axes)*sig;
  float pixel=max(.0001,-eye.z/(projectionMatrix[1][1]*resolution.y*.5));
  float vx=dot(rx,rx),xy=dot(rx,ry),vy=dot(ry,ry);
  float xx=vx+.10*pixel*pixel,yy=vy+.10*pixel*pixel;
  vPortrait.a*=sqrt(clamp((vx*vy-xy*xy)/max(1e-24,xx*yy-xy*xy),0.,1.));
  float a=sqrt(xx), b=xy/a, c0=sqrt(max(1e-12,yy-b*b));
  float footprint=sqrt(8.);
  vec3 targetOffset=footprint*(right*a*p.x+up*(b*p.x+c0*p.y));
  vec3 drawn=pos;
  vGrain=0.;
  uint id=uint(portraitID+1)*2654435761u;
  id=(id^(id>>16u))*2246822519u;
  vec3 rand=vec3(id&1023u,(id>>10u)&1023u,(id>>20u)&1023u)/1023.;
  float t=fieldClock;
  vec3 local=(pos-portraitOrigin)/length(portraitBasis[0]);
  float lum=dot(vPortrait.rgb,vec3(.26,.63,.11));
  vec3 ice=vec3(.81,.993,1.105)*pow(max(0.,lum),1.07)+vec3(.012,.060,.095);
  vPortrait.rgb=mix(vPortrait.rgb,ice,.78);
  // Superimpose a low-frequency rolling surface and independent grain
  // release. The bands travel in object space and remain attached on orbit.
  float idle=agitation*smoothstep(.70,.99,portraitMix);
  idle*=.95-.29*smoothstep(.12,.55,local.y);
  if(idle>.001){
    float band=sin(local.x*6.7+local.y*8.1+t*1.83+sin(local.z*7.1-t*.74));
    float crest=cos(local.x*11.1-local.z*5.43+3.9*local.y-t*1.14);
    float field=.5+.29*band+.21*crest;
    float phase=rand.y*6.283185+t*(1.6+rand.z*1.32);
    float orbit=.5+.5*sin(phase+4.2*field);
    float amount=smoothstep(.16,.51,rand.x*.68+.32*field+.2*orbit)*idle;
    float driftScale=(.018+.075*orbit*orbit+.13*pow(orbit,8.))*(.23+field*field)*rand.z;
    vec2 curl=vec2(cos(phase+band*2.),sin(phase+crest*1.3));
    vec2 flowMotion=amount*(curl*driftScale+vec2(.013*crest,.021*band));
    drawn+=(right*flowMotion.x+up*flowMotion.y)*2.56;
    float grainPx=(.87+1.85*rand.z)*clamp(resolution.y/790.,.8,1.8);
    targetOffset=mix(targetOffset,pixel*grainPx*(right*p.x+up*p.y),amount);
    vec3 pearl=mix(vec3(.41,.56,.75),vec3(1.,.97,.86),field);
    vec3 particle=vPortrait.rgb*(.68+.43*orbit)+pearl*(.09+.11*rand.z+.14*field);
    vPortrait.rgb=mix(vPortrait.rgb,particle,amount);
    float strength=(.19+.54*rand.z)*(.52+.51*orbit);
    vPortrait.a=mix(vPortrait.a,strength*smoothstep(.0,.25,vPortrait.a),amount);
    vGrain=max(vGrain,amount);
  }
  // Anchor the low-frequency eddies to the emitter. Strongest below
  // the waist, they advect the drifting grains parallel to the image.
  float lower=1.-smoothstep(-.99,-.29,local.y);
  float eddy=sin(4.1*local.x+2.3*local.z+1.36*t)+.53*cos(8.3*local.x-1.8*t);
  float base=1.-smoothstep(-.99,-.49,local.y+.19*(rand.x-.5)-.089*eddy);
  if(lower>.001){
    float phase=rand.y*6.283185+t*(1.45+1.55*rand.z);
    float amp=lower*lower*(.16+.78*pow(rand.z,3.))*portraitMix;
    vec2 curl=vec2(.59*sin(phase+eddy)+.46*cos(6.*local.y+t),
                   .47*cos(phase+local.x*2.8)+.31*eddy);
    drawn+=amp*(right*curl.x+up*curl.y);
  }
  float flow=1.-smoothstep(.05,.80,1.55*portraitMix-.36*rand.y-.32*local.y);
  float scatter=max(flow,max(blueprint,base));
  if(scatter>.001){
    float theta=6.283185*rand.z+flow*4.6+sin(t*1.37+rand.x*15.)*(.37*lower+.19*agitation);
    vec3 distanceToCore=portraitOrigin-pos;
    vec2 rad=vec2(cos(theta),sin(theta));
    vec2 nozzle=vec2(rad.x*(.42+2.43*rand.x),14.39*(rand.y-.5));
    vec2 dest=vec2(dot(distanceToCore,right),dot(distanceToCore,up))+nozzle;
    float lift=.5+.5*sin(rand.z*52.+agitation*3.+t*(1.34+rand.x));
    float fall=base*rand.y;
    vec2 drift0=vec2(.54*rad.x-.81*local.x*fall,-.76*rand.y+.23*lift)*base+.013*rad*blueprint;
    vec2 displacement=mix(drift0*1.76,dest,flow)+rad*.87*sin(flow*3.1416);
    drawn+=right*displacement.x+up*displacement.y;
    float point=(.66+1.81*rand.x*rand.x)*clamp(resolution.y/810.,.78,1.55);
    targetOffset=mix(targetOffset,pixel*point*(right*p.x+up*p.y),scatter);
    vec3 shade=mix(vec3(.35,.56,.78),vec3(1.,.98,.91),rand.z);
    float glow=(.26+.64*lift)*smoothstep(.0,.18,vPortrait.a);
    glow*=mix(.48,.19,flow)*(.33+1.08*lum);
    glow*=1.-.79*fall*(1.-flow);
    vPortrait.rgb=mix(vPortrait.rgb,shade,scatter);
    vPortrait.a=mix(vPortrait.a,glow,scatter);
    vGrain=max(scatter,vGrain);
  }
  vPortrait.a*=smoothstep(0.,.22,portraitMix);
  vec3 touch=grainResponse(eye,rand.z,.001);
  drawn+=right*touch.x+up*touch.y;
  vPortrait.rgb+=vec3(.23,.31,.35)*touch.z;
  vRibbon=0.;
  if(fieldMix>.0001){
    float f=smoothstep(.0,.84,fieldMix-.145*rand.z);
    float arc=4.*f*(1.-f);
    vec3 aim=vec3(0.,fieldHeight,0.)+emblemPoint(portraitID%${grainCount},fieldClock).xyz;
    vec3 swirl=vec3(sin(12.*rand.y+3.*f),cos(rand.x*17.+f*4.),sin(rand.z*24.));
    drawn=mix(drawn,aim,f)+arc*swirl*(.42+1.03*rand.z);
    float grain=(.52+1.26*rand.z)*clamp(resolution.y/760.,.73,1.97);
    targetOffset=mix(targetOffset,pixel*grain*(right*p.x+up*p.y),smoothstep(.0,.37,f));
    vec3 tone=mix(vec3(.41,.66,1.),vec3(.96,.995,1.),rand.y);
    float power=(.022+.092*pow(rand.x,4.))*(.74+.26*sin(54.*rand.z+2.*t));
    vPortrait.rgb=mix(vPortrait.rgb,tone,smoothstep(.0,.55,f));
    vPortrait.a=mix(vPortrait.a,power,smoothstep(.0,.70,f))*(1.-smoothstep(.58,.97,fieldMix));
    vGrain=max(vGrain,f);
    vRibbon=f;
  }
  if(gravityAge>=0.){
    float sink=gravityField(drawn,rand);
    targetOffset=mix(targetOffset,pixel*(.63+1.15*rand.z)*(right*p.x+up*p.y),sink);
    vPortrait.rgb=mix(vPortrait.rgb,vec3(.65,.85,1.),.63*sink);
    vPortrait.a*=1.-.52*sink;
    vGrain=max(vGrain,sink);
  }
  // World-space cross-section, interpolated across the projected ellipse.
  // Only the actual silhouette carries the moving beam and phosphor lines.
  vHeight=drawn.y+targetOffset.y-portraitOrigin.y;
  vScan=(1.-smoothstep(.0,.38,fieldMix))*smoothstep(.74,1.,portraitMix)
        *(1.-blueprint)*(1.-.87*scatter);
  gl_Position=projectionMatrix*viewMatrix*vec4(drawn+targetOffset,1.);
}`;

export const fragmentShader=`
${splatBRDF}
uniform float scanHeight;
in float vHeight;
in float vScan;
in float vRibbon;
flat in float samplingGain;
in vec4 vPortrait;
in vec2 vQuad;
in float vGrain;
out vec4 color;
void main(){
  float r2=dot(vQuad,vQuad);
  if(r2>1.)discard;
  float peak=vPortrait.a;
  if(peak>1.){
    float core=sqrt(.28986718+.62504992*clamp(peak-1.,0.,.5625))-.53839315;
    float radial=max(0.,sqrt(r2)-core)/(1.-core);
    r2=radial*radial;peak=1.;
  }
  float kernel=(exp(-4.*r2)-exp(-4.))/(1.-exp(-4.));
  if(vGrain>0.)kernel=mix(kernel,.74*exp(-10.*r2)+.26*exp(-3.*r2),vGrain);
  float width=clamp(fwidth(vHeight),.001,.09);
  float alpha=min(1.,peak*kernel*samplingGain);
  if(alpha<1./255.)discard;
  // Premultiplied over for ordered splats, additive for free particles.
  vec3 shaded=shadeSplat(max(vPortrait.rgb,vec3(0.)),vQuad*.5+.5);
  float offset=vHeight-scanHeight;
  float beam=1.-smoothstep(.012,.045+width,abs(offset));
  float echo=1.-smoothstep(.002,.018+width,abs(offset-.137));
  float tail=exp(-abs(offset)*mix(19.,4.1,step(0.,offset)));
  float bars=cos(47.12*vHeight)*(1.-smoothstep(.035,.079,width));
  shaded*=1.+.055*bars*vScan;
  shaded+=vec3(.22,.69,.93)*vScan*(.72*beam+.24*echo+.23*tail);
  color=vec4(shaded*alpha,alpha*(1.-vRibbon));
}`;
