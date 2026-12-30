const t=performance.now();while(!document.body.classList.contains('ready')&&performance.now()-t<60000)await new Promise(r=>setTimeout(r,100));
return 'ready '+document.body.className+' '+Math.round(performance.now()-t)+' ms '+document.getElementById('load-text').textContent
---
const a=harmakyla;const gl=a.renderer.getContext();const e=gl.getExtension('WEBGL_debug_renderer_info');let n=0;const t=performance.now();while(performance.now()-t<3000){await new Promise(r=>{requestAnimationFrame(()=>{n++;r()});setTimeout(r,200)})}
return JSON.stringify({renderer:gl.getParameter(gl.RENDERER),version:gl.getParameter(gl.VERSION),fps:n/3,quality:a.qualityName,scale:a.scale,size:[a.renderer.domElement.width,a.renderer.domElement.height],dpr:devicePixelRatio,err:gl.getError()})
---
document.getElementById('start').click();await new Promise(r=>setTimeout(r,2500));const L=await import('/js/layout.js');const a=harmakyla;a.paused=true;for(let i=0;i<200;i++){a.override={steer:0,throttle:.5,brake:0,handbrake:false,look:0};a.advance(1/60)}a.render();return a.game.state+' '+a.physics.speed.toFixed(1)
---
const a=harmakyla;a.setHalted(true);await new Promise(r=>setTimeout(r,600));const h=document.getElementById('halt');return h.scrollHeight+'/'+h.clientHeight
---
document.querySelector('#todo li button').click();await new Promise(r=>setTimeout(r,300));return 'hint'
---
const a=harmakyla;a.setHalted(false);a.weather.settle();const L=await import('/js/layout.js');const S=L.roads[0].samples;const p=S[560],q=S[562];a.placeCar(p.x,p.z,Math.atan2(q.x-p.x,q.z-p.z));for(let i=0;i<120;i++)a.advance(1/60);a.render();return 'forest'
---
const a=harmakyla;a.setHalted(true);a.photo.open();await a.photo.shoot();await document.getElementById('photo-result').decode();await new Promise(r=>setTimeout(r,700));document.getElementById('photo-result').getAnimations().forEach(a=>a.finish());const box=id=>document.getElementById(id).getBoundingClientRect();const gap=box('photo-save').top-box('photo-result').bottom;a.photo.close();a.setHalted(false);return gap>0?'photo fits':'photo covers the buttons by '+Math.round(-gap)
