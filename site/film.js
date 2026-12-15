// Corresponding contour points of two slanted brush numerals. The SVG and
// the end poses of the hologram are sampled from these same coordinates.
const one=[22,43,48,21,81,3,100,2,101,9,98,19,91,42,82,69,62,135,96,131,81,155,0,163,9,140,30,138,60,45,49,48,26,60,14,58];
const two=[8,55,19,30,56,6,92,0,116,7,130,25,124,51,103,77,40,136,117,123,103,154,9,163,1,141,76,66,91,39,86,29,62,33,23,55];
export const digitCount=6144;

export function outline(t){
  return 'M'+one.map((v,i)=>Math.round((v+(two[i]-v)*t)*10)/10).join(' ')+'Z';
}

export function filmSequence(){
  let time=0;
  return {
    next(instant){
      const half=Math.floor(time/4);
      time=instant?4*(1-half):4*half+Math.max(3.1,time%4);
    },
    step(dt,running){
      if(running)time=(time+dt)%8;
      const k=Math.min(1,Math.max(0,(time%4-3.1)/.9));
      const blend=k*k*(3-2*k);
      return time<4?blend:1-blend;
    }
  };
}

// Share the mark's point budget. The appended rows hold only the second
// position of each digit particle, with no new particles or draw call.
export function filmRelief(ctx,img,sampleCanvas,grainCount){
  const size=ctx.canvas.width;
  function sample(count){
    const points=sampleCanvas(ctx,count);
    // A shallow relief keeps narrow strokes legible from the oblique camera.
    for(let i=2;i<points.length;i+=4)points[i]*=.22;
    return points;
  }
  ctx.clearRect(0,0,size,size);
  ctx.drawImage(img,5,78,411,332);
  const points=new Float32Array((grainCount+digitCount)*4);
  points.set(sample(grainCount-digitCount));
  for(let i=0;i<2;i++){
    ctx.clearRect(0,0,size,size);
    ctx.save();
    ctx.translate(365,219);
    ctx.scale(1.05,1.11);
    ctx.fill(new Path2D(outline(i)));
    ctx.restore();
    points.set(sample(digitCount),(grainCount-digitCount+i*digitCount)*4);
  }
  return points;
}
