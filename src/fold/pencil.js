import {lineStudy} from './line-study.js'

const paper='#f0eee9'

function surface(width,height){
 const canvas=document.createElement('canvas')
 canvas.width=width
 canvas.height=height
 return canvas.getContext('2d')
}

// Score long, consistent contrast changes along potential roof and window lines.
function findGuides(photo,width,height){
 const w=240,h=135
 const sample=surface(w,h)
 sample.drawImage(photo,0,0,w,h)
 const pixels=sample.getImageData(0,0,w,h).data
 const gray=new Uint8Array(w*h)
 for(let i=0;i<gray.length;i++){
  const j=i*4
  gray[i]=pixels[j]*.3+pixels[j+1]*.59+pixels[j+2]*.11
 }
 function scan(vertical){
  const length=vertical?h:w, count=vertical?w:h
  const step=vertical?1:w
  const candidates=[]
  for(let mid=1;mid<count-1;mid++){
   let best=0,line
   for(let k=-16;k<=16;k++){
    const slope=k/length*2
    let score=0,first=length,last=0
    for(let x=0;x<length;x++){
     const y=Math.round(mid+slope*(x-length/2))
     if(y<1||y>=count-1)continue
     const i=vertical?x*w+y:y*w+x
     const diff=gray[i+step]-gray[i-step]
     if(Math.abs(diff)<16)continue
     score+=Math.max(-80,Math.min(80,diff))
     first=Math.min(first,x)
     last=x
    }
    if(Math.abs(score)>best){
     best=Math.abs(score)
     line={mid,slope,first,last,score:best/length}
    }
   }
   if(best>length*3)candidates.push(line)
  }
  const chosen=[]
  for(const line of candidates.sort((a,b)=>b.score-a.score)){
   if(chosen.some(other=>Math.abs(other.mid-line.mid)<count/24))continue
   const point=x=>{
    const y=line.mid+line.slope*(x-length/2)
    return vertical?[y*width/w,x*height/h]:[x*width/w,y*height/h]
   }
   chosen.push({...line,points:[...point(line.first-4),...point(line.last+4)]})
   if(chosen.length===11)break
  }
  return chosen
 }
 return [...scan(false),...scan(true)].sort((a,b)=>b.score-a.score).map(line=>line.points)
}

// Sweep the visible crop along parallel diagonals, reversing at each edge.
// The mask keeps finished graphite marks so only one tip moves per frame.
function pencilPath(frame,w,h){
 const mask=surface(w,h)
 const scale=Math.max(frame.clientWidth/w,frame.clientHeight/h)
 const width=frame.clientWidth/scale,height=frame.clientHeight/scale
 const left=(w-width)/2,top=(h-height)/2
 const slope=.76
 const bands=Math.max(2,Math.min(5,Math.round(width/height*1.7)))
 const band=width/bands
 const extent=height+slope*band
 const rows=38
 const step=extent/rows
 const strokes=[]
 for(let b=0;b<bands;b++){
  for(let i=0;i<rows;i++){
   const row=b%2?rows-1-i:i
   const intercept=(row+.5)*step+slope*band*b
   const rough=()=>band*(.015+.14*Math.random())
   const x0=Math.max(0,(intercept-height)/slope,b*band-rough())
   const x1=Math.min(width,intercept/slope,(b+1)*band+rough())
   const start=i%2?x1:x0,end=i%2?x0:x1
   const fibers=[]
   for(let j=0;j<38;j++){
    const offset=(j/37-.5)*step*1.45
    fibers.push({offset,tilt:(Math.random()-.5)*step*.21,
     pressure:.28+Math.random()*.68,size:step*(.024+Math.random()*.053),
     lag:Math.random()*.08})
   }
   strokes.push({start,end,intercept,fibers})
  }
 }
 let cursor=0
 mask.translate(left,top)
 mask.lineCap='round'
 return progress=>{
  const target=progress*strokes.length
  while(cursor<target){
   const index=Math.floor(cursor)
   const next=Math.min(target,index+1)
   const {start,end,intercept,fibers}=strokes[index]
   const point=(p,offset,tilt)=>{
    const x=start+(end-start)*p
    return [x,intercept-slope*x+offset+tilt*p]
   }
   for(const {offset,tilt,pressure,size,lag} of fibers){
    const from=Math.max(0,(cursor-index-lag)/(1-lag))
    const to=Math.max(0,(next-index-lag)/(1-lag))
    if(to<=from)continue
    mask.beginPath()
    mask.moveTo(...point(from,offset,tilt))
    mask.lineTo(...point(to,offset,tilt))
    mask.lineWidth=size
    mask.globalAlpha=pressure
    mask.stroke()
   }
   cursor=next
  }
  return mask.canvas
 }
}

// Erase the ink to expose the perfectly registered photograph underneath.
function enableBrush(frame,ctx){
 const {width:w,height:h}=ctx.canvas
 ctx.setTransform(1,0,0,1,0,0)
 ctx.globalCompositeOperation='destination-out'
 const tip=surface(160,160)
 const gradient=tip.createRadialGradient(80,80,24,80,80,80)
 gradient.addColorStop(0,'black')
 gradient.addColorStop(1,'transparent')
 tip.fillStyle=gradient
 tip.fillRect(0,0,160,160)
 let last,down,dragged=false
 function paint(event){
  const box=frame.getBoundingClientRect()
  const scale=Math.max(box.width/w,box.height/h)
  const x=w/2+(event.clientX-box.left-box.width/2)/scale
  const y=h/2+(event.clientY-box.top-box.height/2)/scale
  const radius=Math.min(135,Math.max(52,box.width*.095))/scale
  const from=last||{x,y}
  const steps=Math.max(1,Math.ceil(Math.hypot(x-from.x,y-from.y)/(radius*.24)))
  for(let i=1;i<=steps;i++){
   ctx.drawImage(tip.canvas,from.x+(x-from.x)*i/steps-radius,
    from.y+(y-from.y)*i/steps-radius,2*radius,2*radius)
  }
  last={x,y}
 }
 frame.classList.add('ready')
 frame.onpointerdown=e=>{
  down={x:e.clientX,y:e.clientY}
  dragged=false
  last=null
 }
 frame.onpointermove=e=>{
  if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>7)dragged=true
  if(e.pointerType!=='touch'||dragged)paint(e)
 }
 frame.onpointerleave=frame.onpointercancel=frame.onpointerup=()=>{last=down=null}
 frame.onclick=e=>{if(dragged&&e.detail)e.stopPropagation()}
}

export function drawProject(photo,reduced){
 if(!window.IntersectionObserver)return
 const frame=photo.parentElement
 frame.classList.add('waiting-for-drawing')
 const observer=new IntersectionObserver(async ([entry])=>{
  if(entry.intersectionRatio<.23)return
  observer.disconnect()
  try{
   await photo.decode()
   const limit=innerWidth<700?1280:1600
   const ratio=Math.min(2,limit/Math.max(photo.naturalWidth,photo.naturalHeight))
   const w=Math.max(1,Math.round(photo.naturalWidth*ratio))
   const h=Math.max(1,Math.round(photo.naturalHeight*ratio))
   const ctx=surface(w,h)
   ctx.fillStyle='white'
   ctx.fillRect(0,0,w,h)
   ctx.drawImage(photo,0,0,w,h)
   const shade=lineStudy(ctx.canvas)
   const guides=findGuides(photo,700,394)
   const trace=pencilPath(frame,w,h)
   const drawing=surface(w,h)
   ctx.canvas.className='drawing'
   ctx.canvas.setAttribute('aria-hidden','true')
   frame.append(ctx.canvas)
   ctx.scale(w/700,h/394)
   const start=performance.now()
   const clamp=t=>Math.max(0,Math.min(1,t))
   function tick(now){
    const t=(now-start)/1000
    if(reduced.matches||t>=6.5){
     ctx.drawImage(shade,0,0,700,394)
     enableBrush(frame,ctx)
     return
    }
    ctx.fillStyle=paper
    ctx.fillRect(0,0,700,394)
    ctx.lineWidth=.46
    ctx.strokeStyle='rgba(52,50,45,'+(.62-.43*clamp((t-1)/2))+')'
    guides.forEach(([x,y,a,b],i)=>{
     const p=clamp((t-i*.049)*3.2)
     ctx.beginPath()
     ctx.moveTo(x,y)
     ctx.lineTo(x+(a-x)*p,y+(b-y)*p)
     ctx.stroke()
    })
    if(t>.72){
     drawing.globalCompositeOperation='copy'
     drawing.drawImage(trace(clamp((t-.72)/5.5)),0,0)
     drawing.globalCompositeOperation='source-in'
     drawing.drawImage(shade,0,0)
     ctx.drawImage(drawing.canvas,0,0,700,394)
     if(t>6.1){
      ctx.globalAlpha=clamp((t-6.1)/.4)
      ctx.drawImage(shade,0,0,700,394)
      ctx.globalAlpha=1
     }
    }
    requestAnimationFrame(tick)
   }
   tick(start)
  }catch(error){
   frame.querySelector('.drawing')?.remove()
   console.warn('Не удалось подготовить рисунок',error)
  }finally{frame.classList.remove('waiting-for-drawing')}
 },{threshold:.23})
 observer.observe(frame)
}
