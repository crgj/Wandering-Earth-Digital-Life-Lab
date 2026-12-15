// Linear-light Cook–Torrance reflection. Trowelled stone, brushed alloy
// and observation glass share the same illumination and microfacet model.
export const brdfGLSL=`
  vec3 fresnelSchlick(vec3 f0,float angle){
    return f0+(1.-f0)*pow(1.-clamp(angle,0.,1.),5.);
  }
  vec3 evaluateBRDF(vec3 N,vec3 V,vec3 L,vec3 albedo,float metal,float rough){
    vec3 H=normalize(V+L);
    float nl=max(dot(N,L),0.),nv=max(dot(N,V),.001);
    float nh=clamp(dot(N,H),0.,1.);
    float a2=rough*rough*rough*rough;
    float denom=nh*nh*(a2-1.)+1.;
    float D=a2/(3.141593*denom*denom);
    float gv=nl*sqrt(nv*nv*(1.-a2)+a2);
    float gl=nv*sqrt(nl*nl*(1.-a2)+a2);
    float visibility=.5/max(.00001,gv+gl);
    vec3 F=fresnelSchlick(mix(vec3(.04),albedo,metal),dot(V,H));
    return ((1.-F)*(1.-metal)*albedo*.31831+D*visibility*F)*nl;
  }
  // Reconstruct the slope of the surface relief in world coordinates.
  vec3 reliefNormal(vec3 p,vec3 N,float height){
    vec3 dx=dFdx(p),dy=dFdy(p);
    vec3 X=cross(dy,N),Y=cross(N,dx);
    float det=dot(dx,X);
    vec3 slope=(X*dFdx(height)+Y*dFdy(height))*sign(det)/max(abs(det),.000001);
    return normalize(N-clamp(slope,vec3(-.55),vec3(.55)));
  }
  vec3 filmResponse(vec3 linearColor){
    vec3 x=max(linearColor,vec3(0.));
    return sqrt(x/(1.+x));
  }
`;

// Project the ceiling grid and opposite galleries into the reflection ray.
// A rough surface sees broader light strips, with lower peak radiance.
export const environmentGLSL=`
  vec3 atriumReflection(vec3 p,vec3 R,float rough){
    float slope=max(.055,abs(R.y));
    vec2 hit=p.xz+R.xz*(27.5-p.y)/slope;
    vec2 uv=hit/vec2(3.038,3.1);
    vec2 beam=abs(fract(uv+.5)-.5);
    vec2 penumbra=min(vec2(.42),fwidth(uv)*.6+rough*.25);
    vec2 grid=smoothstep(vec2(.068)-penumbra,vec2(.068)+penumbra,beam);
    float sky=grid.x*grid.y*smoothstep(.02,.69,R.y);
    vec3 env=vec3(.009,.014,.023)+vec3(.42,.56,.74)*sky;
    float distanceToWall=18./max(.28,max(abs(R.x),abs(R.z)));
    float opposite=p.y+distanceToWall*R.y;
    float rail=abs(fract((opposite+.14)/4.2+.5)-.5);
    float band=1.-smoothstep(.008,.015+rough*.15,rail);
    env+=vec3(1.,.714,.43)*band*step(.5,opposite)*step(opposite,22.)*.43;
    return env*(1.-.83*rough);
  }
`;
