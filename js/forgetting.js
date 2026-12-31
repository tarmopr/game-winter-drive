const framebufferOf = (renderer, target) => renderer.properties.get(target).__webglFramebuffer;

// The graphics chip of a phone works in small tiles. Without being told, it carries every picture into its tiles before it paints it over, and back out again after nobody needs it.
export function forgetPicture(renderer, target) {
  const framebuffer = framebufferOf(renderer, target);
  if (!framebuffer) return;
  const gl = renderer.getContext();
  renderer.state.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR_ATTACHMENT0]);
}

// The samples have been merged into the picture, so they are of no more use.
export function forgetSamples(renderer, target) {
  const framebuffer = renderer.properties.get(target).__webglMultisampledFramebuffer;
  if (!framebuffer) return;
  const gl = renderer.getContext();
  renderer.state.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_STENCIL_ATTACHMENT]);
  renderer.setRenderTarget(null);
}
