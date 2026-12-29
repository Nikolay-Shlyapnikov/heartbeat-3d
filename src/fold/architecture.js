import {playback,loadStudy} from './playback.js'
import view from './view-study.png'
import house from './house-study.png'

const clamp=x=>Math.min(1,Math.max(0,x))
const W=1672,H=941
export function planFor(item){
 const cover=item.coverPath??item.photos[0]
 if(cover==='media/moscow/view.jpg')return {kind:'view',src:item.sketch||view}
 if(cover==='media/moscow/house.jpg')return {kind:'house',src:item.sketch||house}
 if(cover==='media/moscow/courtyard.jpg'&&item.sketch)return {kind:'court',src:item.sketch}
}

// Coordinates in a 640 x 360 study of each camera angle.
function plan(kind){
 const strokes=[]
 function line(x,y,u,v,start,duration=.32,weight=.65,opacity=.82){
  strokes.push({x,y,u,v,start,duration,weight,opacity})
 }
 function path(points,start,step=.17,weight=.85){
  for(let i=1;i<points.length;i++)line(...points[i-1],...points[i],start+(i-1)*step,step*1.35,weight)
 }
 function opening(x,y,w,h,dy,t){
  path([[x,y],[x,y+h],[x+w,y+h+dy],[x+w,y+dy],[x,y]],t,.055,.55)
  if(w>9)line(x+w*.5,y+dy*.5,x+w*.5,y+h+dy*.5,t+.21,.13,.42)
  if(w>20)line(x,y+h*.68,x+w,y+h*.68+dy,t+.25,.13,.45)
 }
 const detail=kind==='house',wide=kind==='view'
 const guides=detail?[[0,167,640,220],[338,0,338,339],[0,341,640,306],[0,91,640,175],[521,0,521,327]]:
 wide?[[63,94,550,28],[462,15,462,299],[36,279,585,261],[159,48,159,310],[409,0,559,118]]:
 [[25,71,417,64],[125,39,125,325],[43,307,592,291],[324,28,324,326],[396,21,557,192]]
 guides.forEach((g,i)=>line(...g,.05+i*.23,.81,.58,.36))
 if(detail){
  path([[0,166],[339,193],[522,208],[640,217]],1.5,.34)
  path([[0,340],[640,306]],1.9,.63)
  for(const [i,x] of [338,359,521,527,297].entries())line(x,193+(x-338)*.08,x,-1,1.64+i*.18,.58,1)
  for(const [i,y] of [173,183,202,210].entries())line(0,y,640,y+47-i*5,2.4+i*.12,.72)
  for(const [i,x] of [26,76,121,192,216,277,306,358,381,420,438,476,493,527,558,591,607].entries()){
   line(x,205+x*.055,x,334-x*.05,2.8+i*.055,.43)
  }
  const bays=[[37,1,36,60],[128,23,60,52],[217,40,53,48],[298,-2,32,39],[376,0,42,42],[438,13,35,39],[488,25,31,37],[562,44,24,34],[607,53,18,31]]
  bays.forEach(([x,y,w,h],j)=>{
   for(let r=0;r<3;r++){
    const top=y+r*(94-x*.061)
    if(top+h>174+x*.067)continue
    const t=3.45+r*.45+j*.14
    opening(x,top,w,h,w*(.19-r*.046),t)
    if(x===376){
     const b=top+h+7
     path([[401,b],[401,b+10],[428,b+13],[428,b+2],[410,b-2],[401,b]],t+.25,.06)
     for(let k=405;k<428;k+=3)line(k,b+1,k,b+11,t+.52,.16,.5)
    }
   }
  })
  for(const [j,x] of [27,217,306,381,438,559].entries())opening(x,207+x*.056,x<300?48:37,104-x*.07,2,5+j*.13)
  path([[117,332],[117,308],[151,309],[162,320],[162,331]],5.8,.1)
  path([[0,352],[238,342],[640,312]],6,.31,.52)
 }else{
  const faces=wide?[[159,81,462,40,275,265,20,20],[462,40,475,51,265,264,2,20],[475,97,528,90,264,262,6,16]]:
   [[124,69,324,66,300,298,12,16],[324,146,475,144,298,297,9,10],[421,75,495,74,144,144,5,4],[25,153,67,157,301,302,4,10]]
  faces.forEach(([x,y,u,v,b,c,cols,rows],i)=>{
   const at=1.48+i*.34
   path([[x,b],[x,y],[u,v],[u,c],[x,b]],at,.21)
   const Y=(p,r)=>(y+(v-y)*p)*(1-r)+(b+(c-b)*p)*r
   for(let r=1;r<rows;r++)line(x,Y(0,r/rows),u,Y(1,r/rows),3.12+r*.05+i*.1,.38,.38,.52)
   for(let j=0;j<cols;j++){
    const p=(j+.18)/cols,w=(u-x)/cols*.58
    const X=x+(u-x)*p
    if(j%3===0)line(X,Y(p,0),X,Y(p,1),2.95+p*.78,.41,.53)
    for(let r=0;r<rows;r++){
     const q=(r+.25)/rows,top=Y(p,q)
     opening(X,top,w,Y(p,q+.55/rows)-top,Y(p+w/(u-x),q)-top,3.7+p*1.15+q*1.18+i*.18)
    }
   }
  })
  if(wide){
   path([[475,96],[518,87],[534,102],[534,259],[475,264]],2.42)
   path([[0,289],[108,289],[332,360]],5.62,.35)
   path([[640,304],[388,288],[485,270],[539,265]],5.9,.24,.55)
  }else{
   path([[201,68],[201,61],[244,61],[244,68]],2.52)
   path([[475,144],[488,157],[488,304],[515,316],[515,94],[495,74]],2.69,.14)
  }
  const trees=wide?[[39,289,208],[132,287,145],[340,281,117],[421,276,51],[615,275,246]]:[[74,314,63],[197,323,55],[278,321,58],[399,328,73],[577,320,99]]
  trees.forEach(([x,y,h],i)=>{
   line(x,y,x-3,y-h*.74,5.25+i*.16,.54,1)
   for(let k=0;k<9;k++){
    const side=k%2?1:-1,level=k/9
    const a=x-3*level,b=y-h*(.32+.46*level)
    const u=a+side*h*(.13+.05*Math.sin(k*17)),v=b-h*.16
    const at=5.36+i*.13+k*.055
    path([[a,b],[a+(u-a)*.32,b-h*.09],[u,v]],at,.12,.48)
    for(let j=0;j<7;j++){
     const px=u+side*h*.055*Math.sin(j*2.7),py=v-h*.018*j
     line(u,v,px,py,at+.19+j*.025,.12,.42,.6)
     for(let m=0;m<6;m++){
      const angle=m*1.047,r=h*(.035+.016*Math.sin(k+j*7+m*12))
      line(px+r*Math.cos(angle),py+r*Math.sin(angle),px+r*Math.cos(angle+.86),py+r*Math.sin(angle+.86),at+.26+j*.025+m*.013,.072,.46,.58)
     }
    }
   }
  })
 }
 return strokes.sort((a,b)=>a.start-b.start)
}

// Accumulate strokes once. Each pencil point advances along its own edge.
function draft(strokes){
 const sheet=document.createElement('canvas')
 sheet.width=W;sheet.height=H
 const ctx=sheet.getContext('2d')
 ctx.scale(W/640,H/360)
 ctx.strokeStyle='#393632'
 ctx.lineCap='round'
 return t=>{
  for(const s of strokes){
   if(t<s.start)break
   const a=s.progress||0,b=clamp((t-s.start)/s.duration)
   if(b<=a)continue
   ctx.globalAlpha=s.opacity
   ctx.lineWidth=s.weight*1.35
   ctx.beginPath()
   ctx.moveTo(s.x+(s.u-s.x)*a,s.y+(s.v-s.y)*a)
   ctx.lineTo(s.x+(s.u-s.x)*b,s.y+(s.v-s.y)*b)
   ctx.stroke()
   s.progress=b
  }
  return sheet
 }
}

// Dark graphite appears first. Follow the facade, then fill the foreground.
function shading(image,kind){
 const sheet=document.createElement('canvas')
 sheet.width=W;sheet.height=H
 const ctx=sheet.getContext('2d',{willReadFrequently:true})
 ctx.drawImage(image,0,0,W,H)
 const original=ctx.getImageData(0,0,W,H)
 const ink=new Uint32Array(original.data.buffer)
 const layer=ctx.createImageData(W,H)
 const pixels=new Uint32Array(layer.data.buffer)
 pixels.fill(0xffffffff)
 const heads=new Int32Array(96).fill(-1),next=new Int32Array(W*H)
 for(let y=0;y<H;y++){
  for(let x=0;x<W;x++){
   const i=y*W+x,u=x/W,v=y/H
   const outside=kind==='house'?v>.88:(u<.21||u>.82||v>.79)
   const tone=original.data[i*4]/255
   const local=.043*Math.sin((x+y)*.032)+.024*Math.sin((x-y)*.08)+.055*Math.random()
   const at=clamp(.05+.34*u+.18*v+.33*tone+local+(outside ? .19 : 0))
   const bin=Math.floor(at*95)
   next[i]=heads[bin]
   heads[bin]=i
  }
 }
 let frame=0
 return fraction=>{
  while(frame<=fraction*95&&frame<heads.length){
   for(let i=heads[frame++];i!==-1;i=next[i])pixels[i]=ink[i]
  }
  ctx.putImageData(layer,0,0)
  return sheet
 }
}

export function architectureFilm(parent,{kind,src},done,color){
 const clock=playback()
 const controller=new AbortController()
 const canvas=document.createElement('canvas')
 canvas.width=W;canvas.height=H
 const ctx=canvas.getContext('2d',{alpha:false})
 ctx.fillStyle='white'
 ctx.fillRect(0,0,W,H)
 parent.append(canvas)
 const pencil=draft(plan(kind))
 let image,stopped=false,last=-1,shade
 function stop(){
  stopped=true
  clock.stop()
  controller.abort()
  canvas.remove()
  shade=null
 }
 function finish(){stop();done()}
 function draw(t){
  if(t>=13.5)return finish()
  if(t-last<.03)return
  last=t
  if(t>=9.6){
   if(shade){ctx.drawImage(image,0,0,W,H);shade=null}
   if(t>=11.35)color()
   const f=clamp((t-11.35)/2.15)
   canvas.style.opacity=1-f*f*(3-2*f)
   return
  }
  if(t>=6.35)ctx.drawImage(shade((t-6.35)/3.25),0,0)
  else ctx.fillRect(0,0,W,H)
  ctx.globalAlpha=clamp((9.3-t)/2.35)
  ctx.drawImage(pencil(t),0,0)
  ctx.globalAlpha=1
 }
 loadStudy(src,controller.signal).then(result=>{
  image=result
  if(stopped)return
  shade=shading(image,kind)
  clock.start(draw)
 }).catch(()=>{if(!stopped)finish()})
 return {stop,visible:clock.visible}
}
