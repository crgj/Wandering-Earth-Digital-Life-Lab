// Adapted from "Cat" by madtrollstudio (CC BY 3.0). The two poses reuse one
// welded mesh, its coat coordinates and an analytic tuxedo pattern.
import * as T from 'three';
import {vertices,coat,faces} from './assets/cat.js';
import {liveLayer} from './room-renderer.js';

function kittenGeometry(){
  const xyz=vertices.map(x=>x/10000),skin=coat.map(x=>x/10000),indices=faces.slice();
  // Eyes, nose and inner ears share the main draw. Their local coordinates
  // also drive blinking and the iris highlights.
  function feature(code,x,y,z,w,h,d,turn){
    const shape=new T.SphereGeometry(1,10,6),p=shape.attributes.position;
    const base=xyz.length/3;
    for(let i=0;i<p.count;i++){
      const a=p.getX(i),b=p.getY(i),c=p.getZ(i);
      xyz.push(x+w*a*Math.cos(turn)+d*c*Math.sin(turn),y+h*b,z+d*c*Math.cos(turn)-w*a*Math.sin(turn));
      skin.push(a,b,code);
    }
    for(const index of shape.index.array)indices.push(base+index);
  }
  for(const s of [-1,1]){
    feature(2,.087*s,.476,.388,.039,.041,.024,s*.51);
    feature(4,.116*s,.575,.278,.023,.025,.009,s*.12);
  }
  feature(3,0,.432,.451,.021,.014,.013,0);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('coat',new T.Float32BufferAttribute(skin,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  return geometry;
}

export function hiddenKitten(bed,shared,x,z,compact=false){
  const pose={value:0};
  const material=new T.ShaderMaterial({
    uniforms:{time:shared.time,build:shared.build,pose},
    vertexShader:`
      attribute vec3 coat;
      uniform float time,build,pose;
      varying vec3 fur,N;
      void main(){
        vec3 p=position;
        float face=coat.z>1.?1.:smoothstep(.39,.5,coat.y)*smoothstep(.19,.29,coat.z);
        float tail=coat.z>1.?0.:smoothstep(.448,.81,coat.y)*smoothstep(.256,.33,-coat.z);
        float sleepy=step(.5,-pose);
        float idle=1.-abs(pose);
        float blink=1.-max(sleepy,smoothstep(.973,.999,cos(3.3*time)));
        if(abs(coat.z-2.)<.01)p.y=.476+(p.y-.476)*(.082+.918*blink);
        p.y+=.008*sin(time*3.)*smoothstep(.04,.23,p.y);
        p.y-=face*(.03*sleepy+.165*idle)+.015*face*sin(time*2.);
        p.x+=tail*(.087*sin(time*2.16+tail)+.07*tail);
        p.z+=.046*tail*cos(time*2.);
        p.y-=sleepy*.21*smoothstep(.02,.32,p.y);
        float tilt=face*(.085*sin(time*2.31)+.095*pose);
        p.xy=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*(p.xy-vec2(0.,.421))+vec2(0.,.421);
        p*=smoothstep(.87,1.,build);
        N=normalMatrix*normal;
        fur=coat;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 fur,N;
      void main(){
        vec3 n=normalize(N);
        float light=.69+.28*max(0.,dot(n,normalize(vec3(-.56,.76,.44))));
        vec3 black=vec3(.085,.087,.11),cream=vec3(.99,.96,.88);
        vec3 color;
        if(fur.z>1.5){
          if(fur.z<2.5){
            color=mix(vec3(.79,.86,.37),vec3(.03,.048,.056),1.-smoothstep(.515,.59,length(fur.xy*vec2(1.18,.82))));
            color=mix(color,vec3(1.),1.-smoothstep(.125,.194,length(fur.xy-vec2(-.226,.32))));
          }else color=vec3(1.,.574,.56);
        }else{
          float x=fur.x,y=fur.y,z=fur.z;
          float coatSpot=length((vec2(y,z)-vec2(.425+.04*sin(17.*z),-.156))*vec2(7.9,7.3));
          float spot=length((vec2(y,z)-vec2(.376,.086))*vec2(10.,13.));
          float dark=max(1.-smoothstep(.94,1.,coatSpot),1.-smoothstep(.92,1.,spot));
          if(z<-.258&&y>.405)dark=smoothstep(.405,.458,y);
          if(y>.433&&z>.23){
            float bridge=abs(x+.004)-.019+1.1*(y-.563);
            dark=max(smoothstep(-.002,.003,bridge),smoothstep(.604,.62,y));
          }
          color=mix(cream,black,dark);
        }
        gl_FragColor=vec4(color*light+vec3(.13,.16,.21)*pow(1.-abs(n.z),3.),1.);
      }`
  });
  const cat=new T.Mesh(kittenGeometry(),material);
  const base=new T.Vector3(x,.417,z);
  cat.name='Garden/kitten';cat.layers.set(liveLayer);bed.add(cat);
  cat.userData.hideInGrass=()=>{
    cat.position.copy(base);
    cat.rotation.set(0,Math.PI-.64,0);
    cat.scale.setScalar(compact ? .78 : .52);pose.value=0;
  };
  cat.userData.stage=(parent,rise,awake)=>{
    pose.value=awake?1:-1;
    cat.position.set(awake?-.062:.043,.42+.298*rise,0).applyMatrix4(parent.matrix);
    cat.rotation.set(0,parent.rotation.y+(awake?-.29:.88),0);
    cat.scale.setScalar(parent.scale.x*1.85*Math.max(.001,rise));
  };
  cat.userData.hideInGrass();
}
