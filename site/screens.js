import {language} from './locale.js';
import {workstation} from './desktop.js';
import * as T from 'three';
import {onAir} from './news.js';
import {land} from './assets/land.js';
import {hallScale,rearGalleryZ} from './dimensions.js';

// Panels sit on stand-offs in front of the concrete and gallery rails.
const mounts=[
  ['orbit',-7.95*hallScale+.24,11.34,4.8*hallScale,Math.PI/2,3.07,11.02],
  ['links',0,17.73,rearGalleryZ*hallScale+.49,0,13.02,2.24]
];
const [,x,y,z,,width,height]=mounts[0];
export const pillarScreen={center:new T.Vector3(x,y,z),size:new T.Vector3(.12,height*.5,width*.5)};
const ice='#bef6ff',cyan='#66cee8',blue='#367f9c',amber='#ffc27c';
export function screenProgram(){
  let mode=0,until=0;
  const modes=['live','desktop','terminal'];
  function read(now){
    if(now>=until)mode=0;
    return modes[mode];
  }
  return {read,elapsed:now=>now-until+6,tap(now){
    read(now);
    mode=(mode+1)%modes.length;
    until=now+6;
  }};
}
function drawPanel(kind){
  const tall=kind==='orbit';
  const canvas=document.createElement('canvas');
  const w=tall?480:2304,h=tall?1632:384;
  canvas.width=w/2;canvas.height=h/2;
  const g=canvas.getContext('2d',{alpha:false});
  g.scale(.5,.5);
  const line=(pts,color=blue,weight=2)=>{
    g.beginPath();g.strokeStyle=color;g.lineWidth=weight;
    for(let i=0;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1]);
    g.stroke();
  };
  const ring=(x,y,r,color=cyan,weight=3,squash=1,tilt=0)=>{
    g.beginPath();g.ellipse(x,y,r,r*squash,tilt,0,6.2832);
    g.lineWidth=weight;g.strokeStyle=color;g.stroke();
  };
  const type=(s,x,y,size=23,color=ice,maxWidth=w)=>{
    g.fillStyle=color;g.font='bold '+size+'px Consolas, "Microsoft YaHei", sans-serif';g.fillText(s,x,y,maxWidth);
  };
  const bar=(x,y,width,height,color=cyan)=>{g.fillStyle=color;g.fillRect(x,y,width,height)};
  const label=(x,y)=>{
    for(let i=0;i<34;i++)bar(x+i*8,y,i%5===0?5:2,14+(i%4===0?9:0),i<8?amber:cyan);
  };
  function map(x,y,width,height){
    for(const path of land){
      g.beginPath();
      for(let i=0;i<path.length;i+=2)
        g.lineTo(x+(path[i]/360+.5)*width,y+(.5-path[i+1]/180)*height);
      g.fillStyle='#4cabbf';g.fill();
      g.strokeStyle='#83d7e4';g.lineWidth=1.5;g.stroke();
    }
    for(let j=0;j<=8;j++){
      const xx=x+j*width/8,yy=y+j*height/8;
      line([xx,y,xx,y+height],'#468ea575');
      line([x,yy,x+width,yy],'#468ea575');
    }
    const sites=[[116,40],[37,55],[-74,40],[103,1],[9,0],[151,-34],[-58,-35]];
    const project=([lon,lat])=>[x+(.5+lon/360)*width,y+(.5-lat/180)*height];
    for(const site of sites){
      const [u,v]=project(site),[a,b]=project(sites[0]);
      g.beginPath();g.moveTo(u,v);g.quadraticCurveTo((u+a)*.5,Math.min(v,b)-.19*height,a,b);
      g.strokeStyle='#ecfcffcc';g.lineWidth=2.6;g.stroke();
      ring(u,v,10,amber,3);bar(u-4,v-4,8,8,ice);
    }
  }
  function signal(x,y,width,amplitude){
    const points=[];
    for(let i=0;i<width;i+=2){
      const d=(i%134)-67;
      const v=Math.exp(-d*d*.0016)*Math.sin(.125*d)+.12*Math.sin(i*.047);
      points.push(x+i,y+amplitude*v);
    }
    line(points,ice,4);
    for(let i=0;i<width;i+=12)bar(x+i,y+amplitude+5,7,10+26*Math.sin(i*.0021+1.3)**8,i%60?blue:amber);
  }
  function orbit(x,y,r){
    for(let i=0;i<90;i++){
      const a=i*Math.PI/45;
      line([x+r*Math.cos(a),y+r*Math.sin(a),x+(r+(i%5?5:14))*Math.cos(a),y+(r+(i%5?5:14))*Math.sin(a)],cyan,3);
    }
    ring(x,y,r*.82,blue,3);
    for(const a of [-.71,.62,1.71])ring(x,y,r*.99,ice,3,.31,a);
    ring(x,y,r*.48,cyan,6);
    for(let i=1;i<5;i++){
      ring(x,y,r*.48,cyan,1.7,i*.21,-.24);
      ring(x,y,r*.48,cyan,1.7,i*.21,1.33);
    }
    ring(x-r*.61,y+r*.59,11,amber,8);
    bar(x-5,y-5,10,10,ice);
  }
  function diagram(story,x,y,scale){
    g.save();
    g.translate(x,y);g.scale(scale,scale);
    if(story.diagram==='map')map(-207,-114,414,228);
    if(story.diagram==='orbit')orbit(0,0,149);
    if(story.diagram==='wave'){
      for(let j=-4;j<=4;j++)line([-204,j*31,204,j*31],blue);
      signal(-204,-19,408,101);
    }
    if(story.diagram==='network'){
      const nodes=[[-193,14],[-99,-99],[-76,105],[17,0],[108,-121],[181,-25],[152,100]];
      nodes.forEach(([px,py],i)=>{
        for(const [u,v] of nodes.slice(i+1))if(Math.hypot(px-u,py-v)<233)line([px,py,u,v],cyan,3);
      });
      nodes.forEach(([px,py],i)=>{
        ring(px,py,i===3?28:18,ice,4);
        bar(px-6,py-6,12,12,amber);
      });
    }
    if(story.diagram==='room'){
      for(const side of [-1,1]){
        const dx=side*176;
        line([0,-149,dx,-67,dx,65,0,145,0,5,dx,-67],cyan,5);
        line([0,5,0,-149],blue,3);
        for(let i=1;i<6;i++)line([dx*i/6,5-72*i/6,dx*i/6,145-80*i/6],blue);
      }
      line([-84,53,8,13,115,60,23,103,-84,53],ice,6);
      bar(26,-8,66,47,amber);
    }
    if(story.diagram==='card'){
      for(const side of [-1,1]){
        const dx=side*95;
        line([dx-79,143,dx-79,-121,dx-64,-137,dx-17,-137,dx-17,-73,dx+17,-73,dx+17,-137,
          dx+65,-137,dx+79,-121,dx+79,143,dx-79,143],side<0?'#ff9475':cyan,7);
        for(let i=0;i<13;i++)bar(dx-61+10*i,53,i%3?3:7,46,ice);
        ring(dx,-9,29,ice,5);
      }
    }
    g.restore();
  }
  const gradient=g.createLinearGradient(0,0,w,h);
  gradient.addColorStop(0,'#092431');gradient.addColorStop(.55,'#061a28');gradient.addColorStop(1,'#092837');
  const texture=new T.CanvasTexture(canvas);
  texture.anisotropy=4;
  function paint({channel,story}){
    const serial=String(channel.stories.indexOf(story)+1).padStart(2,'0');
    bar(0,0,w,h,gradient);
    for(let i=24;i<w;i+=48)for(let j=24;j<h;j+=48)bar(i,j,2,2,'#367790');
    bar(18,17,w-36,3,blue);bar(18,17,108,5,ice);bar(w-92,17,74,5,amber);
    bar(18,h-20,w-36,3,blue);
    if(tall){
      type(channel.code,32,99,70);type('N° '+serial,310,97,39,amber);
      type(channel.name,32,165,43,cyan,410);
      bar(32,200,416,3,blue);
      diagram(story,240,450,.96);
      type(story.readout,36,753,65,amber,409);
      type(story.topic,37,826,39,cyan,409);
      story.lines.forEach((s,i)=>type(s,30,965+i*114,92,ice,417));
      bar(33,1139,414,3,blue);
      wrap(story.body,34,1212,12,36,55);
      label(33,1539);
      type('BJ',389,1563,32,cyan);
    }else{
      type(channel.code,43,164,130,ice);
      type(channel.name,47,240,44,cyan,320);label(47,295);
      bar(392,52,3,277,blue);
      type('N° '+serial+'   /   '+story.topic,461,96,48,cyan,1180);
      type(story.headline,455,222,113,ice,1180);
      wrap(story.body,463,289,33,35,46);
      diagram(story,1980,155,.75);
      type(story.readout,1844,344,63,amber,345);
    }
    texture.needsUpdate=true;
  }
  function wrap(body,x,y,columns,size,leading){
    if(language==='en'){
      const width=tall?410:1180;
      const font=tall?24:27;
      g.font='bold '+font+'px Consolas, "Microsoft YaHei", sans-serif';
      let line='';
      for(const word of body.split(' ')){
        const next=line?line+' '+word:word;
        if(g.measureText(next).width<=width){line=next;continue}
        type(line,x,y,font,'#a9d6e0',width);
        line=word;
        y+=tall?44:34;
      }
      type(line,x,y,font,'#a9d6e0',width);
      return;
    }
    for(let i=0;i<body.length;i+=columns){
      type(body.slice(i,i+columns),x,y+leading*(i/columns),size,'#a9d6e0',columns*size);
    }
  }
  let current,paintedLanguage;
  return {texture,update(seconds,mode,elapsed){
    const next=mode==='live'?onAir(kind,seconds):mode==='desktop'?Math.floor(elapsed*10):mode;
    if(next===current&&language===paintedLanguage)return false;
    paintedLanguage=language;
    if(mode==='live')paint(next);
    else{
      workstation(g,w,h,mode==='terminal',elapsed);
      texture.needsUpdate=true;
    }
    current=next;
    return true;
  }};
}

function ledMaterial(map,shared,tall,phase){
  return new T.ShaderMaterial({
    uniforms:{local:{value:0},changed:{value:-1},time:shared.time,build:shared.build,diagram:{value:map},phase:{value:phase},
      matrixSize:{value:new T.Vector2(...(tall?[150,510]:[720,120]))}},
    vertexShader:`
      varying vec2 st;
      varying vec4 clip;
      void main(){st=uv;clip=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=clip;}
    `,
    fragmentShader:`
      varying vec2 st;
      varying vec4 clip;
      uniform sampler2D diagram;
      uniform float time,build,phase,changed,local;
      uniform vec2 matrixSize;
      void main(){
        vec2 cells=st*matrixSize;
        vec3 image=texture2D(diagram,st).rgb;
        float scan=fract(time*.066+phase);
        float distanceToScan=abs(st.y-scan);
        float glow=exp(-distanceToScan*14.);
        float pixel=1.-smoothstep(.32,.55,length(fract(cells)-.5));
        float resolved=1.-smoothstep(.3,1.1,max(fwidth(cells.x),fwidth(cells.y)));
        float intensity=mix(.88,.58+.53*pixel,resolved);
        float pulse=1.+.04*cos(time*1.1+st.x*23.+phase)+.14*glow;
        float reveal=1.9*(time-changed)-(1.-st.y);
        image*=intensity*pulse*mix(.28,1.,smoothstep(-.15,.06,reveal));
        image+=vec3(.08,.17,.21)*(1.-smoothstep(.01,.055,abs(reveal)));
        image+=vec3(.018,.044,.069)*glow;
        image+=vec3(.06,.13,.16)*(1.-smoothstep(.0,.006,distanceToScan));
        vec2 ndc=clip.xy/clip.w;
        float reserve=smoothstep(.28,.91,length(ndc*vec2(1.26,.94)));
        float label=1.-smoothstep(.42,1.,length((ndc-vec2(.55,.32))*vec2(3.4,3.1)));
        float brightness=mix((.18+.34*reserve)*(1.-.74*label),.91,local);
        vec3 muted=mix(image,vec3(dot(image,vec3(.21,.72,.07))),.37*(1.-local));
        vec2 tag=(st-vec2(.87,.93))*matrixSize;
        float dots=1.-smoothstep(3.,5.,length(vec2(abs(tag.x)-6.5,tag.y)));
        muted+=mix(vec3(.23,.73,1.),vec3(1.,.39,.13),step(0.,tag.x))*dots*(1.-local);
        gl_FragColor=vec4((vec3(.024,.035,.05)+brightness*muted)*smoothstep(.21,.97,build),1.);
      }`
  });
}

export function mountScreens(scene,shared,guard){
  const steel=new T.MeshBasicMaterial({color:0x1e2c36});
  const trim=new T.MeshBasicMaterial({color:0x52606b});
  const frame=new T.MeshBasicMaterial({color:0x080f18});
  const updates=[];
  mounts.forEach(([kind,x,y,z,yaw,w,h],i)=>{
    const panel=new T.Group();
    panel.name='LED/'+kind;
    panel.position.set(x,y,z);panel.rotation.y=yaw;
    function box(dx,dy,dz,width,height,depth,mat){
      const obj=new T.Mesh(new T.BoxGeometry(width,height,depth),mat);
      obj.position.set(dx,dy,dz);panel.add(obj);
    }
    box(0,0,-.08,w+.25,h+.25,.21,frame);
    for(const side of [-1,1]){
      box(side*(w*.5+.094),0,.012,.05,h+.24,.045,steel);
      box(0,side*(h*.5+.078),.018,w+.17,.032,.037,trim);
      for(const dy of [-1,0,1])box(side*w*.43,h*.41*dy,-.245,.17,.36,.33,steel);
    }
    const program=screenProgram();
    const feed=typeof document==='undefined'?null:drawPanel(kind);
    const material=ledMaterial(feed?.texture??null,shared,h>w,.21*i);
    if(feed)updates.push((seconds,reduced)=>{
      const mode=program.read(seconds);
      material.uniforms.local.value=mode==='live'?0:1;
      if(feed.update(seconds,mode,reduced?4:program.elapsed(seconds))&&mode!=='desktop')
          material.uniforms.changed.value=shared.time.value;
      if(reduced)material.uniforms.changed.value=-1;
    });
    const display=new T.Mesh(new T.PlaneGeometry(w,h),material);
    display.name='LED/display';
    display.userData.program=program;
    display.position.z=.028;panel.add(display);
    scene.add(panel);guard.register(panel);
  });
  return (seconds,reduced)=>{for(const update of updates)update(seconds,reduced)};
}
