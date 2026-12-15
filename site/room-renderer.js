import * as T from 'three';

export const architectureLayer=2;
const backdropLayer=3;

// The room builder gives each separately hideable section its own transforms.
// Bake the fixed parent scales once, then pack only the visible sections into
// a single GPU draw. Small runs preserve original order and avoid visiting
// thousands of individual boxes whenever the camera moves.
function architectureBatch(scene,camera){
  const parts=[];
  let count=0;
  scene.updateMatrixWorld(true);
  scene.traverse(mesh=>{
    if(!mesh.isInstancedMesh||!mesh.layers.isEnabled(architectureLayer))return;
    mesh.layers.set(architectureLayer);
    const matrices=new Float32Array(mesh.count*16),world=new T.Matrix4();
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,world);
      world.premultiply(mesh.matrixWorld).toArray(matrices,i*16);
    }
    const run=24,box=new T.Box3();
    if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
    for(let start=0;start<mesh.count;start+=run){
      const end=Math.min(start+run,mesh.count),bounds=new T.Box3();
      for(let i=start;i<end;i++){
        world.fromArray(matrices,16*i);
        bounds.union(box.copy(mesh.geometry.boundingBox).applyMatrix4(world));
      }
      parts.push({mesh,bounds,visible:false,count:end-start,
        matrices:matrices.subarray(16*start,16*end),
        colors:mesh.instanceColor.array.subarray(3*start,3*end)});
    }
    count+=mesh.count;
  });
  if(!count)return ()=>{};
  const first=parts[0].mesh;
  const batch=new T.InstancedMesh(first.geometry,first.material,count);
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  batch.instanceColor=new T.InstancedBufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
  batch.frustumCulled=false;
  batch.count=0;
  scene.add(batch);
  const direct=new T.Frustum(),mirror=new T.Frustum(),clip=new T.Matrix4();
  const flipX=new T.Matrix4().makeScale(-1,1,1),flipY=new T.Matrix4().makeScale(1,-1,1);
  return ()=>{
    direct.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    // Reflector mirrors the eye and up across y=0. Its right vector flips
    // too, which matters when the archive panel moves the lens off centre.
    clip.multiplyMatrices(camera.projectionMatrix,flipX).multiply(camera.matrixWorldInverse).multiply(flipY);
    mirror.setFromProjectionMatrix(clip);
    // The oblique floor clip replaces both depth planes. Only reject against
    // the four side planes here to stay conservative at grazing angles.
    mirror.planes[4].constant=mirror.planes[5].constant=Infinity;
    let dirty=false;
    for(const part of parts){
      const visible=part.mesh.parent.visible&&(direct.intersectsBox(part.bounds)||mirror.intersectsBox(part.bounds));
      if(part.visible!==visible){dirty=true;part.visible=visible}
    }
    if(!dirty)return;
    let offset=0;
    for(const {matrices,colors,count,visible} of parts){
      if(!visible)continue;
      batch.instanceMatrix.array.set(matrices,offset*16);
      batch.instanceColor.array.set(colors,offset*3);
      offset+=count;
    }
    batch.count=offset;
    if(offset){
      batch.instanceMatrix.clearUpdateRanges();
      batch.instanceColor.clearUpdateRanges();
      batch.instanceMatrix.addUpdateRange(0,16*offset);
      batch.instanceColor.addUpdateRange(0,3*offset);
    }
    batch.instanceMatrix.needsUpdate=batch.instanceColor.needsUpdate=true;
  };
}

// Keep particles, staff and portrait overlays live. The reflected view sees
// layer 0 and liveLayer but never the screen-space copy of the room.
export const liveLayer=4;
export function roomRenderer(renderer,scene,camera,compact=false){
  const pack=architectureBatch(scene,camera);
  const mirrors=[];
  scene.traverse(obj=>{
    if(obj.isReflector){
      obj.camera.layers.enable(liveLayer);
      mirrors.push(obj);
    }
  });
  const cache=new T.WebGLRenderTarget(1,1,{
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),
    magFilter:T.NearestFilter,minFilter:T.NearestFilter,samples:compact?0:2
  });
  // Restore the original device depth before drawing any dynamic geometry.
  const backdrop=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{paint:{value:cache.texture},depthMap:{value:cache.depthTexture}},
    depthFunc:T.AlwaysDepth,
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      uniform sampler2D paint,depthMap;
      void main(){
        ivec2 pixel=ivec2(gl_FragCoord.xy);
        gl_FragColor=texelFetch(paint,pixel,0);
        gl_FragDepth=texelFetch(depthMap,pixel,0).r;
      }`
  }));
  backdrop.layers.set(backdropLayer);
  backdrop.frustumCulled=false;
  backdrop.renderOrder=-100;
  scene.add(backdrop);
  const size=new T.Vector2(),view=new T.Matrix4(),projection=new T.Matrix4();
  const liveLayers=camera.layers.mask;
  let captured=false,settled=false,captureTime=0,reused=false;
  function render(build,time=0,impact=false){
    renderer.getDrawingBufferSize(size);
    const same=settled&&build===1&&size.width===cache.width&&size.height===cache.height&&
      projection.elements.every((v,i)=>Math.abs(v-camera.projectionMatrix.elements[i])<1e-6)&&
      view.elements.every((v,i)=>Math.abs(v-camera.matrixWorld.elements[i])<1e-5);
    if(!same){
      pack();
      settled=build===1;
      captured=false;
      view.copy(camera.matrixWorld);
      projection.copy(camera.projectionMatrix);
      if(settled)cache.setSize(size.width,size.height);
    }else if(!captured||(reused&&time-captureTime>=(impact?.034:.1))){
      // Refresh ambient motion, LED content and reflections while parked.
      pack();
      captureTime=time;
      camera.layers.set(0);
      renderer.setRenderTarget(cache);
      renderer.render(scene,camera);
      renderer.setRenderTarget(null);
      captured=true;reused=false;
    }else reused=true;
    camera.layers.mask=liveLayers;
    camera.layers.enable(liveLayer);
    if(captured){
      camera.layers.disable(0);
      camera.layers.enable(backdropLayer);
    }
    renderer.render(scene,camera);
    camera.layers.mask=liveLayers;
  }
  render.releaseTargets=()=>{
    cache.dispose();
    for(const mirror of mirrors)mirror.getRenderTarget().dispose();
  };
  render.invalidate=()=>{
    captured=settled=false;
    for(const mirror of mirrors)mirror.forceUpdate=true;
  };
  return render;
}
