// 140 ms of net upward thrust, then a ballistic coast and landing.
export const burnTime=.14;
const acceleration=27,gravity=9.81,launchSpeed=acceleration*burnTime;
export const landingTime=burnTime+(launchSpeed+Math.sqrt(launchSpeed**2+gravity*acceleration*burnTime**2))/gravity;
export function jetLift(t){
  if(t<=0||t>=landingTime)return 0;
  const burn=Math.min(burnTime,t),coast=t-burn;
  return Math.max(0,acceleration*burn*(.5*burn+coast)-.5*gravity*coast*coast);
}
export const interference=cycles=>.5+.5*Math.cos(2*Math.PI*cycles);
export const fringeTable=Array.from({length:128},(_,i)=>Math.round(255*interference(i/128)));

// Solve the ideal gate analytically. Initially some particles are on the
// wrong side. At first passage only those moving to their assigned chamber
// get through, then both outer walls and the gate are reflecting boundaries.
export function molecule(i,time){
  const fast=i%2===0,speed=fast?.976:.487;
  const side=fast?1:-1,wrong=i%4<2;
  const d=.06+(i*.3192)% .88;
  const u=d+(wrong?-1:1)*speed*time;
  const bounce=x=>1-Math.abs(((x%2)+2)%2-1);
  return {x:side*(u>0&&wrong?-1:1)*bounce(u),
    y:bounce(i*.718+speed*time*(i%3?.57:-.57)),fast,passing:wrong&&Math.abs(u)<.075};
}
