import {pageLettering} from './lettering.js'
import {emboss} from './emboss.js'
import {gallery} from './gallery.js'
import {jumpMenu} from './menu.js'
import {drafting} from './drafting.js'
import bureau from './bureau.json'

const $=s=>document.querySelector(s)
const dialog=$('dialog'), reduced=matchMedia('(prefers-reduced-motion: reduce)')
jumpMenu(reduced)
drafting(reduced)
pageLettering()
emboss($('h1'),reduced)
function updateHeader(){
 document.body.classList.toggle('compact',scrollY>5)
}
addEventListener('scroll',updateHeader,{passive:true})
updateHeader()
for(const event of ['copy','dragstart','contextmenu']){
 document.addEventListener(event,e=>{
  if(!e.target.closest('input,textarea'))e.preventDefault()
 })
}
const note=$('.stamp-title'),message=note.textContent
if(!reduced.matches){
 note.textContent=''
 const observer=new IntersectionObserver(entries=>{
  if(!entries.some(entry=>entry.isIntersecting))return
  observer.disconnect()
  note.classList.add('writing')
  let i=0
  const timer=setInterval(()=>{
   note.textContent=message.slice(0,++i)
   if(i>=message.length){
    clearInterval(timer)
    note.classList.remove('writing')
   }
  },34)
 })
 observer.observe(note)
}

$('.close').onclick=()=>dialog.close()
$('#info').onclick=()=>{
 dialog.onkeydown=null
 const article=$('article')
 article.innerHTML='<h2>Сильные стороны бизнеса</h2>'
 for(const text of bureau.copy){
  const paragraph=document.createElement('p')
  paragraph.textContent=text
  article.append(paragraph)
 }
 dialog.setAttribute('aria-label','О бюро')
 dialog.showModal()
 dialog.scrollTop=0
}
function open(item){
 const article=$('article')
 article.innerHTML='<div class="deck"></div><div class="viewer-nav"><button aria-label="Предыдущий кадр">←</button><span aria-live="polite"></span><button aria-label="Следующий кадр">→</button></div><p></p>'
 const deck=$('.deck'),nav=$('.viewer-nav')
 const detail=!item.team&&item.photos.length===1
 const photos=detail?Array(3).fill(item.photos[0]):item.photos
 photos.forEach((src,i)=>{
  const card=document.createElement('button')
  const img=new Image()
  img.src=src
  img.alt=item.title+(detail&&i?' · Фрагмент '+i:'')
  if(detail&&i)img.style.objectPosition=i===1?'left center':'right center'
  if(detail&&i)img.className='detail'
  const label=document.createElement('span')
  label.textContent=item.address||item.title
  card.append(img,label)
  card.dataset.index=i+1
  deck.append(card)
 })
 function turn(direction){
  if(direction>0)deck.prepend(deck.lastChild)
  if(direction<0)deck.append(deck.firstChild)
  for(const [i,card] of [...deck.children].entries()){
   card.inert=i!==0
   card.style.setProperty('--level',i)
   card.hidden=i>2
  }
  nav.children[1].textContent=deck.firstChild.dataset.index+' / '+photos.length
  if(direction&&!reduced.matches)deck.firstChild.animate([
   {transform:'translate(12%, 4%) rotate(5deg)',opacity:.4},{}
  ],{duration:420,easing:'ease-out'})
 }
 turn(0)
 nav.hidden=photos.length===1
 nav.firstChild.onclick=()=>turn(-1)
 deck.onclick=nav.lastChild.onclick=()=>turn(1)
 dialog.onkeydown=e=>{
  if(e.key==='ArrowRight')turn(1)
  if(e.key==='ArrowLeft')turn(-1)
 }
 $('article p').textContent=item.text||''
 dialog.setAttribute('aria-label',item.title)
 dialog.showModal()
 dialog.scrollTop=0
}

const team=window.foldItems?.team||bureau.team
team.forEach((item,i)=>item.story=bureau.copy[i+3])
gallery($('#people .album'),team,i=>open(team[i]),reduced)
const catalog=window.foldItems?Promise.resolve(window.foldItems.items):fetch('./collection.json').then(r=>r.json())
catalog.then(items=>{
 for(const counter of document.querySelectorAll('#sections sup'))counter.textContent=String(items.length).padStart(2,'0')
 items.forEach((item,i)=>item.story=bureau.copy[i]&&i<3?bureau.copy[i]:item.text)
 gallery($('#projects .album'),items,i=>open(items[i]),reduced)
}).catch(()=>$('#projects').textContent='Не удалось загрузить проекты. Обновите страницу.')
