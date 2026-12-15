import {span,jetY,shellRadius} from './dimensions.js';
import {Box3,Vector3} from 'three';

// The sight volume is the convex hull of the eye and the complete emitter
// box. At distance fraction t the cross-section is an axis-aligned box.
// Clip the admissible t interval against all six faces of each occluder.
const edge=Math.max(1.97*span,shellRadius);
const display=new Box3(new Vector3(-edge,-.04,-edge),new Vector3(edge,jetY+2.25,edge));
function overlaps(eye,box,padding){
  let enter=0,leave=1;
  for(const axis of ['x','y','z']){
    const p=eye[axis];
    const lo=box.min[axis]-padding-p,hi=box.max[axis]+padding-p;
    const near=display.min[axis]-p,far=display.max[axis]-p;
    if(far>0)enter=Math.max(enter,lo/far);
    else if(far<0)leave=Math.min(leave,lo/far);
    else if(lo>0)return false;
    if(near>0)leave=Math.min(leave,hi/near);
    else if(near<0)enter=Math.max(enter,hi/near);
    else if(hi<0)return false;
    if(enter>leave)return false;
  }
  return true;
}

export function sightline(){
  const groups=[];
  return {
    blocks(eye,box,wasHidden=false){return overlaps(eye,box,wasHidden?.16:.025)},
    register(object,motionMargin=0){
      object.updateWorldMatrix(true,true);
      const box=new Box3().setFromObject(object).expandByScalar(motionMargin);
      groups.push({object,box});
    },
    update(eye){
      for(const {object,box} of groups){
        // Hysteresis prevents flicker when the pointer rests on an edge.
        object.visible=!this.blocks(eye,box,!object.visible);
      }
    }
  };
}
