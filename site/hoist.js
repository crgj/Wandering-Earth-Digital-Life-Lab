import * as T from 'three';
import {galleryY,hallScale,galleryInset} from './dimensions.js';
import {liveLayer} from './room-renderer.js';

const scaleFactor=2/3,fourth=3*galleryY,pivot=fourth+3*scaleFactor,short=1,levelTime=8;
const armStart=-.246,hookHeight=2.01*scaleFactor;
const ease=T.MathUtils.smoothstep;

// Light, locked beam. The ballast slides out first. At balance the motor can
// level the beam, then wind the cable. Reversing the sequence clears the fork
// before descending. All distances are in metres relative to the first floor.
export function liftPose(t){
  const reach=T.MathUtils.lerp(1.59*scaleFactor,short*1000/500,ease(t,0,.96));
  const angle=armStart*(1-ease(t,.96,1.89));
  const tip=pivot+short*Math.sin(angle);
  const nudge=short*(Math.sin(angle)-Math.sin(armStart));
  const height=nudge+(fourth+.32+short*Math.sin(armStart))*ease(t,1.89,6.2)-.32*ease(t,7.18,levelTime);
  const deck=ease(t,6.2,7.18);
  return {reach,angle,height:t>=levelTime?fourth:height,cable:tip-height-hookHeight,deck};
}

// The glow shares the mechanical instance transforms. It contributes one
// additive draw only during a lift. World height keeps the pulse continuous
// across the fixed tower, cable, moving crate and telescoping landing.
function hoistLights(batch){
  const power={value:0},direction={value:1},elapsed={value:0};
  const light=new T.InstancedMesh(batch.geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{power,direction,elapsed,deckY:{value:fourth}},
    vertexShader:`
      varying vec3 world;
      varying vec2 st;
      void main(){
        vec4 local=instanceMatrix*vec4(position,1.);
        local.xyz+=normalize(mat3(instanceMatrix)*normal)*.019;
        world=(modelMatrix*local).xyz;
        st=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      uniform float power,direction,elapsed,deckY;
      varying vec3 world;
      varying vec2 st;
      void main(){
        float u=fract((world.y*direction-elapsed*5.6)/4.3);
        float trace=exp(-75.*(u-.5)*(u-.5));
        vec2 rim=min(st,1.-st);
        float edge=1.-smoothstep(.015,.092,min(rim.x,rim.y));
        float landing=direction>0.?deckY:0.;
        float dock=(1.-smoothstep(.25,1.62,abs(world.y-landing)))*smoothstep(6.26,7.32,elapsed);
        vec3 tint=mix(vec3(.23,.74,1.),vec3(1.,.62,.25),step(deckY+.55,world.y));
        vec3 glow=tint*(.16+.18*edge+.46*trace)+vec3(.39,1.,.71)*dock*.65;
        gl_FragColor=vec4(glow,power);
      }`
  }),batch.instanceMatrix.count);
  light.name='Hoist/light';light.layers.set(liveLayer);
  light.instanceMatrix=batch.instanceMatrix;
  light.visible=false;light.frustumCulled=false;
  batch.parent.add(light);
  return (t,sign)=>{
    direction.value=sign;elapsed.value=t;
    power.value=.81*ease(t,0,.24)*(1-ease(t,7.53,levelTime));
    light.count=batch.count;
    light.visible=power.value>0;
  };
}

// A single instanced draw for the site, including the hazard stripes, cables,
// drum and floor stencil. Only moving frames need fresh instance matrices.
export function mountHoist(scene){
  const group=new T.Group();
  group.position.set(15.22,0,-4.67);
  group.scale.setScalar(scaleFactor);group.name='Hoist';scene.add(group);
  const cube=new T.BoxGeometry(),normal=cube.attributes.normal;
  const shade=[];
  for(let i=0;i<normal.count;i++){
    const k=.69+normal.getY(i)*.28+normal.getZ(i)*.15-normal.getX(i)*.12;
    shade.push(k,k,k);
  }
  cube.setAttribute('color',new T.Float32BufferAttribute(shade,3));
  const batch=new T.InstancedMesh(cube,new T.MeshBasicMaterial({vertexColors:true}),128);
  batch.layers.set(liveLayer);batch.frustumCulled=false;
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  group.add(batch);
  const illuminate=hoistLights(batch);
  const matrix=new T.Matrix4(),color=new T.Color(),scale=new T.Vector3();
  const dark=0x212832,metal=0x46525b,pale=0x819099,gold=0x936940,light=0xc6ac77;
  function part(x,y,z,w,h,d,paint,roll=0){
    matrix.makeRotationZ(roll).scale(scale.set(w,h,d)).setPosition(x,y,z);
    batch.setMatrixAt(batch.count,matrix);
    batch.setColorAt(batch.count++,color.setHex(paint));
  }
  function handle(name,w,h,d){
    const p=new T.Object3D();p.name='Hoist/'+name;
    p.userData.pickSize=new T.Vector3(w,h,d).multiplyScalar(scaleFactor);group.add(p);
    return p;
  }
  const floor=fourth/scaleFactor,pin=pivot/scaleFactor;
  const beam=handle('beam',5.22,1.55,1.35);
  const cargo=handle('cargo',1.95,1.92,1.65);
  const cable=handle('rope',.51,1,.45);
  const landing=handle('platform',4.5,.61,2.48);
  landing.position.set(1.59,floor-.18,0);
  let time=0,from=0,to=0,started=0;
  function start(now){
    if(time!==to)return;
    from=time;to=levelTime-from;started=now;
  }
  function draw(t){
    batch.count=0;
    const p=liftPose(t),c=Math.cos(p.angle),s=Math.sin(p.angle);
    const armLength=short/scaleFactor,ballast=p.reach/scaleFactor;
    const x=-armLength*c,y=p.height/scaleFactor,top=pin+armLength*s;
    const line=p.cable/scaleFactor;
    cargo.position.set(x,y+.88,0);
    cable.position.set(x,top-line/2,0);cable.userData.pickSize.y=p.cable;
    beam.position.set(.77*c,pin-.77*s,0);
    // Dock one end of the platform into the right-hand gallery slab.
    const edge=(galleryInset*hallScale-group.position.x)/scaleFactor;
    const width=edge+.5;
    part(width/2-.5,floor-.16,0,width,.32,2.16,dark);
    part(width/2-.5,floor-.05,1.08,width,.055,.06,gold);
    part(width/2-.5,floor-.292,1.08,width,.041,.06,metal);
    const fork=.88-2.42*p.deck;
    for(const z of [-.81,.81]){
      part(fork,floor-.084,z,2.26,.168,.256,metal);
      part(fork,floor-.06,z+.134,2.26,.057,.02,light);
    }
    part(fork,floor-.055,0,2.01,.11,1.61,dark);
    for(const side of [-1,1]){
      part(.02,floor+.14,.48*side,1.08,.28,.39,metal);
      part(0,floor+1.5,.48*side,.315,2.92,.26,metal);
      part(.48,floor+1.18,.48*side,.164,2.32,.18,dark,.414);
      part(.01,floor+1.59,.62*side,.054,2.18,.02,gold);
    }
    // Stencilled 04 on the edge of the loading bay.
    part(1.52,floor-.18,1.14,1.49,.95,.09,dark);
    for(const k of [-1,1]){
      part(1.2+k*.178,floor-.18,1.2,.073,.65,.038,pale);
      part(1.2,floor-.18+k*.29,1.2,.34,.07,.038,pale);
    }
    part(2.029,floor-.18,1.2,.08,.65,.038,light);
    part(1.83,floor-.19,1.2,.45,.08,.038,light);
    part(1.643,floor-.04,1.2,.076,.33,.038,light);
    function arm(a,b,z,w,h,d,paint,tilt=0){
      part(-a*c+b*s,pin+a*s+b*c,z,w,h,d,paint,-p.angle-tilt);
    }
    for(const a of [-1,1])arm(-.78,a*.174,0,5.1,.096,.47,gold);
    for(let i=0;i<14;i++)arm(-3.115+.36*i,0,0,.069,.485,.344,metal,(i%2?1:-1)*.807);
    arm(0,0,0,.59,.62,1.32,dark);
    arm(0,0,.69,.31,.31,.112,light,Math.PI/4);
    arm(-ballast,-.17,0,.822,.98,.953,dark);
    for(let i=0;i<4;i++)arm(-ballast,.142-i*.197,.491,.784,.097,.05,i===0?light:metal);
    arm(armLength,0,0,.45,.49,.746,dark);
    arm(armLength,0,.407,.283,.286,.09,gold,p.cable*3.8);
    // Reel, line, lifting straps and a ribbed equipment case.
    for(const side of [-1,1]){
      part(x+side*.074,top-line*.5,0,.031,line,.035,side===1?metal:pale);
      part(x+side*.332,y+1.67,0,.063,.928,.085,gold,side*.785);
    }
    part(x,y+hookHeight/scaleFactor,0,.298,.294,.274,light);
    part(x,y+.676,0,1.68,1.188,1.32,0x52616a);
    for(const sign of [-1,1]){
      part(x,y+.68+sign*.58,0,1.79,.16,1.42,dark);
      part(x+.69*sign,y+.68,0,.147,1.348,1.444,gold);
      part(x,y+.68,.682*sign,1.032,.704,.047,dark);
      for(let j=-2;j<=2;j++)part(x+j*.168,y+.68,.709*sign,.081,.588,.023,metal);
      part(x,y+1.253,.732*sign,1.117,.055,.045,p.deck===1?0x75b5aa:light);
    }
    for(let i=0;i<9;i++)part(x-.792+i*.198,y+.119,.723,.124,.126,.035,i%2?gold:dark,-.26);
    batch.instanceColor.needsUpdate=batch.instanceMatrix.needsUpdate=true;
  }
  draw(0);
  return {start,get active(){return time!==to},update(now,build){
    group.visible=build>.965;
    if(time===to)return 0;
    time=T.MathUtils.lerp(from,to,T.MathUtils.clamp((now-started)/levelTime,0,1));
    draw(time);
    illuminate(Math.abs(time-from),Math.sign(to-from));
    return Math.sin(Math.PI*time/levelTime);
  }};
}
