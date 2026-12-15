import * as T from 'three';

// Sculpted study mannequins in the walker's quantised A-pose bind space.
// Each section sweeps an ellipse in the normal plane of its centreline.
export function figureGeometry(skeleton,female,far=false){
  const steps=far?1:2;
  const positions=[],weights=[],joints=[],indices=[];
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  const bone=name=>skeleton.bones.findIndex(b=>b.name===name);
  function joint(name){
    return new T.Vector3().setFromMatrixPosition(skeleton.boneInverses[bone(name)].clone().invert());
  }
  function sweep(rows,segments,shape,followSpine=false){
    let first=positions.length/3;
    for(let j=0;j<rows.length;j++){
      const [center,rx,rz,a,b=a,t=0]=rows[j];
      // Vertical profiles have horizontal section planes, notably the
      // sole. Only the angled arms rotate with their centreline.
      const axis=followSpine?rows[Math.min(j+1,rows.length-1)][0].clone()
        .sub(rows[Math.max(j-1,0)][0]).normalize():V(0,1,0);
      const u=axis.clone().cross(V(0,0,1)).normalize(),v=u.clone().cross(axis);
      for(let i=0;i<segments;i++){
        const phi=2*Math.PI*i/segments;
        const p=center.clone().addScaledVector(u,rx*Math.cos(phi)).addScaledVector(v,rz*Math.sin(phi));
        if(shape)shape(p,phi);
        positions.push(p.x,p.y,p.z);
        const weight=typeof t==='function'?t(p):t;
        joints.push(a,b,0,0);weights.push(1-weight,weight,0,0);
        const k=first+j*segments+i,after=first+j*segments+(i+1)%segments;
        if(j)indices.push(k-segments,k,after, k-segments,after,after-segments);
      }
    }
  }
  const smooth=(x,a,b)=>T.MathUtils.smoothstep(x,a,b);
  const bump=(x,w)=>Math.exp(-((x/w)**2));
  function section(profile,steps,makeRow){
    const rows=[];
    for(let i=0;i<profile.length-1;i++){
      for(let j=0;j<steps;j++){
        const t=j/steps;
        rows.push(makeRow(...profile[i].map((v,k)=>v+(profile[i+1][k]-v)*t)));
      }
    }
    rows.push(makeRow(...profile.at(-1)));
    return rows;
  }
  const torso=[[-.087,.008,.006,-.023],[-.062,.119,.078,-.026],[-.015,.163,.115,-.034],
    [.051,.173,.129,-.038],[.111,.161,.12,-.035],[.194,.143,.105,-.029],
    [.25,.146,.112,-.033],[.34,.17,.126,-.038],[.429,.191,.142,-.041],
    [.50,.21,.143,-.043],[.569,.218,.127,-.041],[.618,.211,.11,-.044],
    [.652,.14,.087,-.048],[.697,.076,.077,-.053],[.741,.067,.069,-.045],
    [.802,.06,.06,-.036],[.832,.008,.008,-.036]];
  const chain=['hips','spine','spine1','chest','neck','head'].map(bone);
  sweep(section(torso,steps,(y,rx,rz,z)=>{
    const i=y<.14?0:y<.265?1:y<.425?2:y<.68?3:4;
    const blend=smooth(y,...[[-.015,.14],[.14,.265],[.265,.425],[.57,.68],[.68,.798]][i]);
    const width=female?1+.137*bump(y-.035,.12)-.124*smooth(y,.08,.24):1;
    return [V(0,y,z),rx*width,rz*(female?.94:1),chain[i],chain[i+1],blend];
  }),far?16:28,(p,phi)=>{
    const y=p.y,x=Math.abs(p.x),front=Math.max(0,Math.sin(phi));
    // Broad anatomical planes, softened at the centre and the joints.
    p.z+=front*((female?.042:.023)*bump(y-(female?.456:.502),.073)*bump(x-.087,.078)
      +.009*bump(y-.29,.131)*bump(x-.041,.044)*(.62+.38*Math.cos(82*y))
      -.009*bump(x,.012)*bump(y-.428,.192));
    p.z-=Math.max(0,-Math.sin(phi))*.019*bump(x-.089,.064)*bump(y-.47,.123);
  });
  const head=bone('head');
  sweep(section([[.731,.008,.012,.033],[.752,.048,.061,.004],[.792,.076,.089,-.022],
    [.854,.092,.101,-.032],[.912,.094,.108,-.037],[.956,.081,.089,-.04],
    [.982,.052,.061,-.037],[.995,.003,.003,-.035]],steps,
    (y,w,d,z)=>[V(0,y,z),w*(female?.955:1),d,head]),far?12:20,(p,phi)=>{
      const x=Math.abs(p.x),y=p.y;
      p.z+=Math.max(0,Math.sin(phi))*(.024*bump(x,.017)*bump(y-.824,.026)
        -.01*bump(x-.036,.023)*bump(y-.845,.011)+.008*bump(y-.866,.013));
    });
  function oval(center,rx,ry,rz,id){
    const rows=[],rings=far?4:6;
    for(let i=0;i<=rings;i++){
      const a=Math.PI*(i/rings-.5);
      rows.push([center.clone().add(V(0,ry*Math.sin(a),0)),rx*Math.cos(a),rz*Math.cos(a),id]);
    }
    sweep(rows,far?6:8);
  }
  for(const side of [-1,1]){
    const suffix=side===1?'_L':'_R';
    oval(V(.087*side,.831,-.036),.012,.029,.019,head);
    const thigh=bone('thigh'+suffix),calf=bone('calf'+suffix),foot=bone('foot'+suffix),toe=bone('toe'+suffix);
    sweep(section([[-1,.001,.002,.011],[-.998,.048,.127,.028],[-.986,.055,.147,.036],[-.955,.057,.147,.036],
      [-.926,.048,.102,.006],[-.884,.043,.054,-.045],[-.811,.042,.047,-.052],
      [-.706,.056,.068,-.061],[-.598,.075,.08,-.058],[-.526,.071,.074,-.042],
      [-.452,.06,.069,-.027],[-.39,.068,.074,-.029],[-.297,.085,.098,-.026],
      [-.182,.105,.121,-.031],[-.072,.105,.128,-.037],[.004,.099,.127,-.038],
      [.062,.074,.089,-.042],[.092,.016,.022,-.036]],steps,(y,w,d,z)=>{
        const hip=(female?.012:.0)*smooth(y,-.37,-.04);
        const x=side*(.098+hip+.012*smooth(-y,.4,1));
        const pair=y<-.935?[foot,toe,p=>smooth(p.z,.052,.136)]:
          y<-.68?[foot,calf,smooth(y,-.935,-.801)]:[calf,thigh,smooth(y,-.524,-.371)];
        if(y>-.065)pair.splice(0,3,thigh,chain[0],smooth(y,-.065,.089));
        return [V(x,y,z),w*(female?.97:1),d,...pair];
      }),far?8:14);
    const upper='upperarm'+suffix,fore='forearm'+suffix,hand='hand'+suffix;
    const a=joint(upper),b=joint(fore),c=joint(hand),tip=joint('middle_03'+suffix);
    const mass=female?.848:1;
    const links=[bone(upper),bone(fore),bone(hand)];
    const armRows=section([[-.19,.006],[-.114,.066],[.012,.091],[.15,.092],[.312,.073],
       [.54,.076],[.72,.064],[.96,.048],[1.12,.056],[1.31,.06],[1.62,.046],[1.93,.032],
       [2.05,.035],[2.34,.041],[2.61,.037],[2.88,.024],[3.03,.004]],steps,(t,r)=>{
      const p=t<1?a.clone().lerp(b,t):t<2?b.clone().lerp(c,t-1):c.clone().lerp(tip,t-2);
      const i=t<1.5?0:1;
      const blend=smooth(t,i+.79,i+1.19);
      return [p,r*mass*(t>2?.63:1),r*mass*1.1,links[i],links[i+1],blend];
    });
    sweep(armRows,far?8:10,null,true);
    oval(joint('thumb_02'+suffix),.018,.029,.027,links[2]);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));
  geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
