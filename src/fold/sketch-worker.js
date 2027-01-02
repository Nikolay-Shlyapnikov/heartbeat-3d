import {lineStudy} from './line-study.js'

self.onmessage=({data:{image,settings,animate,team}})=>{
 try{
  if(animate){
   const lines=[]
   let tone
   lineStudy(image,(...mark)=>lines.push(mark),settings,team?layer=>{tone=layer}:undefined)
   // Establish the long facade edges before the shorter details.
   const length=([x,y,a,b])=>(a-x)**2+(b-y)**2
   lines.sort((a,b)=>length(b)-length(a))
   const strokes=new Float32Array(lines.flat())
   const transfer=[strokes.buffer]
   const shadows=tone?shadowStrokes(tone):null
   if(shadows)transfer.push(shadows.buffer)
   self.postMessage({strokes,shadows},transfer)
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

// Keep this pencil pass independent of lineStudy's random sequence so
// replaying the outlines gives exactly the same drawing as before.
function shadowStrokes({width:w,height:h,data}){
 let seed=517
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 const depth=(x,y)=>x<0||y<0||x>=w||y>=h?0:1-data[4*(Math.floor(y)*w+Math.floor(x))]/255
 const marks=[]
 const scale=Math.max(w,h)/1080
 // Each group follows one wrist movement. Return across the deepest shadows.
 for(let pass=0;pass<2;pass++){
  for(let i=0;i<(pass?1150:2050);i++){
   const x=random()*w,y=random()*h
   const angle=(pass ? .59 : -.91)+.23*Math.sin(x/90+y/130)+.19*(random()-.5)
   const dx=Math.cos(angle),dy=Math.sin(angle)
   const gap=(1.65+random()*.85)*scale
   const span=(12+random()*15)*scale
   const order=pass*2+Math.hypot(x/w-.48,y/h-.36)+.09*Math.sin(x/80)+random()*.04
   const threshold=pass ? .29 : .054
   for(let j=-5;j<=5;j++){
    const u=x-dy*j*gap,v=y+dx*j*gap
    const tone=depth(u,v)
    if(tone<=threshold)continue
    const extent=sign=>{
     const max=span*(.6+.55*random())
     let d=scale
     while(d<max&&depth(u+sign*d*dx,v+sign*d*dy)>Math.max(threshold,tone*.48))d+=2*scale
     return sign*d
    }
    const a=extent(-1),b=extent(1)
    if(b-a<5*scale)continue
    const pressure=(tone-threshold)*(.37+.21*random())
    const width=(.85+1.15*tone+random()*.54)*scale
    marks.push({order,points:[u+a*dx,v+a*dy,u+b*dx,v+b*dy,width,pressure,random(),random()]})
   }
  }
 }
 marks.sort((a,b)=>a.order-b.order)
 return new Float32Array(marks.flatMap(mark=>mark.points))
}
