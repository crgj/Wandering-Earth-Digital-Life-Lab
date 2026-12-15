import {mountHoist} from './hoist.js';
import {hiddenKitten} from './kitten.js';
import {interactions} from './interactions.js';
import {addStaff,loadCrew} from './staff.js';
import {architectureLayer} from './room-renderer.js';
import {mountScreens} from './screens.js';
import {span,rise,galleryY,galleryInset,rearGalleryZ,floors,roofY,hallScale,headLift,jetY,basinY,treeScale} from './dimensions.js';
import * as T from 'three';
import {architectureMaterial,createFloor,stoneTile} from './surface.js';
import {atmosphere} from './atmosphere.js';
import {sightline} from './occlusion.js';
import {plantGarden,growLight} from './garden.js';

const steel=[1,1],black=[1,.32],silver=[1,1.64],glass=[2,.28],ice=[3,1.3],warm=[4,1.24];
const concrete=(power=0,base=0)=>[0,power,base];

const plaqueRatios={idlc:531/1024,'550w':333/1025,quantum:448/1025};

export async function loadAtriumAssets(){
  const loader=new T.TextureLoader();
  const textures=Object.keys(plaqueRatios).map(async id=>[id,await loader.loadAsync('assets/'+id+'.svg')]);
  const [rig,marks]=await Promise.all([loadCrew(),Promise.all(textures)]);
  return {rig,marks:Object.fromEntries(marks)};
}

export function buildAtrium(scene,projection={},{rig,marks,compact,discover}={}){
  const shared={slitAge:{value:10},slits:{value:new T.Vector4(0,0,0,-10)},touch:{value:new T.Vector4(0,0,0,10)},gravityAge:{value:-1},fieldMix:{value:1},fieldYaw:{value:0},grain:{value:stoneTile()},time:{value:0},build:{value:0},
    breeze:{value:new T.Vector4(5,5,0,0)},ripple:{value:new T.Vector3(0,0,-20)},...projection};
  const shapes=[],lines=[],lights=[];
  const cube=new T.BoxGeometry();
  const outlineEdges=new T.EdgesGeometry(cube).attributes.position.array;
  const transform=new T.Matrix4(),pigment=new T.Color();
  const material=architectureMaterial(shared),guard=sightline();
  const wireMaterial=new T.LineBasicMaterial({color:0x9acfe7,transparent:true,depthWrite:false,depthTest:false});
  let architectural=true;
  function box(x,y,z,w,h,d,finish=steel,outline=true){
    shapes.push({x,y,z,w,h,d,finish});
    if(outline)for(let i=0;i<outlineEdges.length;i+=3){
      lines.push(x+w*outlineEdges[i],y+h*outlineEdges[i+1],z+d*outlineEdges[i+2]);
    }
  }
  // Batch each pier, service deck or island as one independently hidden unit.
  function batch(fixed=false){
    const unit=new T.Group();
    const solid=new T.InstancedMesh(cube,material,shapes.length);
    shapes.forEach(({x,y,z,w,h,d,finish},i)=>{
      solid.setMatrixAt(i,transform.makeScale(w,h,d).setPosition(x,y,z));
      solid.setColorAt(i,pigment.setRGB(finish[0],finish[1],finish[2]??0));
    });
    shapes.length=0;
    solid.layers.enable(architectureLayer);
    unit.add(solid);
    if(lines.length){
      const edges=new T.BufferGeometry();
      edges.setAttribute('position',new T.Float32BufferAttribute(lines,3));
      lines.length=0;
      const wire=new T.LineSegments(edges,wireMaterial);
      wire.renderOrder=8;unit.add(wire);
    }
    if(architectural)unit.scale.set(hallScale,1,hallScale);
    scene.add(unit);
    if(!fixed)guard.register(unit);
    return unit;
  }
  function glow(x,y,z,w,h,type=0,opacity=.4){
    const scale=architectural?hallScale:1;
    lights.push([x*scale,y,z*scale,w*scale,h*scale,type,opacity]);
  }
  function plaque(group,id,width,x,y,z,angle,tint){
    if(!marks)return;
    const ratio=plaqueRatios[id],mark=marks[id];
    const label=new T.Mesh(new T.PlaneGeometry(width,width*ratio),new T.ShaderMaterial({
      uniforms:{mark:{value:mark},build:shared.build,tint:{value:new T.Vector3(...tint)}},
      transparent:true,depthWrite:false,
      vertexShader:`varying vec2 v;
        void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform sampler2D mark;uniform vec3 tint;uniform float build;varying vec2 v;
        void main(){gl_FragColor=vec4(tint,texture2D(mark,v).a*build);}`
    }));
    label.position.set(x,y,z);label.rotation.y=angle;
    label.scale.y=group.scale.x/group.scale.y;
    group.add(label);
  }

  // The 48 × 54 plan is scaled in XZ only. Each span of the upper galleries can cull
  // independently, including the balustrade and its recessed floor lights.
  const galleries=[],top=roofY-.34;
  const signs=new Map();
  function levelSign(parent,level,x,z,side){
    if(typeof document==='undefined')return;
    if(!signs.has(level)){
      const board=document.createElement('canvas');board.width=384;board.height=192;
      const pen=board.getContext('2d');
      pen.fillStyle='#d0dce5';pen.font='bold 130px Consolas, monospace';
      pen.fillText(('0'+level).slice(-2),14,145);
      pen.fillStyle='#b5c5c9';pen.font='28px Consolas, monospace';
      pen.fillText('ATRIUM',199,86);
      pen.fillStyle='#e7bd81';pen.fillRect(203,110,130,5);
      const map=new T.CanvasTexture(board);map.colorSpace=T.SRGBColorSpace;
      signs.set(level,new T.MeshBasicMaterial({map,transparent:true,opacity:.65,depthWrite:false}));
    }
    const plate=new T.Mesh(new T.PlaneGeometry(1.54,.77),signs.get(level));
    plate.position.set(x,(level-1)*galleryY+1.95,z);
    plate.rotation.y=-side*Math.PI*.5;
    parent.add(plate);
  }
  function gallery(x,z,side,length){
    for(let level=2;level<=floors;level++){
      const y=(level-1)*galleryY;
      const lateral=side!==0;
      function piece(u,y,v,w,h,d,finish,outline=true){
        if(lateral)box(x+side*v,y,z+u,d,h,w,finish,outline);
        else box(x+u,y,z-v,w,h,d,finish,outline);
      }
      piece(0,y-.36,5.8,length,.72,11.6,concrete(.25,y-.72));
      piece(0,y-.78,.82,length,.22,1.82,black);
      piece(0,y-.51,-.04,length,.135,.08,steel);
      piece(0,y-.13,-.07,length,.092,.14,black);
      piece(0,y+.97,0,length,.067,.075,silver);
      for(let i=0;i<3;i++)piece(0,y+.21+i*.235,0,length,.024,.045,steel,false);
      for(let i=0;i<6;i++){
        const span=length/6,u=-length/2+(i+.5)*span;
        piece(u-span/2,y+.5,0,.05,1.05,.082,steel,false);
        piece(u,y-.135,-.154,span-.09,.034,.025,[4,1.25],false);
        piece(u,y-.53,-.09,span*.72,.021,.04,[3,.61],false);
        // A back-lit succession of observation bays above the cantilever.
        piece(u,y+1.87,4.14,span-.065,3.69,.09,[2,.75]);
        piece(u-span/2,y+1.88,4.1,.085,3.74,.22,black,false);
        piece(u,y+3.37,4.,span-.16,.054,.07,[3,.94],false);
        piece(u,y+.11,4.,span-.15,.068,.065,[4,.52],false);
      }
      if(level===floors)piece(0,roofY-1.63,4.36,length,3.16,.87,concrete(.87,y+3.34));
      if(level===4||level===6){
        piece(0,y-.96,.62,length,.2,1.58,steel);
        piece(0,y-.994,-.196,length-.26,.037,.042,[3,.63],false);
      }
      if((side&&z===0)||(!side&&x===0)){
        piece(-2.29,y+1.97,3.91,1.85,3.94,.33,black);
      }
      const group=batch();
      if((side&&z===0)||(!side&&x===0)){
        levelSign(group,level,x+(side?side*3.73:-2.29),z+(side?-2.29:-3.73),side);
      }
      galleries.push({group,y,bounds:new T.Box3().setFromObject(group)});
    }
  }
  for(const side of [-1,1]){
    for(let i=0;i<4;i++)gallery(side*galleryInset,-9+9*i,side,9);
    box(side*24,roofY/2,-4.5,.96,roofY,54,concrete(1.05));
    batch();
    for(const z of [-24,-15,-6,3,12,21]){
      const x=side*14.13;
      box(x,(top+.46)/2,z,3.04,top-.46,3.32,concrete(1.4,.48));
      box(x,.25,z,3.33,.5,3.65,black);
      box(x,.512,z+1.71,2.84,.045,.125,warm);
      box(x-side*1.6,.514,z,.096,.041,2.98,warm);
      box(x,3.51,z,3.37,.39,3.69,black);
      batch();
      glow(x,.63,z+1.93,4.3,2.1,1,.57);
      glow(x-side*1.7,.59,z,3.4,1.86,1,.49);
    }
    for(let i=0;i<7;i++){
      const x=side*(13.3+i*.46);
      box(x,.102*(i+1),-.65,5.52,.204*(i+1),8.6,concrete(.34,i*.204));
      box(x-side*2.78,i*.204+.137,-.65,.036,.025,8.53,[4,.93]);
      box(x-side*2.79,i*.204+.189,-.65,.07,.041,8.61,black);
    }
    batch();
  }
  for(let i=0;i<5;i++)gallery((i-2)*9,rearGalleryZ,0,9);
  box(0,roofY/2,-31,48,roofY,1,concrete(.82));
  for(let i=-12;i<=12;i++){
    box(i*1.85,top/2,-30.36,1.73,top,.15,glass);
    box(i*1.85+.9,top/2,-30.25,.09,top,.2,black,false);
  }
  batch();
  for(let i=-12;i<=12;i++)box(i*1.96,roofY-.58,-4.5,.29,.73,54,black);
  for(let i=-15;i<=11;i++)box(0,roofY-.92,i*2,48,.18,.21,steel);
  box(0,roofY,-4.5,48,.35,54,[3,.84]);
  batch(true);

  // Close the return wall behind the entrance, including the deep
  // service bays beyond the last two spans of the side galleries.
  box(0,roofY/2,22.48,48,roofY,.62,concrete(.78));
  for(let i=-6;i<=6;i++){
    box(i*3.68,top*.5,22.07,.31,top,.51,steel);
    for(let j=1;j<floors;j++){
      const y=j*galleryY;
      box(i*3.68+1.84,y,22,3.59,.24,.61,black,false);
      box(i*3.68+1.84,y+.19,21.76,3.43,.041,.17,[4,.48],false);
    }
  }
  batch(true);

  // The recessed great piers and stepped plinths frame the display bay.
  for(const [x,z,w,d] of [[-9.42,4.8,2.94,3.14],[8.4,-6.8,3.46,3.96],
      [-11.85,-6.64,3.15,3.33],[-7.72,-16.45,4.68,3.86],[1.43,-16,3.13,4.12]]){
    box(x,(top+.63)/2,z,w,top-.63,d,concrete(1.63,.63));
    box(x,.36,z,w+.28,.68,d+.28,concrete(.38,0));
    for(const s of [-1,1]){
      box(x,.704,z+s*(d/2+.064),w-.19,.036,.061,warm);
      box(x+s*(w/2+.07),.704,z,.074,.032,d-.3,warm);
      box(x+s*(w/2-.074),(top+.63)/2,z+d/2+.017,.028,top-.63,.044,black);
      box(x+w/2+.014,(top+.63)/2,z+s*(d/2-.076),.035,top-.63,.024,black);
      // Recessed channels with paired supply pipes and service clamps.
      const lateral=x<0;
      const edge=(lateral?d:w)*.5-.16;
      const mount=(lateral?w:d)*.5;
      function duct(offset,y,depth,width,height,thickness,finish){
        if(lateral)box(x+mount+depth,y,z+s*(edge+offset),thickness,height,width,finish,false);
        else box(x+s*(edge+offset),y,z+mount+depth,width,height,thickness,finish,false);
      }
      duct(0,13.53,.015,.152,25.25,.03,black);
      for(const sign of [-1,1])duct(sign*.034,13.53,.047,.027,25.25,.037,steel);
      for(let j=0;j<12;j++){
        const y=1.2+j*galleryY*.5;
        duct(0,y,.07,.167,.115,.055,silver);
        if(j%2===0)duct(0,y+.19,.071,.046,.17,.032,[4,.79]);
      }
    }
    glow(x,.86,z+d/2+.19,w*1.72,2.11,1,.62);
    box(x,roofY-1.56,z,w+.46,.31,d+.48,steel);
    box(x,roofY-1.98,z,w+.23,.55,d+.21,concrete());
    const pillar=batch();
    if(x===-11.85)plaque(pillar,'idlc',2.36,x+w/2+.022,6.72,z,Math.PI/2,[.44,.69,.97]);
    if(x===8.4){
      plaque(pillar,'quantum',2.36,x,3.27,z+d/2+.022,0,[.56,.56,.54]);
      const mount=new T.Group();
      mount.name='IQC/slits';
      mount.position.set(x,5.46,z+d/2+.009);
      const light=new T.ShaderMaterial({
        transparent:true,depthWrite:false,
        uniforms:{time:shared.time,build:shared.build},
        vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:`varying vec2 st;uniform float time,build;
          void main(){
            vec2 d=abs(st-.5);
            float glass=1.-smoothstep(.023,.049,d.x);
            float bevel=1.-smoothstep(.056,.098,d.x);
            float ends=1.-smoothstep(.325,.345,d.y);
            float spill=.17*exp(-8.*d.x)*(1.-smoothstep(.28,.48,d.y));
            vec3 core=vec3(.94,.91,.79)*(.91+.032*sin(time*1.42));
            vec3 frame=mix(vec3(.058,.063,.066),vec3(.29,.302,.31),smoothstep(.048,.083,d.x));
            vec3 lamp=mix(frame,core,glass*(1.-smoothstep(.285,.323,d.y)));
            float trim=bevel*ends;
            gl_FragColor=vec4(mix(core,lamp,trim),smoothstep(.82,1.,build)*max(trim,spill));
          }`
      });
      const rails=new T.PlaneGeometry(.46,1.53);
      for(const side of [-1,1]){
        const lamp=new T.Mesh(rails,light);
        lamp.position.x=side*.43/hallScale;mount.add(lamp);
      }
      pillar.add(mount);
    }
    if(x===1.43)plaque(pillar,'idlc',2.43,x,6.71,z+d/2+.022,0,[.44,.69,.97]);
  }
  for(const side of [-1,1]){
    for(let i=0;i<4;i++){
      const x=side<0?-9.42:8.4,z=side<0?4.8:-6.8;
      const width=5.96-i*.51;
      box(x,.078*(i+1),z,width,.156*(i+1),width,concrete(.92,i*.156));
      box(x,.156*(i+1),z,width+.04,.026,width+.04,black);
    }
    batch();
  }
  architectural=false;
  const upper=(x,y,z,...args)=>box(x,y+headLift,z,...args);
  // Flush square catch basin and inset lip. The overhead block is mounted
  // on tension rods and has an actual lattice of individually lit nozzles.
  box(0,.055,0,3.86,.11,3.86,black);
  box(0,.122,0,3.75,.042,3.75,silver);
  box(0,.164,0,3.65,.063,3.65,black);
  box(0,.203,0,3.26,.014,3.26,[2,.22]);
  upper(0,5.76,0,3.52,.87,3.52,concrete(.16,jetY+.29));
  for(const s of [-1,1]){
    upper(1.69*s,5.81,0,.075,.95,3.56,black);
    upper(0,5.81,1.69*s,3.56,.95,.075,black);
    for(let i=0;i<10;i++){
      upper(s*1.774,5.66,-1.48+.066*i,.046,.38,.036,black,false);
      upper(-1.48+.066*i,5.66,s*1.774,.036,.38,.046,black,false);
    }
    upper(0,5.415,1.77*s,3.39,.026,.025,silver);
    upper(1.77*s,5.415,0,.025,.026,3.39,silver);
  }
  upper(0,5.351,0,3.54,.084,3.54,black);
  upper(0,5.302,0,3.46,.031,3.46,silver);
  upper(0,5.265,0,3.44,.054,3.44,black);
  for(const s of [-1,1]){
    box(1.716*s,.221,0,.169,.053,3.59,steel);
    box(0,.221,1.716*s,3.25,.053,.169,steel);
    box(1.622*s,.224,0,.016,.025,3.24,[3,.56]);
    box(0,.224,1.622*s,3.24,.025,.016,[3,.56]);
    upper(1.63*s,5.205,0,.17,.105,3.43,steel);
    upper(0,5.205,1.63*s,3.1,.105,.17,steel);
    upper(1.535*s,5.205,0,.017,.021,3.07,[3,.84]);
    upper(0,5.205,1.535*s,3.07,.021,.017,[3,.84]);
    for(const d of [-1,1]){
      const base=headLift+6.08;
      box(1.48*s,(base+top/rise)*.5,1.48*d,.132,top/rise-base,.132,black);
      upper(1.48*s,6.52,1.48*d,.224,.65,.224,steel);
      for(const y of [basinY+.46,jetY-.46])
        box(1.47*s,y/rise,1.47*d,.008,.92/rise,.008,[3,.69],false);
    }
  }
  for(let i=-14;i<=14;i++){
    for(let j=-14;j<=14;j++){
      const power=.23+.77*Math.exp(-.0057*(i*i+j*j));
      upper(i*.104,5.225,j*.104,.055,.043,.055,[3,power],false);
    }
  }
  for(const s of [-1,1]){
    // Power and cooling risers bridge the unlit span above level four.
    const beam=(roofY-.92)/rise;
    const shoulder=headLift+6.21;
    const run=beam-shoulder;
    for(const t of [-1,1]){
      box(1.348*s,shoulder+run/2,1.335*t,.042,run,.045,silver);
      box(1.516*s,shoulder+run/2,1.551*t,.016,run,.012,[3,.59],false);
      box(1.43*s,shoulder+run/2,1.29*t,.087,run,.087,black);
    }
    for(let i=1;i<=2;i++){
      const y=shoulder+run*i/3;
      box(s*1.48,y,0,.204,.144,3.21,steel);
      box(0,y,s*1.48,3.21,.144,.204,steel);
      box(0,y-.044,s*1.586,2.73,.015,.012,[4,.7]);
      box(s*1.586,y-.044,0,.012,.015,2.73,[4,.7]);
    }
    box(s*1.48,beam,0,.25,.42,14.9,black);
    box(0,beam,s*1.48,14.9,.42,.25,black);
    box(0,beam-.22,s*1.48,3.36,.054,.14,steel);
  }
  // Four service faces. Recessed emitter cassettes share the same rail
  // spacing with the collectors, leaving the full projection volume open.
  for(const s of [-1,1])for(const lateral of [false,true]){
    function rail(u,y,v,w,h,d,finish,outline=false){
      if(y>5)y+=headLift;
      if(lateral)box(v*s,y,u,d,h,w,finish,outline);
      else box(u,y,v*s,w,h,d,finish,outline);
    }
    rail(0,5.94,1.767,3.48,.065,.052,black,true);
    rail(0,5.97,1.802,3.51,.012,.025,silver);
    for(const t of [-1,1]){
      rail(1.591*t,5.68,1.802,.089,.63,.093,steel,true);
      rail(1.591*t,5.72,1.855,.018,.36,.019,[3,.96]);
      rail(1.591*t,5.476,1.855,.042,.037,.012,[5,1.45]);
      rail(1.587*t,.136,1.922,.43,.061,.036,steel,true);
      rail(1.587*t,.137,1.943,.275,.021,.022,[4,1.52]);
    }
    for(let i=-4;i<=4;i++){
      const u=i*.37;
      rail(u,5.26,1.743,.349,.164,.089,black,true);
      rail(u,5.239,1.79,.317,.023,.018,steel);
      rail(u,5.197,1.792,.26,.015,.016,[3,i%3===0?1.58:.69]);
      rail(u,.183,1.828,.331,.091,.036,steel);
      rail(u,.181,1.851,.276,.037,.019,black);
      rail(u,.18,1.862,.164,.011,.015,[3,.96]);
      for(let j=-2;j<=2;j++){
        rail(u+j*.051,5.292,1.794,.016,.038,.023,j===-2&&i%2===0?[4,1.42]:silver);
        rail(u+j*.058,.251,1.707,.013,.009,.124,black);
      }
    }
  }
  upper(.85,5.683,1.769,.089,.06,.028,[5,1.14]);
  const projector=batch(true);
  projector.userData.target='injector';
  projector.scale.set(span,rise,span);
  plaque(projector,'550w',.88,.19,5.72+headLift,1.773,0,[.74,.74,.7]);
  glow(.85*span,(5.683+headLift)*rise,1.8*span,1.5,1.26,1,.53);
  glow(0,jetY-.62,0,11.55,5.29,0,.38);
  glow(0,basinY+.29,0,10.26,2.19,0,.49);
  glow(0,basinY+.13,0,7.78,.58,0,.31);

  const beds=[
    [-8.08,.17,3.44,3.81,6.65], [7.57,-.48,2.93,4.32,0],
    [-8.45,-10.17,2.44,3.8,0],[4.65,-10.65,2.24,5.6,0],
    [-6.02,9.23,2.51,2.03,0],[10.67,4.11,2.56,3.32,0]
  ];
  beds.forEach(([x,z,w,d,h],index)=>{
    x*=hallScale;z*=hallScale;
    w*=1.26;d*=1.26;h*=treeScale;
    box(x,.135,z,w,.27,d,black);
    box(x,.327,z,w+.08,.13,d+.08,concrete(.31,.23));
    box(x,.408,z,w-.095,.033,d-.095,black);
    for(const s of [-1,1]){
      box(x+s*w*.5,.219,z,.034,.028,d,[4,1.06]);
      box(x,.219,z+s*d*.5,w,.028,.034,[4,1.06]);
    }
    const planter=batch(true);
    planter.userData.target='grass';
    plantGarden(planter,shared,x,z,w,d,h,index,guard);
    if(index===1)hiddenKitten(planter,shared,x-Math.sign(x)*w*.23,z+d*.29,compact);
    if(h>0){
      growLight(scene,shared,x,z,guard);
      for(const side of [-1,1]){
        const origin=new T.Vector3(x+side*.91,.54,z-side*.74);
        const direction=new T.Vector3(x,2.39,z).sub(origin).normalize();
        const mount=new T.Group();
        mount.position.copy(origin);
        mount.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction);
        const lamp=(radius,depth,y,color)=>{
          const head=new T.Mesh(new T.CylinderGeometry(radius,radius,depth,24),new T.MeshBasicMaterial({color}));
          head.position.y=y;mount.add(head);
        };
        lamp(.14,.22,0,0x1b2024);
        lamp(.147,.022,.091,0x79776b);
        lamp(.11,.014,.113,0xffedc0);
        planter.add(mount);
        glow(origin.x,.68,origin.z,1.23,.81,1,.91);
      }
    }
    guard.register(planter,.16);
  });
  const floor=createFloor(shared,compact);
  const updateScreens=mountScreens(scene,shared,guard);
  scene.add(floor);
  atmosphere(scene,shared,lights);
  const staff=addStaff(scene,shared,guard,galleries,rig);
  const hoist=mountHoist(scene);
  const events=interactions(scene,shared,discover,hoist);
  function update(time,build,camera,breeze,ripple,field=1,yaw=0,broadcast){
    shared.fieldMix.value=field;
    shared.fieldYaw.value=yaw;
    if(breeze)shared.breeze.value.copy(breeze);
    if(ripple)shared.ripple.value.copy(ripple);
    shared.time.value=time;
    updateScreens(broadcast?.seconds??time,broadcast?.reduced);
    shared.build.value=build;
    wireMaterial.visible=build<.997;
    wireMaterial.opacity=(1-build)*.31;
    guard.update(camera.position);
    const seconds=broadcast?.seconds??time;
    staff(time,camera,seconds,hoist.update(seconds,build));
    return events.update(seconds,camera);
  }
  update.tap=events.tap;
  update.isFalling=events.isFalling;
  return update;
}
