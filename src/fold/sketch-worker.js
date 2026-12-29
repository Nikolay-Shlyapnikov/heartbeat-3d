import {lineStudy} from './line-study.js'

self.onmessage=({data:{image,settings,animate}})=>{
 try{
  if(animate){
   const lines=[]
   lineStudy(image,(...mark)=>lines.push(mark),settings)
   // Establish the long facade edges before the shorter details.
   const length=([x,y,a,b])=>(a-x)**2+(b-y)**2
   lines.sort((a,b)=>length(b)-length(a))
   const strokes=new Float32Array(lines.flat())
   self.postMessage(strokes,[strokes.buffer])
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
