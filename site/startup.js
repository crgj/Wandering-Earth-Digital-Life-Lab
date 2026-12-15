// Render the entry sequence before handing control to the interactive loop.
export async function enterAtrium(gl,nextFrame,tick,reveal){
  function check(){
    if(gl.isContextLost())throw Error('WebGL context lost');
  }
  const frame=async()=>{
    const now=await nextFrame();
    check();
    return now;
  };
  async function draw(phase){
    const built=tick(await frame(),phase);
    check();
    return built;
  }
  // The second identical view initializes the static color/depth cache
  // and its composite shader. The final pass also covers the wireframe.
  for(const previewBuild of [1,1,0])await draw({previewBuild});
  const fence=gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
  if(fence){
    try{
      gl.flush();
      while(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)await frame();
    }finally{gl.deleteSync(fence)}
  }
  let built=await draw({opening:true});
  reveal();
  while(!built)built=await draw();
}
