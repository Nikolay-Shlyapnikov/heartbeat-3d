import {lineStudy} from './line-study.js'

self.onmessage=({data:{image,settings,animate,focus}})=>{
 try{
  if(focus){
   const {order,paths,shadows}=sequence(image,focus)
   self.postMessage({order,paths,shadows},[order.buffer,paths.buffer,shadows.buffer])
   return
  }
  if(animate){
   const lines=[]
   lineStudy(image,(...mark)=>lines.push(mark),settings)
   // Establish the long facade edges before the shorter details.
   const length=([x,y,a,b])=>(a-x)**2+(b-y)**2
   lines.sort((a,b)=>length(b)-length(a))
   const strokes=new Float32Array(lines.flat())
   self.postMessage({strokes},[strokes.buffer])
   return
  }
  const result=lineStudy(image,null,settings).transferToImageBitmap()
  self.postMessage(result,[result])
 }catch{
  self.postMessage(null)
 }finally{
  image.close()
 }
}

// Follow connected graphite marks on the actual illustration. Each pixel is
// scheduled once. Thin contours come first, dense areas get a second pass.
function sequence(image,[fx,fy]){
 const {width:w,height:h}=image
 const ctx=new OffscreenCanvas(w,h).getContext('2d')
 ctx.drawImage(image,0,0)
 const pixels=new Uint32Array(ctx.getImageData(0,0,w,h).data.buffer)
 const n=w*h,kind=new Uint8Array(n),order=new Uint32Array(n)
 const light=i=>pixels[i]&255
 const r=Math.max(2,Math.round(Math.max(w,h)/320))
 for(let i=0;i<n;i++){
  const value=light(i)
  if(value>242)continue
  const edge=Math.max(light(i-r),light(i+r),light(i-r*w),light(i+r*w))
  kind[i]=value<198&&edge>205?1:2
 }
 // Start near the eyes or working hands. Local walks follow long lines
 // beyond a block before the pencil moves to another part of the sheet.
 const blocks=[]
 for(let y=0;y<h;y+=32)for(let x=0;x<w;x+=32){
  blocks.push({x,y,d:Math.hypot(x+16-w*fx,y+16-h*fy)+18*Math.sin(x*.021+y*.032)})
 }
 blocks.sort((a,b)=>a.d-b.d)
 const steps=[1,1+w,w,w-1,-1,-1-w,-w,1-w]
 const turns=[0,1,-1,2,-2,3,-3,4]
 const contours=[]
 let count=0
 function follow(i){
  const start=count
  let direction=0
  while(true){
   order[count++]=i
   kind[i]=0
   let next=-1
   for(const turn of turns){
    const d=(direction+turn+8)%8,j=i+steps[d]
    if(kind[j]===1&&Math.abs(i%w-j%w)<=1){
     direction=d
     next=j
     break
    }
   }
   if(next<0)break
   i=next
  }
  if(count-start>=4)contours.push({start,end:count})
 }
 for(const block of blocks){
  for(let y=block.y;y<Math.min(h,block.y+32);y++){
   for(let x=block.x;x<Math.min(w,block.x+32);x++){
    const i=y*w+x
    if(kind[i]===1)follow(i)
   }
  }
 }
 // Lead with a few sustained lines, then fill in the nearby shorter marks.
 const scale=Math.max(w,h)
 const main=contours.filter(c=>c.end-c.start>scale*.065).slice(0,26)
 const paths=[]
 for(const [index,c] of main.entries()){
  c.lead=true
  paths.push(c.start,c.end,index*1.65/main.length)
 }
 for(const [index,c] of contours.entries()){
  if(!c.lead)paths.push(c.start,c.end,1.65+2.55*index/contours.length)
 }

 // Follow diagonal runs of graphite in the shaded areas. Adjacent runs
 // reverse direction like a pencil travelling back and forth.
 const runs=[]
 for(let d=0;d<w+h-1;d+=2){
  const max=Math.min(w-1,d)
  let x=Math.max(0,d-h+1)
  while(x<=max){
   if(kind[(d-x)*w+x]!==2){x++;continue}
   const start=x
   let end=x++
   while(x<=max&&x-end<=4&&x-start<80){
    if(kind[(d-x)*w+x]===2)end=x
    x++
   }
   const mid=(start+end)/2
   const distance=Math.hypot(mid-w*fx,d-mid-h*fy)/scale
   const rank=distance+.04*Math.sin(d*.47)+.023*Math.sin(d*.137)
   const a=(d-start)*w+start,b=(d-end)*w+end
   runs.push({rank,a:d%4?a:b,b:d%4?b:a})
  }
 }
 runs.sort((a,b)=>a.rank-b.rank)
 const shadows=new Uint32Array(2*runs.length)
 runs.forEach(({a,b},i)=>{shadows[2*i]=a;shadows[2*i+1]=b})
 return {order:order.slice(0,count),paths:new Float32Array(paths),shadows}
}
