import {DataTexture, FloatType, RGBAFormat} from 'three';

// Store the last brush contact in a small, aspect-correct screen grid. The
// vertex shader evaluates each splat's trajectory, with no per-splat uploads.
export function createWake(){
  const side=192;
  const data=new Float32Array(side*side*4);
  const texture=new DataTexture(data,side,side,RGBAFormat,FloatType);
  texture.needsUpdate=true;
  let last=-Infinity;
  function stroke([x0,y0,x1,y1],screen,now){
    const dx=x1-x0,dy=y1-y0,len=Math.hypot(dx,dy),r=.042;
    if(len<1e-6)return;
    const sx=screen.x/side,sy=screen.y/side;
    const startX=Math.max(0,Math.floor((Math.min(x0,x1)-r)/sx+side/2));
    const startY=Math.max(0,Math.floor((Math.min(y0,y1)-r)/sy+side/2));
    const endX=Math.min(side,Math.ceil((Math.max(x0,x1)+r)/sx+side/2));
    const endY=Math.min(side,Math.ceil((Math.max(y0,y1)+r)/sy+side/2));
    for(let y=startY;y<endY;y++)for(let x=startX;x<endX;x++){
      const px=(x+.5-side/2)*sx-x0,py=(y+.5-side/2)*sy-y0;
      const t=Math.max(0,Math.min(1,(px*dx+py*dy)/(len*len)));
      const weight=1-((px-t*dx)**2+(py-t*dy)**2)/(r*r);
      if(weight<=0)continue;
      const i=4*(x+y*side);
      const strength=weight*weight*Math.min(1,len/.024);
      if(data[i+3]>strength && now-data[i]<.09)continue;
      data[i]=now;data[i+1]=dx/len;data[i+2]=dy/len;data[i+3]=strength;
    }
  }
  return {texture,update(strokes,screen,now){
    if(strokes.length){
      for(const segment of strokes)stroke(segment,screen,now);
      last=now;texture.needsUpdate=true;
    }
    return now-last<1.85;
  }};
}
