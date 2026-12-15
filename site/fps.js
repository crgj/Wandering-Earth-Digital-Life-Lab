// Count intervals between submitted scene frames, independent of simulation speed.
export function frameRate(){
  let start=null,frames=0;
  return {
    reset(){start=null;frames=0},
    frame(now){
      if(start===null){start=now;return null}
      frames++;
      const elapsed=now-start;
      if(elapsed<1000)return null;
      const fps=Math.round(frames*1000/elapsed);
      start=now;
      frames=0;
      return fps;
    }
  };
}

// Use sustained samples and separate up/down thresholds to avoid thrashing.
export function resolutionScale(){
  const levels=[1,.875,.75];
  let level=0,slow=0,fast=0;
  return fps=>{
    slow=fps<31?slow+1:0;
    fast=fps>=54?fast+1:0;
    if(slow>=2||fast>=5){
      level=Math.min(levels.length-1,Math.max(0,level+(slow>=2?1:-1)));
      slow=fast=0;
    }
    return levels[level];
  };
}

export const mobileBudget=98304,desktopBudget=131072;

// Choose once for the session so rotation does not rebuild the context or
// the selected portrait. Re-evaluate the pixel bound at every viewport size.
export function renderProfile(width,height,coarse){
  const mobile=(w,h)=>coarse?Math.min(w,h)<=900:Math.min(w,h)<=560&&Math.max(w,h)<=1050;
  const compact=mobile(width,height);
  return {
    compact,budget:compact?mobileBudget:desktopBudget,cacheEntries:compact?2:5,
    ratio(w,h,dpr){
      const small=mobile(w,h);
      return Math.min(dpr,small?1.25:1.5,Math.sqrt((small?600000:2200000)/(w*h)));
    }
  };
}
