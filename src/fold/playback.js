 // Advance only while the plate is visible, including during asynchronous loading.
export function playback(){
 let paint,raf,previous,elapsed=0,visible=false,stopped=false
 function tick(now){
  if(previous!==undefined)elapsed+=now-previous
  previous=now
  raf=requestAnimationFrame(tick)
  paint(elapsed/1000)
 }
 function update(){
  cancelAnimationFrame(raf)
  previous=undefined
  if(visible&&!document.hidden&&paint&&!stopped)raf=requestAnimationFrame(tick)
 }
 document.addEventListener('visibilitychange',update)
 return {
  start(draw){paint=draw;update()},
  visible(value){visible=value;update()},
  stop(){
   stopped=true
   cancelAnimationFrame(raf)
   document.removeEventListener('visibilitychange',update)
  }
 }
}

export async function loadStudy(src,signal){
 for(let attempt=0;attempt<3;attempt++){
  signal.throwIfAborted()
  const image=new Image()
  image.src=src
  try{
   await image.decode()
   return image
  }catch(error){
   if(attempt===2||src.startsWith('data:'))throw error
   await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)))
  }
 }
}
