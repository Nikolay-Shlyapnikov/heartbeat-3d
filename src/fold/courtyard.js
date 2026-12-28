const clamp=x=>Math.max(0,Math.min(1,x))
const axes=[322,451,525,636,739,845,974,1041,1242]
const tower=[355,420,477,518,555,607,646,706,770,823]
const wing=[905,944,1006,1068,1112,1154,1208]
const floors=[255,290,324,359,393,428,453,489,525,562,597,633,669,704,742]
const W=1672,H=941

// Coordinates refer to the courtyard drawing, including its stepped parapet.
function construction(ctx,t){
 function line(x,y,u,v,start,duration,width=1,ink='#484641'){
  const p=clamp((t-start)/duration)
  if(!p)return
  ctx.lineWidth=width
  ctx.strokeStyle=ink
  ctx.beginPath()
  ctx.moveTo(x,y)
  ctx.lineTo(x+(u-x)*p,y+(v-y)*p)
  ctx.stroke()
 }
 const red='#a15740'
 ctx.font='23px Caveat'
 ctx.textAlign='center'
 axes.forEach((x,i)=>{
  const at=i*.102
  ctx.setLineDash([26,7,3,7])
  line(x,822,x,66,at,.52,1.15,red)
  ctx.setLineDash([])
  line(x-7,109,x+7,95,at+.45,.09,2,red)
  if(t>at+.35){
   ctx.beginPath()
   ctx.arc(x,838,16,-Math.PI/2,Math.PI*(2*clamp((t-at-.35)/.2)-.5))
   ctx.strokeStyle=red
   ctx.stroke()
   ctx.fillStyle=red
   if(t>at+.49)ctx.fillText(i+1,x,845)
  }
 })
 line(264,102,1311,102,.38,.77,1,red)
 line(32,182,1564,161,.18,.78)
 line(75,801,1557,766,.6,.72)
 line(1635,707,1223,352,.79,.51)
 line(1492,442,1096,192,.94,.46)
 line(147,154,147,816,1,.4,1,red)
 const outline=[[322,782],[322,178],[525,175],[525,158],[636,157],[636,173],[845,171],[845,381],[1242,375],[1282,410],[1282,782]]
 outline.slice(1).forEach(([x,y],i)=>line(...outline[i],x,y,1.03+i*.105,.25,2.4))
 line(1096,378,1096,192,1.61,.3,2)
 line(1096,192,1300,192,1.85,.3,2)
 line(1300,192,1345,244,2.1,.14,2)
 line(1345,244,1345,866,2.2,.36,2)
 for(const [i,y] of [218,228,245,424,782,893].entries()){
  line(i===3?845:321,y, i<3?845:1242,y-6,1.76+i*.15,.42,2)
 }
 floors.forEach((y,i)=>{
  const at=1.94+i*.09
  line(129,y, i<5?866:1276,y-6,at,.43,1.35)
  line(139,y+7,155,y-7,at,.08,1.7,red)
  if(i===5||i===14)return
  const windows=i<6?tower:tower.concat(wing)
  windows.forEach((x,j)=>{
   const w=[420,706,1006].includes(x)?31:9
   const left=x-w,top=y+3-(x-322)*.005
   const begin=2.62+i*.102+j*.052
   line(left,top,left,top+24,begin,.095,1.6)
   line(left,top+24,x+w,top+24,begin+.08,.09)
   line(x+w,top+24,x+w,top,begin+.14,.12,1.6)
   line(x+w,top,left,top,begin+.24,.08)
   if(w>10)for(let k=-2;k<=2;k++)line(x+k*10,top,x+k*10,top+24,begin+.25,.13)
  })
 })
}

// Reveal the original pencil marks in local passes. Dark edges precede pale shading.
// Bucket pixels once so each frame only adds the ink due at that moment.
function inkPass(image){
 const paper=document.createElement('canvas')
 paper.width=W
 paper.height=H
 const ctx=paper.getContext('2d',{willReadFrequently:true})
 ctx.drawImage(image,0,0,W,H)
 const source=ctx.getImageData(0,0,W,H)
 const ink=new Uint32Array(source.data.buffer)
 const layer=ctx.createImageData(W,H)
 const pixels=new Uint32Array(layer.data.buffer)
 pixels.fill(0xffffffff)
 const heads=new Int32Array(270).fill(-1),next=new Int32Array(W*H)
 for(let y=0;y<H;y++){
  for(let x=0;x<W;x++){
   const i=y*W+x
   const tone=source.data[i*4]/255
   const offset=.13*Math.sin((x+y)*.032)+.06*Math.sin((x-y)*.08)+.15*Math.random()
   let at
   if(y>749+36*Math.sin(x*.021)||x<322||x>1345){
    // Tree crowns, street and foreground.
    at=6.4+Math.abs(x-790)*.0015+.46*Math.sin(y*.014+x*.008)
   }else if(x<=845&&y>=153){
    at=3.22+(x-322)*.0022+(y-153)*.0023
   }else if(x>845&&x<=1282&&y>=375){
    at=4.88+(x-845)*.002+(y-375)*.002
   }else if(x>=1096&&y>=190){
    at=5.52+(x-1096)*.003+(y-190)*.001
   }else at=6.6+x*.0005
   const bin=Math.min(269,Math.floor(30*(at+offset+tone*tone*.72)))
   next[i]=heads[bin]
   heads[bin]=i
  }
 }
 let frame=0
 return t=>{
  while(frame<=t*30&&frame<heads.length){
   for(let i=heads[frame++];i!==-1;i=next[i])pixels[i]=ink[i]
  }
  ctx.putImageData(layer,0,0)
  return paper
 }
}

export function courtyardFilm(parent,src,done){
 const canvas=document.createElement('canvas')
 canvas.width=W
 canvas.height=H
 canvas.className='courtyard-film'
 const ctx=canvas.getContext('2d',{alpha:false})
 ctx.fillStyle='white'
 ctx.fillRect(0,0,W,H)
 parent.append(canvas)
 const image=new Image()
 image.src=src
 let raf,stopped=false,start,last=-1,pass
 function stop(){
  stopped=true
  cancelAnimationFrame(raf)
  canvas.remove()
 }
 function finish(){stop();done()}
 function draw(now){
  start??=now
  const t=(now-start)/1000
  if(t>=11.7)return finish()
  raf=requestAnimationFrame(draw)
  if(t-last<.03)return
  last=t
  if(t>9.9){
   const f=clamp((t-9.9)/1.8)
   canvas.style.opacity=1-f*f*(3-2*f)
   return
  }
  if(t>=9){
   if(pass)ctx.drawImage(image,0,0,W,H)
   pass=null
   return
  }
  if(t>=2.9)ctx.drawImage(pass(t),0,0)
  else ctx.fillRect(0,0,W,H)
  ctx.save()
  ctx.globalAlpha=.87*clamp((7.3-t)/3.7)
  if(t<7.3)construction(ctx,t)
  ctx.restore()
 }
 image.decode().then(()=>{
  if(stopped)return
  pass=inkPass(image)
  raf=requestAnimationFrame(draw)
 }).catch(finish)
 return stop
}
