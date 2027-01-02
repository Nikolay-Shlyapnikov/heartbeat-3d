import title from './title.png'

const W=1380,H=390
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
// Time, duration, contact centre and radii, displacement.
const presses=[
 [.18,1.67,408,195,161,142,24],
 [1.56,1.78,976,195,179,156,27],
 [2.99,1.56,147,195,144,133,22],
 [3.83,1.58,740,195,172,168,26],
 [4.51,1.37,1205,195,162,143,20]
]

function relief(logo,ctx){
 ctx.drawImage(logo,48,48,1284,294)
 const mask=ctx.getImageData(0,0,W,H)
 for(let i=0;i<mask.data.length;i+=4)mask.data[i+3]*=1-mask.data[i]/255
 ctx.putImageData(mask,0,0)
 const layer=document.createElement('canvas')
 layer.width=W;layer.height=H
 const blur=layer.getContext('2d',{willReadFrequently:true})
 function profile(radius){
  blur.clearRect(0,0,W,H)
  blur.filter='blur('+radius+'px)'
  blur.drawImage(ctx.canvas,0,0)
  const data=blur.getImageData(0,0,W,H).data
  const heights=new Float32Array(W*H)
  for(let i=0;i<heights.length;i++)heights[i]=data[i*4+3]/255
  return heights
 }
 const broad=profile(19),round=profile(7),edge=profile(1)
 // Tighten the bevel only once the membrane has taken the full imprint.
 for(let i=0;i<edge.length;i++)edge[i]=smooth((edge[i]-.07)/.86)
 const z=new Float32Array(W*H)
 const frame=ctx.createImageData(W,H),rgba=frame.data
 const grain=new Float32Array(W*H)
 for(let i=0;i<grain.length;i++)grain[i]=Math.random()-.5

 return time=>{
  const lift=smooth((time-5.86)/2.75)
  const detail=smooth((time-6.57)/2.08)
  z.fill(0)
  let left=W,right=0
  for(const [at,duration,cx,cy,rx,ry,depth] of presses){
   const t=(time-at)/duration
   if(t<=0||t>=1)continue
   const force=depth*smooth(t/.46)*smooth((1-t)/.47)
   const start=Math.max(1,cx-rx),end=Math.min(W-1,cx+rx)
   left=Math.min(left,start);right=Math.max(right,end)
   for(let y=Math.max(1,cy-ry);y<Math.min(H-1,cy+ry);y++){
    const dy=(y-cy)/ry
    for(let x=start;x<end;x++){
     const i=y*W+x,dx=(x-cx)/rx
     const contact=Math.max(0,1-dx*dx-dy*dy)
     z[i]+=force*contact*contact*(.28+.67*broad[i]+.23*round[i])
    }
   }
  }
  if(lift){
   left=1;right=W-1
   for(let i=0;i<z.length;i++){
    z[i]=lift*((22-21*detail)*broad[i]+(3-.8*detail)*round[i]+17*detail*edge[i])
   }
  }
  // Light from the upper left. Sample the surface towards the light for soft occlusion.
  const step=W+1
  frame.data.fill(0)
  for(let y=1;y<H-1;y++){
   for(let x=left;x<Math.min(W-1,right+27);x++){
    const i=y*W+x,h=z[i]
    if(!h&&!z[i-5*step]&&!z[i-14*step]&&!z[i-25*step])continue
    const dx=(z[i+1]-z[i-1])*.5,dy=(z[i+W]-z[i-W])*.5
    const normal=(1+.72*dx+.94*dy)/Math.sqrt(1+dx*dx+dy*dy)
    const diffuse=Math.max(0,(z[i-5*step]||0)-h-1)*3+
     Math.max(0,(z[i-14*step]||0)-h-4)*2+Math.max(0,(z[i-25*step]||0)-h-7)*1.4
    // Close contact shadow, with a wider penumbra away from the raised edge.
    const contact=round[i-4*step]||0
    const cast=(edge[i-2*step]||0)*.4+(edge[i-4*step]||0)*.35+(edge[i-6*step]||0)*.25
    const shade=diffuse*(1-detail)+detail*(1-edge[i])*(contact*59+cast*57)
    const light=(normal-1)*(68-21*detail)-shade+h*.55+grain[i]*Math.min(5,h)
    const j=i*4
    if(light>0){
     rgba[j]=rgba[j+1]=rgba[j+2]=255
     rgba[j+3]=light*19
    }else{
     rgba[j]=55;rgba[j+1]=51;rgba[j+2]=46
     rgba[j+3]=-light*1.25
    }
   }
  }
  if(time>8.65){
   const boundary=W*(time-8.65)/1.8
   for(let i=0;i<edge.length;i++){
    const ink=edge[i]*smooth((boundary-i%W)/60)
    if(!ink)continue
    for(let k=0;k<3;k++)rgba[4*i+k]*=1-ink
    rgba[4*i+3]+=ink*(255-rgba[4*i+3])
   }
  }
  ctx.putImageData(frame,0,0)
 }
}

export function emboss(heading,reduced){
 const root=document.documentElement
 const locked=!location.hash&&!scrollY&&!reduced.matches
 const unlock=()=>root.classList.remove('opening')
 if(locked){root.classList.add('opening');setTimeout(unlock,14000)}
 const logo=new Image()
 logo.onload=()=>{
  const canvas=document.createElement('canvas')
  canvas.width=W;canvas.height=H
  canvas.setAttribute('aria-hidden','true')
  const paint=relief(logo,canvas.getContext('2d',{willReadFrequently:true}))
  heading.append(canvas)
  let start,last=-100
  function tick(now){
   start??=now
   const time=!locked||reduced.matches?11:(now-start)/1000
   if(time<10.6)requestAnimationFrame(tick)
   if(now-last<30&&time<10.6)return
   last=now
   paint(time)
   if(time>=10.6)unlock()
  }
  requestAnimationFrame(tick)
 }
 logo.onerror=()=>{unlock();heading.textContent='ГРАДОГРАФИКА'}
 logo.src=title
}
