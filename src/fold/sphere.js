import {Scene,PerspectiveCamera,Vector3,Quaternion,Euler,MathUtils} from 'three'
import {CSS3DRenderer,CSS3DObject} from 'three/addons/renderers/CSS3DRenderer.js'
import {lineStudy} from './line-study.js'
import SketchWorker from './sketch-worker.js?worker&inline'

const number=n=>String(n).padStart(2,'0')
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
const tau=Math.PI*2
const golden=2.399963

// A small contact sheet is enough for the globe. Full originals stay in the viewer.
async function study(item,image){
 if(item.sketch){
  const custom=new Image()
  custom.src=item.sketch
  try{await custom.decode();return custom}catch{}
 }
 const sheet=document.createElement('canvas')
 const k=Math.min(1,1080/Math.max(image.naturalWidth,image.naturalHeight))
 sheet.width=Math.max(1,Math.round(image.naturalWidth*k))
 sheet.height=Math.max(1,Math.round(image.naturalHeight*k))
 const ctx=sheet.getContext('2d')
 ctx.drawImage(image,0,0,sheet.width,sheet.height)
 if(window.OffscreenCanvas&&window.createImageBitmap&&window.Worker){
  let worker
  try{
   worker=new SketchWorker()
   const bitmap=await createImageBitmap(sheet)
   const result=await new Promise(resolve=>{
    worker.onmessage=e=>resolve(e.data)
    worker.onerror=()=>resolve(null)
    const {contrast,hatching}=item
    worker.postMessage({image:bitmap,settings:{contrast,hatching}},[bitmap])
   })
   if(result)return result
  }catch{}finally{worker?.terminate()}
 }
 return lineStudy(sheet,null,item)
}

function drawingBoard(canvas,study){
 const ctx=canvas.getContext('2d')
 canvas.width=1250;canvas.height=600
 ctx.drawImage(study,0,80,1130,600)
 ctx.strokeStyle='#514935'
 ctx.lineWidth=1.1
 function rule(x,y,u,v){
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke()
 }
 for(let i=0;i<16;i++){
  const y=206+i*17
  rule(30+i%3*49,y+36,1180-(i%4)*60,y-59+i*5)
 }
 for(const x of [126,280,369,411,650,816,926]){
  rule(x,32+x%93,x,597)
  rule(x-10,63,x+10,43)
 }
 rule(60,53,1020,53)
 rule(190,543,810,403)
 rule(490,581,221,461)
}

function thumbnail(source,zoom,u,v,filter){
 const canvas=document.createElement('canvas')
 canvas.width=300;canvas.height=202
 const ctx=canvas.getContext('2d')
 const width=source.naturalWidth||source.width,height=source.naturalHeight||source.height
 const scale=Math.min(width/canvas.width,height/canvas.height)/zoom
 const w=canvas.width*scale,h=canvas.height*scale
 ctx.filter=filter
 ctx.drawImage(source,(width-w)*u,(height-h)*v,w,h,0,0,canvas.width,canvas.height)
 return canvas
}

export function sphere(root,items,open,reduced){
 if(!items.length){root.textContent='Проекты готовятся к публикации.';return}
 root.innerHTML=`
 <canvas class="blueprint" aria-hidden="true"></canvas>
 <div class="catalogue">
  <small>Жилая архитектура</small>
  <h2>Проекты</h2>
  <div class="index"></div>
 </div>
 <div class="orbit">
  <svg class="compass" viewBox="-320 -320 640 640" fill="none" stroke="currentColor" aria-hidden="true">
   <circle r="286"/><circle r="295" stroke-dasharray="1 7"/>
   <path d="M-320 0H320M0-320V320M-307 177L307-177" stroke-dasharray="22 6 2 6"/>
   <g transform="rotate(-23)"><ellipse rx="288" ry="99"/><ellipse rx="134" ry="286"/></g>
   <path d="M-292 0h12M280 0h12M0-292v12M0 280v12" stroke-width="2"/>
  </svg>
  <div class="globe" tabindex="0" role="group" aria-label="Сфера проектов. Стрелки вращают, Enter открывает ближайший проект."></div>
 </div>
 <div class="flight-tools" hidden>
  <button class="back">← К сфере</button>
  <button class="project-name"></button>
  <div><button aria-label="Предыдущая фотография">←</button><span></span><button aria-label="Следующая фотография">→</button></div>
 </div>
 <div class="turn"><button aria-label="Повернуть влево">←</button><span>Вращайте сферу</span><button aria-label="Повернуть вправо">→</button></div>`
 const globe=root.querySelector('.globe'),list=root.querySelector('.index')
 const links=items.map((item,i)=>{
  const link=document.createElement('button')
  link.innerHTML='<small>'+number(i+1)+'</small><span></span><b>↗</b>'
  link.querySelector('span').textContent=item.title
  link.onclick=()=>visitPhoto(photos.findIndex(photo=>photo.i===i))
  list.append(link)
  return link
 })
 const photos=items.flatMap((item,i)=>item.photos.map(src=>({src,i})))
 const courtyardIndex=photos.findIndex(({i,src})=>{
  const item=items[i]
  return src===item.photos[0]&&(item.coverPath??src)==='media/moscow/courtyard.jpg'&&
   (item.sketchPath??item.sketch)==='media/moscow/study.png'
 })
 const count=63,mid=(count-1)/2
 const sheets=[]
 const cache=new Map(),images=new Map()
 function load(src){
  if(!images.has(src)){
   const img=new Image()
   img.src=src
   images.set(src,img.decode().then(()=>img))
  }
  return images.get(src)
 }
 let queue=Promise.resolve()
 const sketch=i=>{
  if(!cache.has(i)){
   queue=queue.then(async()=>study(items[i],await load(items[i].photos[0]))).catch(()=>null)
   cache.set(i,queue)
  }
  return cache.get(i)
 }
 const orbit=root.querySelector('.orbit')
 let dragging,travel=0,spin=0,angle=0,pitch=.055,front=0,raf=0,width=0,last=0
 const base=Math.PI/2-mid*golden
 const scene=new Scene()
 const camera=new PerspectiveCamera(42,1,.1,30000)
 const renderer=new CSS3DRenderer()
 globe.append(renderer.domElement)
 const tools=root.querySelector('.flight-tools')
 const back=tools.querySelector('.back'),name=tools.querySelector('.project-name')
 const [previousPhoto,nextPhoto]=tools.querySelectorAll(':scope > div > button')
 const unit=800,radius=2.05*unit
 const {lerp,smootherstep,smoothstep}=MathUtils
 const aim=new Vector3(),q=new Quaternion(),rotation=new Euler(0,0,0,'YXZ')
 let destination=null,viewing=false,flight=0,yaw=0,tilt=0,turnTime=0
 let fromYaw=0,fromTilt=0,toYaw=0,toTilt=0,span=1
 let viewportW,viewportH,dx,dy,outgoing
 function resize(){
  width=orbit.clientWidth
  viewportW=root.clientWidth
  viewportH=root.clientHeight
  if(destination)span=Math.min(viewportW*.88,viewportH*.68*destination.ratio)
  const bounds=orbit.getBoundingClientRect(),page=root.getBoundingClientRect()
  dx=viewportW/2-(bounds.left-page.left+bounds.width/2)
  dy=viewportH*.465-(bounds.top-page.top+bounds.height/2)
  renderer.setSize(viewportW,viewportH)
  camera.aspect=viewportW/viewportH
  camera.fov=MathUtils.radToDeg(2*Math.atan(.31*viewportH/width))
  camera.updateProjectionMatrix()
  redraw()
 }
 function visitPhoto(index){
  index=MathUtils.euclideanModulo(index,photos.length)
  const options=sheets.filter(c=>c.photo===index)
  if(!options.length)return open(photos[index].i)
  const nearest=options.reduce((a,b)=>a.mesh.position.dot(camera.position)>b.mesh.position.dot(camera.position)?a:b)
  visit(nearest)
 }
 function visit(card){
  if(!card)return
  if(!viewing)root.scrollIntoView({block:root.clientHeight>innerHeight*.9?'end':'start',behavior:'instant'})
  outgoing=viewing?destination:null
  viewing=true
  spin=0
  destination=card
  const {x,y,z}=card.mesh.position
  fromYaw=yaw;fromTilt=tilt
  toYaw=yaw+MathUtils.euclideanModulo(Math.atan2(x,z)-yaw+Math.PI,tau)-Math.PI
  toTilt=-Math.atan2(y,Math.hypot(x,z))
  turnTime=0
  root.classList.add('in-flight')
  list.inert=true
  tools.hidden=false
  name.textContent=items[card.i].title+' ↗'
  tools.querySelector('span').textContent=number(card.photo+1)+' / '+number(photos.length)
  previousPhoto.disabled=nextPhoto.disabled=photos.length===1
  const large=new Image()
  large.alt=''
  large.className='original-print'
  large.src=photos[card.photo].src
  large.decode().then(()=>{
   if(destination!==card)return
   card.ratio=large.naturalWidth/large.naturalHeight
   card.large?.remove()
   card.large=large
   card.el.append(large)
   redraw()
  }).catch(()=>{})
  globe.focus({preventScroll:true})
  redraw()
 }
 function leave(){
  viewing=false
  list.inert=false
  tools.hidden=true
  root.classList.remove('in-flight')
  globe.focus({preventScroll:true})
  redraw()
 }
 back.onclick=leave
 name.onclick=()=>open(destination.i)
 previousPhoto.onclick=()=>visitPhoto(destination.photo-1)
 nextPhoto.onclick=()=>visitPhoto(destination.photo+1)
 root.addEventListener('keydown',e=>{
  if(!viewing)return
  if(e.key==='Escape')leave()
  else if(e.key==='ArrowRight')nextPhoto.click()
  else if(e.key==='ArrowLeft')previousPhoto.click()
  else return
  e.preventDefault()
 })
 // The archive uses a sphere of radius 2.05 and a camera at z=8.
 // Use the same coordinates scaled to CSS pixels for full-resolution prints.
 function paint(dt=0){
  const progress=smootherstep(flight,0,1)
  const cp=Math.cos(pitch),sp=Math.sin(pitch),ca=Math.cos(angle),sa=Math.sin(angle)
  let nearest=-2
  for(const card of sheets){
   const {mesh,y,bx,bz}=card
   const x=bx*ca+bz*sa,z=bz*ca-bx*sa
   const Y=y*cp-z*sp,Z=y*sp+z*cp
   mesh.position.set(x,Y,Z).multiplyScalar(radius)
   if(Z>nearest){nearest=Z;front=card}
  }
  camera.position.set(0,0,8*unit)
  camera.quaternion.identity()
  if(destination){
   const duration=.46+.42*Math.min(1,Math.hypot(toYaw-fromYaw,toTilt-fromTilt)/Math.PI)
   if(viewing)turnTime=Math.min(1,turnTime+dt/duration)
   const turn=smootherstep(turnTime,0,1)
   yaw=lerp(fromYaw,toYaw,turn);tilt=lerp(fromTilt,toTilt,turn)
   q.setFromEuler(rotation.set(tilt,yaw,0))
   camera.quaternion.slerp(q,smoothstep(progress,0,.94))
   const fit=Math.min(viewportW*.88,viewportH*.68*destination.ratio)
   span=lerp(span,fit,reduced.matches?1:1-Math.exp(-dt*12))
   const near=.56*unit*width/(.62*span)
   const distance=lerp(8*unit,radius+near,1-(1-progress)**1.55)
   camera.position.set(0,0,distance).applyQuaternion(camera.quaternion)
   aim.set(0,0,radius*smoothstep(progress,0,.68)).applyQuaternion(q)
   camera.lookAt(aim)
  }
  renderer.domElement.style.transform='translate('+(-viewportW/2+progress*dx)+'px,'+(-viewportH/2+progress*dy)+'px)'
  const divisor=radius*camera.position.length()
  for(const card of sheets){
   const {mesh,el}=card
   const p=mesh.position
   const depth=p.dot(camera.position)/divisor
   const selected=card===destination
   const previous=outgoing===card&&!selected
   const k=selected||previous?smoothstep(progress,.14,.87):0
   mesh.rotation.set(-Math.asin(clamp(p.y/radius,-1,1)),Math.atan2(p.x,p.z),card.roll*(1-k),'YXZ')
   const expanded=selected||previous
   if(card.expanded!==expanded){
    el.classList.toggle('expanded',expanded)
    card.expanded=expanded
    if(!expanded&&card.large){card.large.remove();card.large=null}
   }
   // Stop compositing the surrounding prints before they reach the near plane.
   const fade=previous?1-smoothstep(turnTime,.45,.95):0
   const visibility=selected?1:Math.max(fade,1-smoothstep(progress,.38,.79))
   mesh.visible=visibility>.004
   if(!mesh.visible)continue
   const scale=lerp(.78,.56,k)*unit/(expanded?960:240)
   mesh.scale.set(scale,scale*lerp(1,1.5/card.ratio,k),scale)
   const opacity=Math.round(100*(.24+.76*clamp((depth+.75)/1.32,0,1))*visibility)
   if(opacity!==card.opacity){
    el.style.opacity=opacity/100
    card.opacity=opacity
   }
   if(card.large)card.large.style.opacity=k
  }
  renderer.render(scene,camera)
 }
 function frame(now){
  raf=0
  const dt=reduced.matches?2:Math.min(.06,(now-last)/1000)
  last=now
  if(!dragging&&!destination&&Math.abs(spin)>.012){
   angle+=spin*dt
   spin*=Math.exp(-4.2*dt)
  }
  flight=clamp(flight+dt*(viewing ? .81 : -1.35),0,1)
  if(!flight&&!viewing){destination=null;yaw=tilt=0;span=width*.8}
  paint(dt)
  const adjusting=viewing&&Math.abs(span-Math.min(viewportW*.88,viewportH*.68*destination.ratio))>.1
  if((!dragging&&Math.abs(spin)>.012)||flight!==(viewing?1:0)||(viewing&&turnTime<1)||adjusting)raf=requestAnimationFrame(frame)
 }
 function redraw(){if(!raf){last=performance.now();raf=requestAnimationFrame(frame)}}
 function turn(dir){
  if(reduced.matches)angle+=dir*.68
  else spin=dir*3
  redraw()
 }
 const [prev,next]=root.querySelectorAll('.turn button')
 prev.onclick=()=>turn(-1);next.onclick=()=>turn(1)
 globe.onkeydown=e=>{
  if(viewing){if(e.key==='Enter')leave();return}
  if(e.key==='Enter')return visit(front)
  if(!e.key.startsWith('Arrow'))return
  e.preventDefault()
  if(e.key==='ArrowLeft'||e.key==='ArrowRight')turn(e.key==='ArrowLeft'?-1:1)
  else{pitch=clamp(pitch+(e.key==='ArrowUp'?-.32:.32),-1.42,1.42);redraw()}
 }
 globe.onpointerdown=e=>{
  if(viewing||destination)return
  if(!e.isPrimary||e.button!==0)return
  dragging={id:e.pointerId,x:e.clientX,y:e.clientY,card:e.target.closest('.sheet')}
  spin=travel=0
  globe.setPointerCapture(e.pointerId)
  globe.classList.add('moving')
 }
 globe.onpointermove=e=>{
  if(dragging?.id!==e.pointerId)return
  const dx=e.clientX-dragging.x,dy=e.clientY-dragging.y
  travel+=Math.hypot(dx,dy)
  dragging.x=e.clientX;dragging.y=e.clientY
  angle+=dx*3.3/width
  pitch=clamp(pitch+dy*3.3/width,-1.42,1.42)
  spin=reduced.matches?0:clamp(dx*.095,-2,2)
  redraw()
 }
 globe.onpointerup=e=>{
  if(dragging?.id!==e.pointerId)return
  if(travel<6&&dragging.card)visit(sheets.find(c=>c.el===dragging.card))
  dragging=null
  redraw()
 }
 globe.onlostpointercapture=()=>{dragging=null;globe.classList.remove('moving')}
 globe.onclick=()=>{if(viewing&&flight===1&&turnTime===1)leave()}
 const sizing=new ResizeObserver(resize)
 sizing.observe(orbit);sizing.observe(root)
 resize()
 const observer=new IntersectionObserver(async ([entry])=>{
  if(!entry.isIntersecting)return
  observer.disconnect()
  width=orbit.clientWidth
  const slots=Array.from({length:count},(_,i)=>i)
  // The golden angle puts turns +5 and -8 near the front, on opposite sides.
  const street=photos.findIndex(p=>p.i===photos[courtyardIndex]?.i&&p.src!==photos[courtyardIndex]?.src)
  for(const [photo,slot] of [[courtyardIndex,5],[street,count-8]]){
   const pos=slots.indexOf(photo)
   if(pos>=0)[slots[pos],slots[slot]]=[slots[slot],slots[pos]]
  }
  for(let n=0;n<count;n++){
   const j=slots[(n-mid+count)%count]
   const {src,i}=photos[j%photos.length]
   const detail=Math.floor(j/photos.length)
   const el=document.createElement('div')
   el.className='sheet'
   el.dataset.project=i
   el.setAttribute('aria-hidden','true')
   const zoom=detail?1.18+(j*17%13)*.11:1
   const u=detail?(j*37%91)/100:.5,v=detail?(j*61%87)/100:.5
   const mono=detail&&j%5===3
   load(src).then(img=>el.prepend(thumbnail(img,zoom,u,v,mono?'grayscale(1)':'saturate(.85)'))).catch(()=>{})
   if(src===items[i].photos[0]&&(j%3===1||j%7===4)){
    el.classList.add('study')
    sketch(i).then(source=>{
     if(!source)return
     const copy=thumbnail(source,zoom,u,v,'contrast(1.18)')
     copy.className='pencil-copy'
     el.append(copy)
    })
   }else if(mono)el.classList.add('mono')
   el.onpointerenter=()=>{if(!dragging)links[i].classList.add('pointed')}
   el.onpointerleave=()=>links[i].classList.remove('pointed')
   const mesh=new CSS3DObject(el)
   scene.add(mesh)
   const y=2*(n-mid)/count,r=Math.sqrt(1-y*y),a=base+n*golden
   sheets.push({y,bx:r*Math.cos(a),bz:r*Math.sin(a),el,i,mesh,photo:j%photos.length,ratio:1.75,roll:j?Math.sin(n*17)*.09:-.05})
  }
  paint()
  const source=await sketch(0)
  if(source)drawingBoard(root.querySelector('.blueprint'),source)
  await Promise.allSettled([...images.values(),queue])
  images.clear()
  cache.clear()
 },{rootMargin:'160px'})
 observer.observe(root)
}
