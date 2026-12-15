import {fringeTable} from './physics.js';
import {reactionSeconds} from './dimensions.js';
import {pillarScreen} from './screens.js';
import {brdfGLSL,environmentGLSL} from './pbr.js';
import * as T from 'three';
import {Reflector} from './vendor/Reflector.js';

// Seamless octave noise. The channels hold casting grain, mineral clouds,
// run-off streaks and surface roughness. All materials share a single tile.
export function stoneTile(){
  const size=512, pixels=new Uint8Array(size*size*4);
  let seed=3818;
  function rnd(){ seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296 }
  function field(w,h=w){
    const map=Float32Array.from({length:w*h},rnd);
    return (x,y)=>{
      x=x*w/size; y=y*h/size;
      const i=x|0,j=y|0,u=x-i,v=y-j,ii=(i+1)%w,jj=(j+1)%h;
      return (map[j*w+i]*(1-u)+map[j*w+ii]*u)*(1-v)+(map[jj*w+i]*(1-u)+map[jj*w+ii]*u)*v;
    };
  }
  const f=[4,8,16,32,64,128,256].map(n=>field(n)),a=field(128,5),b=field(32,3),c=field(256,38);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const k=4*(y*size+x);
    let v=0;
    for(let i=0;i<f.length;i++) v+=f[i](x,y)*(1-i*.095);
    pixels[k]=Math.min(255,Math.max(0,126+(v-2.5)*89));
    pixels[k+1]=98*f[0](x,y)+86*f[1](x,y)+71*f[2](x,y);
    pixels[k+2]=a(x,y)*82+b(x,y)*111+c(x,y)*62;
    pixels[k+3]=rnd()*255;
  }
  const map=new T.DataTexture(pixels,size,size);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

export const revealGLSL=`
  uniform float build;
  float constructed(vec3 pt){
    float progress=build*1.62-.014*length(pt.xz)-.014*abs(pt.y-8.85);
    return smoothstep(0.,.22,progress);
  }
`;
export function architectureMaterial(shared){
  const fringe=new T.DataTexture(Uint8Array.from(fringeTable),fringeTable.length,1,T.RedFormat);
  fringe.wrapS=T.RepeatWrapping;
  fringe.magFilter=fringe.minFilter=T.LinearFilter;
  fringe.needsUpdate=true;
  return new T.ShaderMaterial({
    uniforms:{...shared,fringe:{value:fringe},panelCenter:{value:pillarScreen.center},panelExtent:{value:pillarScreen.size}},
    vertexShader:`
    varying vec4 faceDistance;
    varying vec3 p,n,m;
    void main(){
      // All building pieces are axis-aligned. Retain their physical edge
      // distances even when the containing gallery is scaled non-uniformly.
      vec4 pt=instanceMatrix*vec4(position,1.);
      p=(modelMatrix*pt).xyz;n=normal;m=instanceColor;
      vec3 size=vec3(modelMatrix[0].x,modelMatrix[1].y,modelMatrix[2].z)*
                vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
      vec2 extent=vec2(abs(n.x)>.5?size.z:size.x,abs(n.y)>.5?size.z:size.y);
      faceDistance=vec4(uv*extent,(1.-uv)*extent);
      gl_Position=projectionMatrix*modelViewMatrix*pt;
    }`,
    fragmentShader:`
    varying vec3 p,n,m;
    varying vec4 faceDistance;
    uniform sampler2D grain;
    uniform vec3 panelCenter,panelExtent;
    uniform vec4 touch,slits;
    uniform float slitAge;
    uniform sampler2D fringe;
    uniform float time;
    ${revealGLSL}
    ${brdfGLSL}
    ${environmentGLSL}
    float sq(float v){return v*v;}
    float line(float coord,float width){
      float a=max(fwidth(coord),.0001);
      return (1.-smoothstep(width-a,width+a,abs(fract(coord+.5)-.5)))*min(1.,2.*width/a);
    }
    void main(){
      vec3 N=normalize(n),E=normalize(cameraPosition-p);
      vec2 uv=abs(N.y)>.6?p.xz:vec2(abs(N.x)>.6?p.z:p.x,p.y);
      vec4 t=texture2D(grain,uv*.32);
      vec4 fine=texture2D(grain,uv*1.25);
      vec4 macro=texture2D(grain,uv*vec2(.081,.054));
      vec4 fibre=texture2D(grain,uv*vec2(.23,2.71));
      vec4 aggregate=texture2D(grain,uv*vec2(.59,.77)+t.gb*.034);
      vec2 border=min(faceDistance.xy,faceDistance.zw);
      float edge=min(border.x,border.y);
      float r=length(p.xz);
      float depth=distance(cameraPosition,p);
      float fog=1.-exp(-.012*max(depth-10.,0.));
      vec2 opening=vec2(p.x+.63*p.y,p.z-.29*p.y);
      float sun=exp(-sq((opening.x+1.6)/7.62)-sq((p.z+7.)/14.4));
      float slats=(1.-.92*line(opening.x/3.038,.088))*(1.-.84*line(opening.y/3.1,.076));
      float direct=sun*(.11+.89*slats)*smoothstep(.15,5.,p.y);
      float castStone=1.-step(.5,m.x),alloy=step(.5,m.x)*(1.-step(1.5,m.x));
      vec2 form=(uv+.011*(aggregate.rg-.5))/vec2(1.54,2.26);
      vec2 tie=abs(fract(form*2.)-.5)*vec2(.77,1.13);
      float holeDist=length(tie),aa=.45*max(fwidth(holeDist),.001);
      float holes=1.-smoothstep(.016-aa,.034+aa,holeDist);
      float ring=1.-smoothstep(.003,.009+aa,abs(holeDist-.042));
      float seam=max(line(form.x,.0051),line(form.y,.0036));
      float lip=max(line(form.x+.007,.0021),line(form.y+.005,.0018));
      float drip=clamp(.94-1.41*macro.b,0.,1.)*(.64+.67*t.z);
      float pore=1.-smoothstep(.065,.22,fine.r*.58+fine.a*.42);
      float chips=smoothstep(.52,.86,aggregate.r+.22*fine.a);
      float erosion=1.-smoothstep(.006,.047+.041*chips,edge);
      float chalk=smoothstep(.53,.8,macro.r+.21*t.g);
      float streak=drip*(.6+.8*aggregate.b)*smoothstep(.15,.53,1.-fract(form.y));
      float crust=clamp(.54*t.r+.32*fine.r+.28*macro.g+.24*fine.a+.27*aggregate.r
        -.27*drip-.17*streak-.26*pore+.16*erosion*chips,.14,1.61);
      float bevel=1.-smoothstep(0.,.017,edge);
      float scratch=smoothstep(.67,.88,fibre.a*.4+fibre.r*.6);
      float height=(.037*crust-.033*holes+.011*ring-.021*seam+.009*lip-.025*erosion*(.49+chips))*castStone
                  +(.0024*fibre.b+.002*fibre.r-.009*bevel-.0014*scratch)*alloy+.001*t.g;
      vec3 B=reliefNormal(p,N,height);
      float rough=castStone>.5?clamp(.53+.27*t.g+.24*fine.a-.21*drip-.17*streak+.17*erosion,.29,.96):
                  alloy>.5?clamp(.17+.29*fibre.r+.093*t.g-.11*bevel+.22*scratch,.14,.61):.134+.065*macro.b;
      vec3 reflection=atriumReflection(p,reflect(-E,B),rough);
      float nv=clamp(dot(B,E),0.,1.);
      float baseDistance=max(0.,p.y-m.z);
      float lamp=exp(-.62*baseDistance)*(.73+.27*max(0.,N.z))*m.y;
      float cone=abs(fract(uv.x*.431)-.5);
      float lightCut=1.-.84*smoothstep(.02,.25+.085*baseDistance,cone);
      vec3 col;
      if(m.x<.5){
        vec3 rock=mix(vec3(.225,.207,.175),vec3(.129,.113,.09),drip);
        rock=mix(rock,vec3(.317,.321,.306),chalk*.44);
        rock=mix(rock,vec3(.167,.096,.047),.68*streak);
        float ao=(.39+.61*smoothstep(.0,.22,baseDistance))*(1.-.71*holes-.49*seam+.13*lip);
        vec3 albedo=rock*crust*crust;
        vec3 overhead=normalize(vec3(-.56,.88,.32));
        vec3 grazing=normalize(vec3(-p.x,-max(2.,p.y*2.2),-p.z));
        float skyFill=exp(-sq((opening.x+.8)/19.)-sq((p.z+3.)/25.));
        vec3 light=vec3(.072,.092,.121)*(.65+.35*B.y)
                   +vec3(.25,.36,.48)*(direct+.42*skyFill*(.18+.82*slats));
        vec3 radiance=light*albedo;
        radiance+=evaluateBRDF(B,E,overhead,albedo,0.,rough)*vec3(.82,1.04,1.34)*(.072+direct*2.3);
        radiance+=evaluateBRDF(B,E,grazing,albedo,0.,rough)*vec3(3.88,2.75,1.69)*lamp*lightCut;
        radiance+=albedo*lamp*vec3(3.56,2.16,1.05)*(.26+lightCut);
        radiance+=reflection*fresnelSchlick(vec3(.037),nv)*(.21+.42*drip);
        // Cool spill is tied to the remaining pillar display.
        float panel=length(max(abs(p-panelCenter)-panelExtent,vec3(0.)));
        radiance+=albedo*vec3(.032,.075,.113)*exp(-1.82*panel);
        radiance+=vec3(.006,.014,.024)*exp(-sq((p.y-9.)/9.)-sq((r-9.)/6.));
        col=filmResponse(radiance*max(.065,ao));
      }else if(m.x<1.5){
        vec3 albedo=vec3(.235,.277,.343)*m.y;
        albedo=mix(albedo,vec3(.58,.62,.69),bevel*(.29+.53*scratch));
        float wear=smoothstep(.57,.91,fibre.b+.21*fine.a);
        float metal=.93-.22*wear;
        vec3 F=fresnelSchlick(mix(vec3(.04),albedo,metal),nv);
        vec3 rad=.022*albedo+reflection*F;
        rad+=vec3(.029,.038,.054)*bevel*(.27+.73*(1.-nv));
        rad+=evaluateBRDF(B,E,normalize(vec3(-.35,.74,.43)),albedo,metal,rough)*vec3(.39,.52,.66);
        vec3 projection=normalize(vec3(0.,8.84,0.)-p);
        rad+=evaluateBRDF(B,E,projection,albedo,metal,rough)*vec3(.39,.56,.88)*exp(-.095*r);
        rad+=vec3(.016,.026,.04)*abs(N.y)*exp(-sq((r-3.16)/2.24));
        col=filmResponse(rad*(.76+.38*fibre.r+.35*wear));
      }else if(m.x<2.5){
        vec3 transmittance=vec3(.002,.005,.011)*(.46+.53*t.g+.49*sun);
        vec3 F=fresnelSchlick(vec3(.043),nv);
        col=filmResponse(transmittance*(1.-F)+reflection*F*.64);
      }else{
        col=m.x<3.5?vec3(.83,.9,1.):m.x<4.5?vec3(1.,.793,.58):vec3(1.,.23,.063);
        col*=m.y*(.96+.04*cos(time*2.+p.x*3.));
      }
      vec3 haze=vec3(.125,.171,.218)+vec3(.135,.21,.25)*sun;
      col=mix(col,haze,fog);
      col*=1.-.19*smoothstep(6.,10.,r)*(1.-.55*sun);
      col+=vec3(.055,.121,.155)*exp(-.58*abs(p.y-.7))*smoothstep(6.,15.,depth);
      if(r<5.61&&p.y<.68&&m.x>2.6){
        col+=vec3(.29,.16,.04)*(.5+.5*sin(2.4*time+p.x))*(1.-smoothstep(.38,.84,abs(abs(p.x)-1.43)));
      }
      // Intersect the expanding probe with the real walls and neighbouring
      // rails, so corners, recesses and levels light up in world space.
      if(touch.w<${reactionSeconds}){
        float elapsed=touch.w;
        float delta=length(p-touch.xyz);
        float radius=elapsed*(5.4-1.23*elapsed);
        float wave=abs(delta-radius);
        float crosshair=abs(delta-.24);
        float tail=max(0.,radius-delta);
        float fade=(1.-smoothstep(.06,${reactionSeconds},elapsed));
        vec2 tile=abs(fract(uv*2.)-.5);
        float cell=smoothstep(.46,.498,max(tile.x,tile.y));
        float node=smoothstep(.39,.48,min(tile.x,tile.y));
        float trace=exp(-wave*16.)+.38*exp(-wave*2.4);
        float grid=(cell*.56+node)*exp(-2.*tail)*(1.-smoothstep(0.,.18,delta-radius));
        col+=vec3(.20,.73,1.)*fade*(trace+grid);
        col+=vec3(1.,.56,.22)*fade*(exp(-crosshair*34.)+exp(-delta*9.));
      }
      if(slitAge<3.64&&abs(p.z-slits.z)<.135&&abs(p.x-slits.x)<2.53&&p.y>4.16&&p.y<10.3){
        vec3 offset=p-slits.xyz;
        vec3 axis=vec3(1.,0.,0.);
        float a=length(offset-axis*.43),b=length(offset+axis*.43);
        float front=4.4*slitAge;
        float waveA=1.-smoothstep(front-.34,front,a);
        float waveB=1.-smoothstep(front-.34,front,b);
        float intensity=texture2D(fringe,vec2((a-b)/.214+.00390625,.5)).r;
        float rings=waveA*(.5+.5*cos(29.36*(a-front)))+waveB*(.5+.5*cos(29.36*(b-front)));
        float fade=(1.-smoothstep(2.43,3.64,slitAge))*(1.-smoothstep(3.,6.7,length(offset)));
        float contrast=smoothstep(.31,1.32,slitAge)*waveA*waveB;
        col+=fade*vec3(.22,.68,.98)*mix(.35*rings,.78*intensity,contrast);
        col+=fade*vec3(1.,.79,.32)*(1.-smoothstep(.05,.16,min(a,b)));
      }
      float built=constructed(p);
      float pulse=4.*built*(1.-built);
      col=mix(vec3(.009,.020,.033)+.045*haze,col,built)+pulse*vec3(.19,.30,.37);
      gl_FragColor=vec4(col,1.);
    }`
  });
}

// An almost stationary view can reuse the blurred mirror. Compare against
// the last rendered pose, so even small incremental drags invalidate it.
export function reflectionRefresh(){
  const view=new T.Matrix4(),projection=new T.Matrix4();
  let last=-Infinity,lastBuild=-1,reused=false;
  return (camera,now,build)=>{
    if(build===lastBuild&&(!reused||now-last<.14)&&projection.elements.every((v,i)=>Math.abs(v-camera.projectionMatrix.elements[i])<.0001)&&
       view.elements.every((v,i)=>Math.abs(v-camera.matrixWorld.elements[i])<.003)){
      reused=true;
      return false;
    }
    reused=false;
    view.copy(camera.matrixWorld);
    projection.copy(camera.projectionMatrix);
    last=now;lastBuild=build;
    return true;
  };
}

export function createFloor(shared,compact=false){
  const shader={
    uniforms:{...Reflector.ReflectorShader.uniforms,grain:{value:null},build:{value:1},ripple:{value:null},time:{value:0}},
    vertexShader:`
      uniform mat4 textureMatrix;
      varying vec4 mirror;
      varying vec3 pt;
      void main(){
        mirror=textureMatrix*vec4(position,1.);
        pt=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);
      }`,
    fragmentShader:`
      varying vec4 mirror;
      varying vec3 pt;
      uniform sampler2D grain,tDiffuse;
      uniform vec3 ripple;
      uniform float time;
      ${revealGLSL}
      ${brdfGLSL}
      void main(){
        vec2 st=pt.xz;
        vec4 a=texture2D(grain,st*.38);
        vec4 b=texture2D(grain,st*vec2(1.1,2.3));
        vec4 worn=texture2D(grain,st*.114);
        float puddle=smoothstep(.31,.65,worn.g*.46+a.g*.37+b.r*.17);
        vec2 lines=abs(fract(st*.58)-.5);
        float crack=smoothstep(.001,.007+.002*b.b,min(lines.x,lines.y));
        float rough=mix(.64,.115,puddle)+.093*(b.r-.5);
        float height=(.012*a.r+.006*b.r+.002*b.a)*(1.-.78*puddle)+.009*crack;
        vec3 B=reliefNormal(pt,vec3(0.,1.,0.),height);
        vec3 V=normalize(cameraPosition-pt);
        vec2 uv=mirror.xy/mirror.w;
        vec2 wave=st-ripple.xy;
        float age=time-ripple.z;
        float front=length(wave)-age*1.63;
        float rings=sin(front*31.)*exp(-6.*front*front-2.16*age)*smoothstep(0.,.12,age);
        uv+=wave*vec2(.016,.087)*rings;
        uv+=B.xz*vec2(.052,.22)+vec2(a.r+b.r-1.,b.a+a.b-1.)*vec2(.011,.057)*(1.22-puddle);
        vec3 reflection=texture2D(tDiffuse,uv).rgb*.42;
        for(int i=1;i<=3;i++){
          vec2 blur=vec2(.0033,.016)*float(i)*rough;
          reflection+=.097*(texture2D(tDiffuse,uv+blur).rgb+texture2D(tDiffuse,uv-blur).rgb);
        }
        vec3 F=fresnelSchlick(vec3(mix(.042,.021,puddle)),abs(dot(V,B)));
        vec3 rock=vec3(.042,.047,.056)*(.49+a.r*.55+b.a*.33)*(1.-.37*puddle);
        vec3 spec=evaluateBRDF(B,V,normalize(vec3(0.,8.84,0.)-pt),rock,0.,max(rough,.26));
        vec3 surface=filmResponse(rock*.089+spec*vec3(.074,.123,.21)+
          reflection*reflection*F*(.41+.82*puddle));
        surface*=.45+.55*crack;
        surface+=vec3(.31,.58,.83)*max(0.,rings);
        vec2 guide=abs(pt.xz);
        float dash=1.-smoothstep(.14,.185,abs(fract(guide.y)-.5));
        float marker=(1.-smoothstep(.015,.053,abs(guide.x-5.05)))*dash;
        surface+=vec3(.50,.32,.09)*marker*(.48+.31*cos(guide.y*1.05-time*1.7));
        float grid=1.-smoothstep(.001,.008,min(lines.x,lines.y));
        gl_FragColor=vec4(mix(vec3(.016,.026,.04)+grid*vec3(.09,.13,.15),surface,constructed(pt)),1.);
      }`
  };
  const floor=new Reflector(new T.PlaneGeometry(108,108),{textureWidth:compact?384:512,textureHeight:compact?216:288,multisample:0,shader});
  // All reflected surfaces output display-referred colours. RGBA8 also
  // works on WebGL 2 devices without floating-point colour attachments.
  floor.getRenderTarget().texture.type=T.UnsignedByteType;
  const refresh=reflectionRefresh(),reflect=floor.onBeforeRender;
  floor.onBeforeRender=function(renderer,scene,camera){
    if(refresh(camera,performance.now()*.001,shared.build.value)||this.forceUpdate)
      reflect.call(this,renderer,scene,camera);
  };
  floor.rotation.x=-Math.PI/2;
  floor.material.uniforms.grain=shared.grain;
  floor.material.uniforms.build=shared.build;
  floor.material.uniforms.time=shared.time;
  floor.material.uniforms.ripple=shared.ripple;
  return floor;
}
