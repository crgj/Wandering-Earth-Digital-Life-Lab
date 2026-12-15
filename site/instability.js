// A single global amplitude drives all splats. The calm intervals and
// pulse envelopes are independent of the selected archive and viewpoint.
export function createInstability(seed=3641){
  function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
  let wait=3.6,age=0,duration=0;
  return {
    step(dt,enabled){
      if(!enabled){wait=3.6;duration=0;return 0}
      if(duration===0){
        wait-=dt;
        if(wait>0)return 0;
        age=0;
        duration=1.73+.87*random();
      }
      age+=dt;
      if(age>=duration){
        wait=3.03+2.96*random();
        duration=0;
        return 0;
      }
      return Math.sin(Math.PI*age/duration)**2;
    }
  };
}
