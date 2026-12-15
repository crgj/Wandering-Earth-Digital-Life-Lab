// Both exhibits respond to the same pointer velocity in view space.
export const interactionGLSL=`
  uniform vec4 breeze;
  vec3 grainResponse(vec4 eye,float seed,float nearLimit){
    if(all(equal(breeze.zw,vec2(0.))))return vec3(0.);
    vec4 clip=projectionMatrix*eye;
    vec2 delta=clip.xy/max(nearLimit,clip.w)-breeze.xy;
    float influence=exp(-18.*dot(delta,delta));
    return influence*vec3(breeze.zw*(.12+seed*.76),length(breeze.zw));
  }
  vec3 grainTint(vec3 point,float face,float phase,float clock){
    float light=smoothstep(-2.65,3.75,point.y-.24*point.x);
    float glitter=sin(dot(point,vec3(1.48,2.07,2.41))+clock*.93+sin(point.y*2.35))
                 +cos(dot(point,vec3(-1.98,1.29,.81))+clock*.58);
    float flare=smoothstep(1.09,1.94,glitter+.1*sin(phase))*step(.41,fract(phase*.72));
    vec3 silver=mix(vec3(.24,.39,.57),vec3(.91,.96,1.08),light);
    return face*(silver*(.84+.19*sin(phase+clock)+.12*sin(47.*phase))
        +vec3(1.,.91,.69)*flare)+vec3(.031,.051,.097);
  }
`;
export const beadGLSL=`
  vec3 shadeGrain(vec3 tint,vec2 xy){
    vec3 n=vec3(xy,sqrt(max(0.,1.-dot(xy,xy))));
    float diffuse=.54+.55*max(0.,dot(n,vec3(-.25,.54,.8)));
    float spec=pow(max(0.,dot(n,vec3(-.25,.41,.876))),25.);
    return tint*diffuse+spec*(.14+.36*tint.g);
  }
`;
