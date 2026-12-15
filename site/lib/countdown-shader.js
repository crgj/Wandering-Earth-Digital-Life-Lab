// IDs are partitioned within the original emblem draw. With the clock hidden
// the sampler is never read. After release the particle title remains.
export const countdownGLSL=`
  uniform sampler2D clockAtlas;
  uniform float timerBlend;
  uniform vec4 remaining;
  vec4 clockGlyph(int glyph,int id,vec2 center,float scale){
    int point=id%4096;
    vec4 p=texelFetch(clockAtlas,ivec2(point%512,glyph*8+point/512),0);
    p.xy=p.xy*scale+center;
    p.z*=.2;
    return p;
  }
  vec4 clockPoint(int id){
    vec4 p=vec4(0.);
    if(all(equal(remaining,vec4(0.)))){
      p=id<firstDigit?relief(id,float(filmIndex)):clockGlyph(3,id,vec2(2.96,-.91),.39);
    }else if(id<8192){
      p=relief(id,float(filmIndex));
      p.xy=p.xy*.55+vec2(0.,3.49);
    }else if(id<10240){
      p=clockGlyph(3,id,vec2(1.96,2.93),.215);
    }else if(id<26624){
      int days=int(remaining.x);
      int k=id-10240;
      if(days>=100){
        int slot=k*3/16384;
        int d=slot==0?(days/100)%10:(slot==1?(days/10)%10:days%10);
        p=clockGlyph(d,k,vec2(-2.67+1.96*float(slot),-.18),.34);
      }else{
        int d=k<8192?days/10:days%10;
        p=clockGlyph(d,k,vec2(k<8192?-1.75:.78,-.23),.427);
        if(k%8192>=4096)p.z+=.088;
      }
    }else if(id<28672){
      p=clockGlyph(11,id,vec2(3.19,-1.19),.16);
    }else{
      int slot=(id-28672)/1536;
      int pair=slot/3;
      int unit=int(pair==0?remaining.y:(pair==1?remaining.z:remaining.w));
      int d=slot%3==2?10:(slot%3==0?unit/10:unit%10);
      float x=(float(pair)-1.)*2.88+(slot%3==2?1.44:(slot%3==0?-.54:.54));
      p=clockGlyph(d,id,vec2(x,-3.57),.181);
    }
    return p;
  }
  vec3 clockTint(int id,float seed){
    bool hot=remaining==vec4(0.)?id>=firstDigit:(id>=8192&&id<26624);
    vec3 tone=hot?vec3(1.22,.57,.25):(id<28672?vec3(.99,1.04,1.14):vec3(.57,.92,1.18));
    return tone*(.69+.51*seed);
  }
`;
