export function jumpMenu(reduced){
 const header=document.querySelector('header')
 const nav=header.querySelector('nav')
 const toggle=header.querySelector('#toggle')
 const marker=header.querySelector('.jump')
 const trace=header.querySelector('path')
 const links=[...nav.children]
 const sections=links.filter(link=>link.hash).map(link=>document.querySelector(link.hash))
 const narrow=matchMedia('(max-width:760px)')
 const dialog=document.querySelector('dialog')
 const image=header.querySelector('.brand img').cloneNode()
 image.alt=''
 marker.append(image)
 let opened=false,hover,focus,active,target,flight,trail,placedX,placedY
 function place(animate=true){
  const next=narrow.matches&&!opened?toggle:hover||focus||active
  if(target===next&&animate)return
  const box=next.getBoundingClientRect()
  const x=box.left+(next===toggle?10: -marker.offsetWidth-7)
  const y=box.top+(box.height-marker.offsetHeight)/2
  if(target===next&&x===placedX&&y===placedY)return
  placedX=x;placedY=y
  const old=marker.getBoundingClientRect()
  const dx=old.left-x,dy=old.top-y
  const distance=Math.hypot(dx,dy)
  flight?.cancel()
  trail?.cancel()
  marker.style.transform='translate('+x+'px,'+y+'px)'
  marker.hidden=false
  for(const link of links)link.classList.toggle('marked',next===link)
  const jump=target&&animate&&!reduced.matches&&distance>3
  target=next
  if(!jump)return
  const duration=Math.min(560,300+distance*.48)
  const rise=Math.min(24,y-3,distance*.15)
  const drift=Math.abs(dy)>Math.abs(dx)?-16:0
  const sign=Math.sign(-dx)||1
  const keyframes=[]
  for(let n=0;n<=16;n++){
   const t=n/16,arc=4*t*(1-t)
   const left=dx*(1-t)+drift*arc,top=dy*(1-t)-rise*arc
   keyframes.push({transform:'translate('+(x+left)+'px,'+(y+top)+'px) rotate('+sign*18*Math.sin(t*2*Math.PI)+'deg) scale('+(1+.1*arc)+')'})
  }
  flight=marker.animate(keyframes,{duration,easing:'cubic-bezier(.36,.02,.28,1)'})
  const cx=x+marker.offsetWidth/2,cy=y+marker.offsetHeight*.76
  trace.setAttribute('d','M'+(cx+dx)+' '+(cy+dy)+' Q'+(cx+dx/2+2*drift)+' '+(cy+dy/2-2*rise)+' '+cx+' '+cy)
  trail=trace.animate([{strokeDashoffset:1,opacity:0},{strokeDashoffset:.15,opacity:.43,offset:.55},{strokeDashoffset:0,opacity:0}],{duration:duration*1.35})
 }
 function current(){
  const index=sections.findLastIndex(section=>section.getBoundingClientRect().top<=innerHeight*.42)
  const section=links[Math.max(0,index)]
  if(active===section)return
  active=section
  for(const link of links){
   if(link===active)link.setAttribute('aria-current','location')
   else link.removeAttribute('aria-current')
  }
  place()
 }
 function expand(value){
  opened=value
  hover=focus=null
  header.classList.toggle('expanded',value)
  toggle.setAttribute('aria-expanded',String(value))
  toggle.textContent=value?'Закрыть ×':'Меню'
  place()
 }
 toggle.onclick=()=>expand(!opened)
 for(const link of links){
  link.onpointerenter=e=>{if(e.pointerType!=='touch'){hover=link;place()}}
  link.onfocus=()=>{if(link.matches(':focus-visible')){focus=link;place()}}
  link.onblur=()=>{focus=null;place()}
  link.addEventListener('click',()=>{
   if(opened)expand(false)
   else{hover=link;place()}
  })
 }
 nav.onpointerleave=()=>{hover=null;place()}
 document.addEventListener('pointerdown',e=>{if(opened&&!header.contains(e.target))expand(false)})
 header.addEventListener('focusout',e=>{if(opened&&e.relatedTarget&&!header.contains(e.relatedTarget))expand(false)})
 header.addEventListener('transitionend',e=>{if(e.target===header&&e.propertyName==='height')place(false)})
 header.querySelector('.brand').addEventListener('click',()=>{if(opened)expand(false)})
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&opened){expand(false);toggle.focus()}
 })
 dialog.addEventListener('close',()=>{hover=focus=null;place()})
 narrow.onchange=()=>{expand(false);place(false)}
 const resize=new ResizeObserver(()=>{
  if(flight?.playState==='running')flight.finished.then(()=>place(false),()=>{})
  else place(false)
 })
 resize.observe(header)
 resize.observe(nav)
 resize.observe(toggle)
 addEventListener('scroll',current,{passive:true})
 document.fonts.ready.then(()=>place(false))
 current()
}
