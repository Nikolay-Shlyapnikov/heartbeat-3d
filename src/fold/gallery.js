import {playback,loadStudy} from './playback.js'
import {lettering} from './lettering.js'
import {planFor,architectureFilm} from './architecture.js'
import {drawMark} from './line-study.js'
import SketchWorker from './sketch-worker.js?worker&inline'

function trace(frame,photo,item,finish,color){
 const clock=playback()
 const controller=new AbortController()
 const canvas=document.createElement('canvas')
 const scale=Math.min(1,1080/Math.max(photo.naturalWidth,photo.naturalHeight))
 canvas.width=Math.max(1,Math.round(photo.naturalWidth*scale))
 canvas.height=Math.max(1,Math.round(photo.naturalHeight*scale))
 const pen=canvas.getContext('2d')
 pen.fillStyle='#fff'
 pen.fillRect(0,0,canvas.width,canvas.height)
 pen.fillStyle='#292521'
 frame.append(canvas)
 let worker,stopped=false
 const stop=()=>{
  stopped=true
  worker?.terminate()
  clock.stop()
  controller.abort()
  canvas.remove()
 }
 const done=()=>{stop();finish()}
 async function prepare(){
  const source=item.sketch?await loadStudy(item.sketch,controller.signal):photo
  if(stopped)return
  const bitmap=await createImageBitmap(source,{resizeWidth:canvas.width,resizeHeight:canvas.height})
  if(stopped){bitmap.close();return}
  worker=new SketchWorker()
  worker.onerror=done
  worker.onmessage=({data})=>{
   worker.terminate()
   if(!data?.length)return done()
   let offset=0
   function paint(t){
    const limit=data.length*Math.min(1,t/4.6)**2.4
    while(offset<limit){
     drawMark(pen,...data.subarray(offset,offset+8))
     offset+=8
    }
    if(t>4.6&&item.sketch){
     pen.globalAlpha=1
     pen.drawImage(source,0,0,canvas.width,canvas.height)
    }
    if(t>5.3)canvas.style.opacity=Math.max(0,1-(t-5.3)/.95)
    if(t>6.1&&frame.classList.contains('tonal')){frame.classList.remove('tonal');color()}
    if(t>=7.4)return done()
   }
   clock.start(paint)
  }
  worker.postMessage({image:bitmap,animate:true,settings:{contrast:item.contrast,hatching:item.hatching??0}},[bitmap])
 }
 prepare().catch(()=>{if(!stopped)done()})
 return {stop,visible:clock.visible}
}

export function gallery(root,items,open,reduced){
 if(!items.length)root.textContent='Готовим проекты к публикации.'
 items.forEach((item,index)=>{
  const sheet=document.createElement('figure')
  sheet.innerHTML=`
   <button class="plate"><img loading="lazy" alt=""></button>
   <figcaption>
    <button class="sheet-name"><small></small><span></span></button>
    <button class="replay" hidden>Нарисовать ещё раз</button>
   </figcaption>`
  const frame=sheet.querySelector('.plate'),photo=frame.querySelector('img')
  const name=sheet.querySelector('.sheet-name'),button=sheet.querySelector('.replay')
  const plan=planFor(item)
  name.firstChild.textContent=String(index+1).padStart(2,'0')
  name.lastChild.textContent=item.title+' ↗'
  frame.setAttribute('aria-label','Открыть проект «'+item.title+'»')
  lettering(name.firstChild)
  lettering(name.lastChild)
  const repeatText=button.textContent
  const caption=lettering(button)
  const reserve=button.firstChild.cloneNode(true)
  reserve.classList.add('reserve')
  reserve.setAttribute('aria-hidden','true')
  button.append(reserve)
  let film,played=false,visible=false
  function color(){
   if(sheet.classList.contains('printed'))return
   sheet.classList.add('printed')
   document.body.classList.add('in-color')
  }
  function finish(){
   color()
   photo.style.visibility=''
   film=null
   frame.classList.remove('drawing-now','tonal')
   caption(repeatText)
  }
  function skip(){
   film?.stop()
   finish()
  }
  function play(){
   sheet.classList.remove('printed')
   photo.style.visibility=''
   played=true
   caption('Показать рендер')
   frame.classList.add('drawing-now')
   if(!plan)frame.classList.add('tonal')
   film=plan?architectureFilm(frame,plan,finish,color):trace(frame,photo,item,finish,color)
   film.visible(visible)
  }
  frame.onclick=name.onclick=()=>{played=true;skip();open(index)}
  button.onclick=()=>film?skip():play()
  const observer=new IntersectionObserver(entries=>{
   const entry=entries[entries.length-1]
   visible=entry.isIntersecting&&entry.intersectionRatio>0
   if(film)film.visible(visible)
   else if(!played&&visible){
    if(reduced.matches){played=true;skip()}
    else if(entry.intersectionRatio>=.4)play()
   }
  },{threshold:[0,.001,.4]})
  const supported=!!plan||!!(window.Worker&&window.OffscreenCanvas&&window.createImageBitmap)
  if(supported&&!reduced.matches)photo.style.visibility='hidden'
  photo.onload=()=>{
   frame.style.aspectRatio=photo.naturalWidth+'/'+photo.naturalHeight
   button.hidden=!supported
   if(!button.hidden)observer.observe(frame)
   else color()
  }
  photo.onerror=()=>{finish();photo.alt=item.title}
  photo.src=item.photos[0]
  root.append(sheet)
 })
}
