import title from './title.png'
import {gallery} from './gallery.js'
import {jumpMenu} from './menu.js'
import {drafting} from './drafting.js'
const $=s=>document.querySelector(s)
const heading=$('h1'), dialog=$('dialog'), reduced=matchMedia('(prefers-reduced-motion: reduce)')
jumpMenu(reduced)
drafting(reduced)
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
  letter.style.cssText='--left:'+edges[i]/6.42+'%;--right:'+(642-end)/6.42+'%;--delay:'+(.15+i*.16)+'s'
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
function updateHeader(){
 document.body.classList.toggle('compact',scrollY>5)
}
addEventListener('scroll',updateHeader,{passive:true})
updateHeader()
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
  article.replaceChildren(h,p)
  if(items.length>1)article.append(controls)
  item.photos.forEach((src,i)=>{
   const img=new Image()
   img.loading='lazy';img.alt=item.title+' · '+(i+1);img.src=src
   article.append(img)
  })
  dialog.setAttribute('aria-label',item.title)
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
 }
 dialog.addEventListener('keydown',e=>{
  if(!dialog.querySelector('.viewer-nav'))return
  if(e.key==='ArrowRight')open(current+1)
  if(e.key==='ArrowLeft')open(current-1)
 })
 gallery($('.album'),items,open,reduced)
}).catch(()=>$('#projects').textContent='Не удалось загрузить проекты. Обновите страницу.')
