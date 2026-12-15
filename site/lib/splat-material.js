import {DataTexture,LinearFilter,LinearMipmapLinearFilter,RGFormat} from 'three';

// The key and the eye are fixed in local splat space. Precompute the GGX
// response once, including the original 8-bit normal and roughness rounding.
// Only the incoming SH colour, gain and specular term vary per fragment.
export function splatLighting(){
  const size=64,bytes=new Uint8Array(size*size*2);
  const half=Math.hypot(.48,.60,1.64),f=.04+.96*(1-1.64/half)**5;
  const channel=c=>Math.floor(128+127*c)/127.5-1;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=(x+.5)*2/size-1,v=(y+.5)*2/size-1;
    const falloff=Math.exp(-1.7*(u*u+v*v));
    const a=u*falloff*1.65,b=v*falloff*1.65;
    const nx=channel(a),ny=channel(b),nz=channel(Math.sqrt(1-a*a-b*b));
    const len=Math.hypot(nx,ny,nz),nv=nz/len;
    const nl=Math.max(0,(-.48*nx+.60*ny+.64*nz)/len);
    const nh=Math.max(0,(-.48*nx+.60*ny+1.64*nz)/(len*half));
    const a2=(Math.floor(255*(.76-.21*falloff))/255)**4;
    const D=a2/(3.141593*(nh*nh*(a2-1)+1)**2);
    const V=.5/Math.max(.001,nl*Math.sqrt(nv*nv*(1-a2)+a2)+nv*Math.sqrt(nl*nl*(1-a2)+a2));
    const gain=.85+.15*(.65+.56*nl*(1-f)),bias=.15*nl*D*V*f;
    const i=(x+y*size)*2;
    bytes[i]=Math.round(255*(gain-.94)/.1);
    bytes[i+1]=Math.round(255*bias/.032);
  }
  const t=new DataTexture(bytes,size,size,RGFormat);
  t.magFilter=LinearFilter;t.minFilter=LinearMipmapLinearFilter;
  t.generateMipmaps=true;t.needsUpdate=true;
  return t;
}

export const splatBRDF=`
  uniform sampler2D grainLighting;
  vec3 shadeSplat(vec3 captured,vec2 uv){
    vec2 factors=texture(grainLighting,uv).rg;
    return sqrt(captured*captured*(.94+.1*factors.r)+.032*factors.g);
  }
`;
