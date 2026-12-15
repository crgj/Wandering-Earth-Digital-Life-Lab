import * as T from 'three';
import {galleryInset,hallScale} from './dimensions.js';
import {cast} from './cast.js';

const left=T.MathUtils.degToRad(-15),right=T.MathUtils.degToRad(75);
const stationAngle=index=>cast[index]?.station??.65;
const orbitRadius=aspect=>aspect<=1?21.25:18.36;
const eyeHeight=1.18;
const sideLimit=(galleryInset-1)*hallScale;

// Round the junction between the circular orbit and the gallery clearance
// plane. The two ends of the quadratic match the incoming and outgoing slopes.
function galleryClearanceScale(x){
  const lateral=Math.abs(x),blend=1.5;
  if(lateral<=sideLimit-blend)return 1;
  const remaining=Math.max(0,sideLimit+blend-lateral);
  return (sideLimit-remaining*remaining/(4*blend))/lateral;
}

export function viewControls(canvas,camera,origin){
  const clamp=T.MathUtils.clamp;
  let orbit=0, height=0, zoom=1;
  let mx=0,my=0,pinch=0;
  const current={orbit:.58,height:0,zoom:1,shift:0};
  let overview=false,wide=0,station=.65;
  // The reference pose excludes temporary pointer, zoom and fly-in offsets.
  function homeEye(index){
    const angle=stationAngle(index),radius=orbitRadius(canvas.clientWidth/canvas.clientHeight);
    const x=Math.sin(angle)*radius,s=galleryClearanceScale(x);
    return new T.Vector3(x*s,origin.y+(eyeHeight-origin.y)*s,Math.cos(angle)*radius*s);
  }
  function toggleOverview(){overview=!overview;zoom=1;height=0}
  const pointers=new Map();
  const breeze=new T.Vector4(3,3,0,0),ripple=new T.Vector3(0,0,-20);
  const ray=new T.Raycaster(),ground=new T.Plane(new T.Vector3(0,1,0),0),hit=new T.Vector3();
  let hovered=false,pendingWave=false;
  const span=()=>{
    const [a,b]=pointers.values();
    return Math.hypot(a.x-b.x,a.y-b.y);
  };
  function release(){
    pointers.clear();pinch=0;mx=my=0;
    hovered=pendingWave=false;
    breeze.set(3,3,0,0);
  }
  function reset(){
    orbit=height=0;zoom=1;overview=false;
    mx=my=0;
  }
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('pointerdown',e=>{
    hovered=false;
    breeze.z=breeze.w=0;
    if(e.button!==0)return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===2)pinch=span();
    if(canvas.hasPointerCapture?.(e.pointerId)!==true)canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    const x=2*e.clientX/canvas.clientWidth-1,y=1-2*e.clientY/canvas.clientHeight;
    const free=!e.buttons&&!pointers.size;
    if(free&&hovered&&!reducedMotion){
      breeze.z=clamp(breeze.z+(x-breeze.x)*4,-1,1);
      breeze.w=clamp(breeze.w+(y-breeze.y)*4,-1,1);
      if(y<-.32)pendingWave=true;
    }
    hovered=free;breeze.x=x;breeze.y=y;
    const pt=pointers.get(e.pointerId);
    if(!pt){
      if(e.pointerType==='mouse'&&!e.buttons){
        mx=x*.5;my=-y*.5;
      }
      return;
    }
    const spanPx=Math.min(canvas.clientWidth,canvas.clientHeight);
    const dx=(e.clientX-pt.x)/spanPx,dy=(e.clientY-pt.y)/spanPx;
    pt.x=e.clientX;pt.y=e.clientY;
    if(pointers.size>=2){
      const length=span();
      zoom=clamp(zoom*length/Math.max(1,pinch),.87,1.78);
      pinch=length;
    }else{
      const dragX=e.pointerType==='mouse'?-dx:dx;
      orbit=clamp(orbit+dragX*.98,left-station,right-station);
      height=clamp(height+dy*2,-.22,1.02);
    }
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    canvas.addEventListener(type,e=>{
      if(pointers.delete(e.pointerId))pinch=pointers.size>=2?span():0;
    });
  }
  canvas.addEventListener('pointerleave',()=>{mx=my=0;hovered=false});
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    zoom=clamp(zoom*Math.exp(-clamp(e.deltaY,-150,150)*.0013),.87,1.78);
  },{passive:false});
  let reducedMotion=false;
  function update(dt,index,build,reading,reduced,time=5){
    reducedMotion=reduced;
    const w=canvas.clientWidth,h=canvas.clientHeight,aspect=w/h;
    const mobile=aspect<=1;
    const blend=1-Math.exp(-dt*9);
    const parallax=reduced?0:1;
    station=stationAngle(index);
    // Fade out passive parallax near either stop so it cannot shorten a drag.
    const angle=clamp(orbit+station,left,right);
    const margin=T.MathUtils.smoothstep(Math.min(angle-left,right-angle),0,.16);
    const aim={orbit:angle-mx*.126*parallax*margin,height:height+my*.67*parallax,
      zoom:Math.min(1.78,zoom*(reading&&!mobile?1.16:1)),shift:reading&&!mobile?-.165:0};
    for(const key of Object.keys(aim)){
      const ease=key==='zoom'?1-Math.exp(-dt*5.4):blend;
      const gap=aim[key]-current[key];
      current[key]=Math.abs(gap)<1e-6?aim[key]:current[key]+gap*ease;
    }
    const close=T.MathUtils.smootherstep(current.zoom,1.,1.51);
    const panorama=overview&&!reading;
    const opening=reduced?0:1-T.MathUtils.smoothstep(time,.58,2.65);
    const targetWide=panorama?1:opening;
    wide+=(targetWide-wide)*(reduced?1:1-Math.exp(-dt*4.15));
    if(Math.abs(wide-targetWide)<1e-5)wide=targetWide;
    // Enclose every stop on the orbit, including the opening fly-through.
    // Interpolate the viewing angle independently of the dolly distance.
    const far=wide*(1-close);
    const azimuth=clamp(current.orbit+(1-build)*.085,left,right);
    const base=orbitRadius(aspect);
    const distance=Math.min(26.8,(base+(26.8-base)*far)/current.zoom+1.15*(1-build));
    const aimY=origin.y+far*2.14;
    const lowEye=Math.max(.58,eyeHeight+far*5.4+current.height*2.48+(1-build)*2.08);
    const tilt=Math.atan2(aimY-lowEye,Math.min(base+far*8.44,distance*current.zoom))*(1-close);
    const eye=Math.max(.58,aimY-Math.tan(tilt)*distance);
    // Pull in along the view ray and widen the lens by the reciprocal factor
    // so the projection at the focus plane keeps its size throughout the orbit.
    const x=Math.sin(azimuth)*distance,scale=galleryClearanceScale(x);
    camera.position.set(x*scale,aimY+(eye-aimY)*scale,Math.cos(azimuth)*distance*scale);
    camera.lookAt(0,aimY,0);
    const tangent=mobile?Math.max(.748,.346/aspect):Math.max(.632,.684/aspect);
    camera.fov=2*Math.atan((tangent-.052*far)/scale)*180/Math.PI;
    camera.setViewOffset(w,h,-w*current.shift,mobile?h*(.139-.078*far):0,w,h);
    camera.updateMatrixWorld();
    if(pendingWave&&time-ripple.z>.56){
      ray.setFromCamera(breeze,camera);
      if(ray.ray.intersectPlane(ground,hit))ripple.set(hit.x,hit.z,time);
    }
    pendingWave=false;
    const decay=Math.exp(-dt*4.7);
    breeze.z*=decay;breeze.w*=decay;
    // End subpixel brush motion so idle shaders skip the view-space projection.
    if(Math.abs(breeze.z)+Math.abs(breeze.w)<1e-6)breeze.z=breeze.w=0;
    return {yaw:station-.19,wide:far,overview};
  }
  return {reset,release,update,breeze,ripple,toggleOverview,homeEye};
}

export function soundscape(){
  let ctx,volume;
  function switchAudio(on){
    if(on&&!ctx){
      ctx=new AudioContext();
      volume=ctx.createGain();volume.gain.value=0;volume.connect(ctx.destination);
      for(const hz of [49,73.42,98.2,146.83,220.1]){
        const oscillator=ctx.createOscillator(),gain=ctx.createGain();
        oscillator.frequency.value=hz;gain.gain.value=1.35/hz;
        oscillator.connect(gain).connect(volume);oscillator.start();
      }
    }
    if(on)ctx.resume();
    volume.gain.setTargetAtTime(on?1:0,ctx.currentTime,.12);
  }
  function chime(hz=523.25){
    if(!volume)return;
    const note=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime;
    note.frequency.value=hz;gain.gain.value=.0001;
    gain.gain.exponentialRampToValueAtTime(.034,now+.018);
    gain.gain.exponentialRampToValueAtTime(.0001,now+.84);
    note.connect(gain).connect(volume);note.start(now);note.stop(now+.86);
  }
  return {switchAudio,chime};
}
