import title from './title.png'
import {drawProject} from './pencil.js'
const $=s=>document.querySelector(s), clamp=x=>Math.max(0,Math.min(x,1))
const heading=$('h1'), dialog=$('dialog'), reduced=matchMedia('(prefers-reduced-motion: reduce)')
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
const cards=[]
const touch=matchMedia('(hover:none)')
let pointer
function revealAtPointer(){
 if(!pointer||touch.matches)return
 const {clientX,clientY}=pointer
 const frame=document.elementFromPoint(clientX,clientY)?.closest('.frame')
 if(!frame)return
 const box=frame.getBoundingClientRect()
 frame.style.setProperty('--x',clientX-box.left+'px')
 frame.style.setProperty('--y',clientY-box.top+'px')
}
addEventListener('pointermove',event=>{
 pointer=event
 revealAtPointer()
},{passive:true})
function update(){
 const y=scrollY/Math.max(1,$('#home').offsetHeight-$('.stage').offsetHeight)
 document.body.classList.toggle('compact',y>.36)
 heading.style.opacity=1-clamp(y*2.35)
 heading.style.transform='translate(-50%,-50%) scale('+(1+(reduced.matches?0:clamp(y*2)*.38))+')'
 if(y<2)render?.(reduced.matches?1:clamp(y))
 cards.forEach(card=>{
  const box=card.getBoundingClientRect()
  const d=Math.abs(box.top+box.height/2-innerHeight*.52)/innerHeight
  card.style.setProperty('--crop',reduced.matches?'0%':clamp((d-.22)*1.6)*19+'%')
  card.style.setProperty('--gray',touch.matches?clamp((d-.14)*3):1)
 })
 revealAtPointer()
}
touch.addEventListener('change',update)
addEventListener('scroll',update,{passive:true})
addEventListener('resize',update)
update()
if(showHouses)import('./house.js').then(m=>{render=m.scene($('canvas'));update()}).catch(()=>document.body.classList.add('flat'))
const catalog=window.foldItems?Promise.resolve(window.foldItems):fetch('./collection.json').then(r=>r.json())
catalog.then(items=>{
 $('sup').textContent=String(items.length).padStart(2,'0')
 items.forEach((item,i)=>{
  const card=document.createElement('button')
  card.className='card'
  card.innerHTML='<span class="frame"><img alt=""></span><span class="caption"><span></span><small></small><i>↗</i></span>'
  const photo=card.querySelector('img')
  photo.src=item.photos[0]
  const color=photo.cloneNode()
  color.className='color'
  photo.after(color)
  card.querySelector('.caption span').textContent=item.title
  card.querySelector('small').textContent='ЖК / '+String(i+1).padStart(2,'0')
  card.onclick=()=>show(item)
  $('#projects').append(card);cards.push(card)
  drawProject(photo,reduced)
 })
 update()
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
