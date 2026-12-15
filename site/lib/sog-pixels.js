export async function pixels(blob,gl) {
  const image=await createImageBitmap(blob,{colorSpaceConversion:'none',premultiplyAlpha:'none',imageOrientation:'none'});
  // A 2D canvas premultiplies RGB by alpha, corrupting codebook indices in sh0.
  const texture=gl.createTexture(), fb=gl.createFramebuffer();
  const priorTex=gl.getParameter(gl.TEXTURE_BINDING_2D),priorFb=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
  try {
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fb);
    gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
    const bytes=new Uint8Array(image.width*image.height*4);
    if(gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('WebGL image readback unavailable');
    gl.readPixels(0,0,image.width,image.height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
    if(gl.isContextLost())throw Error('WebGL context lost');
    return bytes;
  } finally {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,priorFb);gl.bindTexture(gl.TEXTURE_2D,priorTex);
    gl.deleteFramebuffer(fb);gl.deleteTexture(texture);image.close();
  }
}
