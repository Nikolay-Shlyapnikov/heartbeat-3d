export function comparison(frame,sketch,reduced){
 const layer=frame.querySelector('.compare'),slider=layer.querySelector('input')
 const caption=frame.nextElementSibling.querySelector('span')
 layer.querySelector('img').src=sketch
 function set(value,ease=false){
  slider.value=value
  layer.classList.toggle('returning',ease&&!reduced.matches)
  layer.style.setProperty('--split',slider.value+'%')
 }
 slider.oninput=()=>set(slider.value)
 const point=e=>{
  const rect=slider.getBoundingClientRect()
  set(100*(e.clientX-rect.left)/rect.width)
 }
 slider.onpointerdown=e=>{
  e.preventDefault()
  slider.focus({preventScroll:true})
  slider.setPointerCapture(e.pointerId)
  point(e)
 }
 slider.onpointermove=e=>{if(e.pointerType==='mouse'||slider.hasPointerCapture(e.pointerId))point(e)}
 slider.onpointerup=slider.onpointercancel=slider.onpointerleave=()=>set(0,true)
 slider.onblur=()=>set(0,true)
 return visible=>{
  layer.hidden=!visible
  set(0)
  caption.textContent=visible?'↔ Сравнить с эскизом':'Вид со двора'
 }
}

function contact(){
 const form=document.querySelector('.stamp'),out=form.querySelector('output'),submit=form.querySelector('button')
 if(location.protocol==='file:'||location.hostname.endsWith('.github.io')){
  submit.disabled=true
  out.textContent='В демоверсии отправка недоступна.'
 }
 form.onsubmit=async e=>{
  e.preventDefault()
  if(submit.disabled)return
  submit.disabled=true
  out.textContent='Отправляем…'
  try{
   const response=await fetch(form.action,{method:'POST',headers:{'Content-Type':'application/json','X-Editor':'1'},body:JSON.stringify(Object.fromEntries(new FormData(form)))})
   const result=await response.json()
   if(response.ok&&result.ok){
    form.reset()
    out.textContent='Спасибо! Заявка принята.'
   }else out.textContent=result.error||'Не удалось отправить заявку.'
  }catch{out.textContent='Не удалось отправить заявку. Попробуйте позже.'}
  finally{submit.disabled=false}
 }
}

// Single-line pen paths for the three section titles, in a 42-unit writing grid.
const pen={
 К:[30,'M8 3L6 36 M29 3Q19 13 7 20Q16 16 21 29Q24 35 30 34'],
 а:[21,'M17 20C12 10 0 23 3 33Q7 39 17 18Q13 42 23 31'],
 к:[19,'M5 18L3 35M17 17L4 27Q10 22 13 31Q15 36 21 32'],
 м:[27,'M1 34Q4 29 6 18L12 33L23 17Q18 40 29 31'],
 ы:[27,'M5 18L3 33Q19 36 16 26Q14 21 4 28M23 18Q18 41 29 31'],
 р:[21,'M6 17L3 47M5 28Q15 8 19 21Q20 33 6 34L22 32'],
 б:[21,'M20 3C14 9 2 0 3 28C3 44 24 30 17 19Q10 14 4 28'],
 о:[20,'M16 19C9 11 -3 35 8 35C17 35 21 15 13 19Q12 25 21 23'],
 т:[30,'M2 32L5 18L4 33Q17 5 14 32Q28 4 24 28Q22 39 31 31'],
 е:[18,'M3 28C27 21 12 9 5 23Q-2 43 20 30'],
 С:[29,'M25 11C30 -9 2 7 4 29Q6 43 28 27'],
 у:[20,'M4 17Q1 52 18 18C18 40 11 54 3 46Q-2 41 21 31'],
 д:[23,'M15 19C6 12 -2 39 9 33Q13 30 17 19L15 34M0 41L2 34L21 33L20 41'],
 н:[21,'M5 17L3 35M4 27L17 24M18 17Q13 40 23 31'],
 и:[21,'M5 17Q-1 51 18 17Q12 42 23 31'],
 п:[21,'M3 34L5 17L4 31Q19 4 17 28Q15 40 22 31'],
 ' ':[14,'']
}
const svgNS='http://www.w3.org/2000/svg'
function svg(tag,attrs){
 const node=document.createElementNS(svgNS,tag)
 for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value)
 return node
}
function write(title){
 const text=title.textContent
 if([...text].some(c=>!pen[c]))return
 const ink=svg('svg',{'aria-hidden':true,class:'ink'})
 let x=10,delay=0
 for(const c of text){
  const [width,d]=pen[c]
  if(d){
   const path=svg('path',{d,transform:'translate('+x+' '+Math.sin(x)*.75+') skewX(-11)',pathLength:1})
   path.style.animationDelay=delay+'ms'
   ink.append(path)
  }
  x+=width
  delay+=width*5
 }
 ink.setAttribute('viewBox','0 0 '+(x+6)+' 55')
 ink.style.width=(x+6)/44+'em'
 const line=svg('path',{d:'M5 48 Q'+x*.4+' 43 '+x+' 46',pathLength:1,class:'underline'})
 line.style.animationDelay=delay+100+'ms'
 ink.append(line)
 title.classList.add('script-title')
 title.append(ink)
}

function blueprint(section,index){
 const sheet=svg('svg',{viewBox:'0 0 640 420',class:'floor-plan','aria-hidden':true})
 const walls='M99 81H554V331H99Z M105 87H548V325H105Z M268 85V198H105 M268 326V273 M268 236V196 M412 85V208H548 M412 249V326 M340 84V209H377 M175 198V147H268 M99 112H55V290H99 M60 116V284H99'
 const paths=[
 'M22 84H608 M18 327H608 M102 22V384 M551 22V384 M268 21V384 M412 21V384',
 'M80 49H576 M94 57L110 41 M260 57L276 41 M404 57L420 41 M543 57L559 41 M582 63V352 M574 92L590 76 M574 335L590 319',
 walls,
 'M268 235H230A38 38 0 0 0 268 273 M412 249H453A41 41 0 0 0 412 208 M340 209V246A37 37 0 0 0 377 209 M118 306V227H209V306Z M122 300H163V280H122Z M166 300H205V280H166Z M424 99H534V174H424Z M432 105V168 M446 105V168 M460 105V168 M474 105V168 M488 105V168 M502 105V168 M516 105V168 M530 105V168',
 'M12 372L619 16 M27 21L594 384 M47 211H613'
 ]
 if(index===1){
  paths[2]='M65 320L65 148L264 60L564 161V320L264 365Z M264 60V365 M65 175L264 96L564 186 M65 215L264 155L564 219 M65 253L264 222L564 256 M65 290L264 291L564 290'
  paths[3]='M98 134V327 M151 110V339 M210 84V353 M335 84V354 M394 104V345 M456 125V336 M512 144V328'
  paths[4]='M2 342L614 94 M18 0L610 176 M19 311L462 410'
 }
 if(index===2){
  paths[2]='M68 318H590 M94 317V119H214V64H385V206H534V318 M100 318V125H220V70H379V212H528V318'
  paths[3]=Array.from({length:6},(_,row)=>Array.from({length:12},(_,col)=>{
   if(row===0&&col<3||row<3&&col>7)return ''
   return 'M'+(114+col*35)+' '+(83+row*38)+'h17v24h-17Z'
  }).join('')).join('')
  paths[4]='M26 340H609 M60 351H580 M31 64H455 M94 34V373 M534 152V369'
 }
 paths.forEach((d,i)=>{
  const path=svg('path',{d,pathLength:1})
  path.style.animationDelay=(i*.27)+'s'
  sheet.append(path)
 })
 ;[102,268,412,551].forEach((cx,i)=>{
  const label=svg('text',{x:cx,y:401,'text-anchor':'middle'})
  label.textContent=String(i+1)
  sheet.append(svg('circle',{cx,cy:395,r:13}),label)
 })
 const note=svg('text',{x:115,y:27})
 note.textContent=['План этажа','Эскиз','Фасад'][index]
 sheet.append(note)
 section.prepend(sheet)
}
export function drafting(reduced){
 contact()
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries){
   if(!entry.isIntersecting)continue
   entry.target.classList.add('drawn')
   observer.unobserve(entry.target)
  }
 },{rootMargin:'0px 0px -9% 0px'})
 document.querySelectorAll('#process,#team,#contact').forEach((section,i)=>{
  if(!reduced.matches)write(section.querySelector('h2'))
  blueprint(section,section.id==='contact'?2:i)
  observer.observe(section)
 })
 observer.observe(document.querySelector('.stamp'))
}
