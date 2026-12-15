// Metres. Housing thickness and the free jet height vary independently.
export const hallScale=1.55;
export const rearGalleryZ=-13.5; // Back wall gallery front in the same plan.
export const galleryInset=10.95; // Lateral gallery edge in the unscaled plan.
export const galleryY=4.2, floors=6;
export const roofY=(floors-1)*galleryY+6.5;
export const span=2, rise=2;
export const basinY=.224*rise;
export const displayHeight=4*galleryY;
export const jetY=basinY+displayHeight;
export const centerY=(jetY+basinY)*.5;
// Leave a visible gap below the nearest corner of the tilted-in-view injector.
export const shellRadius=4.37,shellY=centerY-.58;
export const headLift=jetY/rise-5.2;
// At the low viewing angle, leave headroom below the far edge of the nozzle.
export const portraitY=centerY-.97, portraitSize=4.85;
export const treeScale=1.63;
export const reactionSeconds=1.65;
