import title from './title.png'
import {sphere} from './sphere.js'
import {jumpMenu} from './menu.js'
import {courtyardFilm} from './courtyard.js'
import {drafting,comparison} from './drafting.js'
const $=s=>document.querySelector(s), clamp=x=>Math.max(0,Math.min(x,1))
const heading=$('h1'), dialog=$('dialog'), reduced=matchMedia('(prefers-reduced-motion: reduce)')
jumpMenu(reduced)
setupProcess()
drafting(reduced)
function setupProcess(){
 const frame=$('#process .drawing'),picture=frame.querySelector('img')
 const button=$('#process button')
 const embedded=window.foldItems?.find(item=>item.coverPath==='media/moscow/courtyard.jpg')
 const sketch=embedded?.sketch??'media/moscow/study.png'
 const render=embedded?.photos[0]??'media/moscow/courtyard.jpg'
 const compare=comparison(frame,sketch,reduced)
 picture.src=reduced.matches?render:sketch
 if(reduced.matches)compare(true)
 let stop,played=false
 function finish(){
  stop=null
  compare(true)
  button.textContent='↻ Повторить рисунок'
 }
 function play(){
  compare(false)
  played=true
  button.textContent='Показать рендер'
  stop=courtyardFilm(frame,sketch,finish)
  picture.src=render
 }
 button.onclick=()=>{
  if(stop){stop();finish()}
  else play()
 }
 const observer=new IntersectionObserver(([entry])=>{
  if(!entry.isIntersecting){
   if(stop){stop();finish()}
   return
  }
  button.disabled=false
  if(!played&&!reduced.matches&&entry.intersectionRatio>=.6)play()
 },{threshold:[0,.6]})
 observer.observe(frame)
}
const logo=new Image()
const edges=[0,54,103,152,210,260,310,359,410,490,542,596,642]
logo.onload=()=>{
 const mask=document.createElement('canvas')
 mask.width=642;mask.height=147
 const ctx=mask.getContext('2d')
 ctx.drawImage(logo,0,0)
 const pixels=ctx.getImageData(0,0,642,147)
 for(let i=0;i<pixels.data.length;i+=4)pixels.data[i+3]*=1-pixels.data[i]/255
 ctx.putImageData(pixels,0,0)
 heading.style.setProperty('--mask','url('+mask.toDataURL()+')')
 edges.slice(1).forEach((end,i)=>{
  const letter=document.createElement('b')
  letter.style.cssText='--left:'+edges[i]/6.42+'%;--right:'+(642-end)/6.42+'%;--delay:'+(i*7%12)*.075+'s'
  heading.append(letter)
 })
}
logo.src=title
function show({title,text,photos=[]}){
 const h=document.createElement('h2'),p=document.createElement('p')
 h.textContent=title;p.textContent=text
 dialog.setAttribute('aria-label',title)
 $('article').replaceChildren(h,p)
 for(const src of photos){
  const photo=new Image()
  photo.src=src;photo.alt=title
  $('article').append(photo)
 }
 dialog.showModal();dialog.scrollTop=0
}
$('.close').onclick=()=>dialog.close()
$('#info').onclick=()=>show({title:'Градографика',text:'Проектное бюро · Санкт-Петербург\n\nЖилая архитектура\nВ коллекции собраны общие виды жилых комплексов и детали фасадов.'})
$('#scroll').onclick=()=>window.scrollTo(0,showHouses&&scrollY<innerHeight*.6?innerHeight*.94:$('#projects').offsetTop-innerHeight*.1)
const showHouses=false
if(!showHouses)document.body.classList.add('flat')
let render

function update(){
 const y=scrollY/Math.max(1,$('#home').offsetHeight-$('.stage').offsetHeight)
 document.body.classList.toggle('compact',y>.36)
 heading.style.opacity=1-clamp(y*2.35)
 heading.style.transform='translate(-50%,-50%) scale('+(1+(reduced.matches?0:clamp(y*2)*.38))+')'
 if(y<2)render?.(reduced.matches?1:clamp(y))
}
addEventListener('scroll',update,{passive:true})
addEventListener('resize',update)
update()
if(showHouses)import('./house.js').then(m=>{render=m.scene($('canvas'));update()}).catch(()=>document.body.classList.add('flat'))
const catalog=window.foldItems?Promise.resolve(window.foldItems):fetch('./collection.json').then(r=>r.json())
catalog.then(items=>{
 $('sup').textContent=String(items.length).padStart(2,'0')
 let current=0
 function open(index){
  current=(index+items.length)%items.length
  const item=items[current]
  const h=document.createElement('h2'),p=document.createElement('p')
  h.textContent=item.title;p.textContent=item.text
  const controls=document.createElement('div')
  controls.className='viewer-nav'
  controls.innerHTML='<button aria-label="Предыдущий проект">←</button><span></span><button aria-label="Следующий проект">→</button>'
  controls.querySelector('span').textContent=(current+1)+' / '+items.length
  controls.firstChild.onclick=()=>open(current-1)
  controls.lastChild.onclick=()=>open(current+1)
  const article=$('article')
  article.replaceChildren(h)
  if(items.length>1)article.append(controls)
  item.photos.forEach(src=>{
   const img=new Image()
   img.alt=item.title;img.src=src
   article.append(img)
  })
  article.append(p)
  dialog.setAttribute('aria-label',item.title)
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
 }
 dialog.addEventListener('keydown',e=>{
  if(!dialog.querySelector('.viewer-nav'))return
  if(e.key==='ArrowRight')open(current+1)
  if(e.key==='ArrowLeft')open(current-1)
 })
 sphere($('#projects'),items,open,reduced)
}).catch(()=>$('#projects').textContent='Не удалось загрузить проекты. Обновите страницу.')


async function intro(){
 if(reduced.matches||scrollY>5)return
 const stage=$('.stage')
 stage.classList.add('assembling')
 const finish=()=>{
  stage.classList.add('finished')
  stage.classList.remove('assembling')
 }
 const skip=()=>{if(scrollY>5)finish()}
 addEventListener('scroll',skip,{once:true})
 const timeout=setTimeout(finish,2600)
 try{
  const [{assemble},items]=await Promise.all([import('./intro.js'),catalog,logo.decode()])
  const images=await Promise.all(items.flatMap(item=>item.photos).slice(0,12).map(async src=>{
   const photo=new Image()
   photo.src=src
   try{await photo.decode();return photo}catch{return null}
  }))
  const loaded=images.filter(Boolean)
  if(!loaded.length||!stage.classList.contains('assembling')||scrollY>5)return finish()
  assemble(stage,heading,logo,loaded,finish,edges)
 }catch{finish()}finally{clearTimeout(timeout)}
}
intro()
