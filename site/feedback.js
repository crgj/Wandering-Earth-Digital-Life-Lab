import * as T from 'three';
import {seededRandom} from './emblems.js';

const smooth=T.MathUtils.smoothstep,clamp=T.MathUtils.clamp;
export function collectProgress(log){
  const pending=new Set();
  return {
    get count(){return log.count-pending.size},
    has:id=>log.has(id)&&!pending.has(id),
    begin(kind){
      const first=log.record(kind);
      if(first)pending.add(kind);
      return {first,arrive:()=>first&&pending.delete(kind)};
    }
  };
}

export function flightFrame(t,first){
  const travel=first?clamp((t-.78)/1.29,0,1):0;
  const opacity=smooth(t,0,.18);
  return {opacity,travel,done:first&&travel===1};
}

// Work in CSS pixels only to reserve safe margins. Unproject onto two
// camera-depth planes so moving/resizing the view never shifts the endpoint.
export function captionPose(camera,anchor,w,h,target){
  const mobile=h>=w;
  const width=mobile?96:clamp(w*.077,106,131);
  const p=anchor.clone().project(camera);
  const depth=clamp(-anchor.clone().applyMatrix4(camera.matrixWorldInverse).z,2,60);
  const scale=depth*2/(h*camera.projectionMatrix.elements[5]);
  const side=p.x>.13?-1:1;
  const x=clamp((p.x+1)*w*.5+side*width*.08,12+width*.51,w-12-width*.51);
  // Reserve room for both rows of portraits on short phone screens.
  const top=mobile?clamp(182,h*.23,h*.33):h*.145;
  const y=clamp((1-p.y)*h*.5+(p.y>.48?1:-1)*22,top,h*(mobile?.677:.812));
  const ndcZ=d=>new T.Vector3(0,0,-d).applyMatrix4(camera.projectionMatrix).z;
  const place=(px,py,z)=>new T.Vector3(2*px/w-1,1-2*py/h,ndcZ(z)).unproject(camera);
  const position=place(x,y,depth),goal=place(target.x,target.y,depth*.47);
  const orientation=camera.quaternion.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(-.063,.113*side,0)));
  return {width,position,orientation,scale:width*scale,goal};
}

const ratio=.28125;
function lettering(entry){
  const canvas=document.createElement('canvas');
  canvas.width=640;canvas.height=180;
  const g=canvas.getContext('2d');
  g.textAlign='center';g.fillStyle='#effbff';
  g.shadowColor='#001326';g.shadowBlur=12;
  g.font='600 55px "Microsoft YaHei","PingFang SC",sans-serif';
  g.fillText(entry.title,320,112,565);
  const texture=new T.CanvasTexture(canvas);
  texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;
  return texture;
}

// Emit a compact spray at the interaction point independently of the name.
function fragments(uniforms){
  const pos=[],colors=[],random=seededRandom(550);
  for(let i=0;i<360;i++){
    const a=random()*2*Math.PI,r=.105*Math.sqrt(random());
    pos.push(r*Math.cos(a),r*Math.sin(a),random()-.5);
    const white=random();
    colors.push(.36+.62*white,.78+.21*white,1);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('tint',new T.Float32BufferAttribute(colors,3));
  return new T.Points(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending,uniforms,
    vertexShader:`
      uniform float travel,size;
      uniform vec3 goal;
      attribute vec3 tint;
      varying vec4 colorOut;
      void main(){
        float seed=position.z+.5;
        float start=seed*.37;
        float u=clamp((travel-start)/(.56+.07*seed),0.,1.);
        float f=u*u*(3.-2.*u);
        vec3 p=(modelViewMatrix*vec4(position.xy,0.,1.)).xyz;
        vec3 end=(viewMatrix*vec4(goal,1.)).xyz;
        vec3 v=mix(p,end,f);
        float spread=sin(3.14159*u);
        float a=seed*67.+u*6.;
        v+=size*spread*vec3(.145*cos(a),.32+.15*sin(a),.44+.19*cos(a*2.));
        gl_Position=projectionMatrix*vec4(v,1.);
        gl_PointSize=(1.4+seed*1.7)*(1.-.36*u);
        colorOut=vec4(tint,(u>0.&&u<1.)?.86*(1.-smoothstep(.9,1.,u)):0.);
      }`,
    fragmentShader:`varying vec4 colorOut;
      void main(){gl_FragColor=vec4(colorOut.rgb,colorOut.a*(1.-smoothstep(.17,.5,length(gl_PointCoord-.5))));}`
  }));
}

function smallName(entry,opacity){
  const uniforms={paint:{value:lettering(entry)},opacity};
  const plane=new T.Mesh(new T.PlaneGeometry(1,ratio),new T.ShaderMaterial({
    uniforms,transparent:true,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
      uniform sampler2D paint;
      uniform float opacity;
      varying vec2 v;
      void main(){
        vec4 ink=texture2D(paint,v);
        gl_FragColor=vec4(ink.rgb,ink.a*opacity);
      }`
  }));
  plane.userData.title=entry.title;
  return plane;
}

function feedbackMarker(scene,{entry,first},source){
  const group=new T.Group();
  const uniforms={travel:{value:0},size:{value:1},goal:{value:new T.Vector3()}};
  const intensity={value:0};
  function add(obj){
    obj.layers.set(1);obj.renderOrder=16;obj.frustumCulled=false;
    group.add(obj);
    return obj;
  }
  let particles=first?add(fragments(uniforms)):null,plane;
  group.visible=false;
  scene.add(group);
  return {
    hide(){group.visible=false},
    draw(frame,camera,goal,occupied){
      const {point:anchor,object}=source;
      if(entry.id==='staff')anchor.copy(object.position).y+=object.userData.height;
      if(entry.id==='hoist'){
        object.getWorldPosition(anchor);
        anchor.y+=object.userData.titleOffset??0;
      }
      if(entry.id==='tree')anchor.copy(object.position);
      const at=anchor.clone().project(camera);
      const inView=object.visible&&object.parent.visible&&Math.abs(at.x)<1.02&&Math.abs(at.y)<1.02&&Math.abs(at.z)<1;
      const {opacity,travel}=frame;
      group.visible=inView||travel>0;
      if(!group.visible)return;
      const pose=captionPose(camera,anchor,innerWidth,innerHeight,goal);
      const showTitle=inView&&opacity>0;
      if(showTitle){
        const p=pose.position.project(camera);
        for(const other of occupied){
          if(Math.abs(other.x-p.x)*innerWidth<pose.width*1.74&&Math.abs(other.y-p.y)*innerHeight<38)
            p.y=clamp(other.y+42/innerHeight,-.7,.75);
        }
        occupied.push(p.clone());
        pose.position.unproject(camera);
        plane??=add(smallName(entry,intensity));
        if(plane.userData.title!==entry.title){
          const paint=plane.material.uniforms.paint;
          paint.value.dispose();
          paint.value=lettering(entry);
          plane.userData.title=entry.title;
        }
      }
      intensity.value=opacity;
      uniforms.travel.value=travel;
      uniforms.goal.value.copy(pose.goal);
      uniforms.size.value=pose.scale;
      if(plane)plane.visible=showTitle;
      if(particles)particles.visible=travel>0;
      // Keep the caption offset while the first flight starts at the hit.
      for(const part of group.children){
        part.position.copy(part===particles&&inView?anchor:pose.position);
        part.quaternion.copy(pose.orientation);
        part.scale.setScalar(pose.scale);
      }
    },
    finishFlight(){
      group.remove(particles);
      particles.geometry.dispose();particles.material.dispose();particles=null;
    }
  };
}

// The small name follows the effect's lifetime. Only the flight is one-shot.
export function feedback(scene,isPlaying=()=>false){
  const active=new Map();
  function play(cue,anchor,time){
    const id=cue.entry.id,item=active.get(id);
    if(item){
      item.anchor.object=anchor.object;
      item.anchor.point.copy(anchor.point);
      return;
    }
    const marker=feedbackMarker(scene,cue,anchor);
    active.set(id,{anchor,marker,flight:cue.first?cue:null,time,paused:null});
  }
  const home={x:0,y:0};
  function update(time,camera,build,showNames=false){
    if(!active.size)return;
    const occupied=[];
    for(const [id,item] of active){
      const {marker,anchor}=item;
      if(build<.99){
        item.paused??=time;
        marker.hide();
        continue;
      }
      if(item.paused!==null){
        item.time+=time-item.paused;
        item.paused=null;
      }
      const show=showNames||isPlaying(id,anchor.object);
      if(!item.flight&&!show){marker.hide();continue}
      const frame=flightFrame(time-item.time,!!item.flight);
      if(item.flight&&frame.done){
        marker.finishFlight();
        item.flight.arrive();
        item.flight=null;
        frame.travel=0;
      }
      if(!show)frame.opacity=0;
      marker.draw(frame,camera,item.flight?item.flight.target():home,occupied);
    }
  }
  return {play,update};
}
