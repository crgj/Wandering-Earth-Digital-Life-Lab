import {Vector2} from 'three';

// Only a stationary primary tap can open a logo. Camera controls own all drags.
export function portraitInput(canvas){
  const down=new Vector2(),point=new Vector2();
  const tapToleranceSq=.013**2;
  let held=null,moved=false,tap=null;
  function locate(e){
    const rect=canvas.getBoundingClientRect();
    return point.set(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height);
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||held!==null){moved=true;return}
    if(e.button!==0)return;
    held=e.pointerId;
    moved=false;
    down.copy(locate(e));
  });
  canvas.addEventListener('pointermove',e=>{
    if(held===e.pointerId&&locate(e).distanceToSquared(down)>tapToleranceSq)moved=true;
  });
  function release(e){
    if(held!==e.pointerId)return;
    held=null;
    if(e.type==='pointerup'&&!moved&&locate(e).distanceToSquared(down)<=tapToleranceSq)tap=point.clone();
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,release);
  window.addEventListener('blur',()=>{held=null;tap=null});
  return {
    takeTap(){const result=tap;tap=null;return result}
  };
}
