import {lineStudy} from './line-study.js'

self.onmessage=({data:{image,settings}})=>{
 try{
  const result=lineStudy(image,null,settings).transferToImageBitmap()
  self.postMessage(result,[result])
 }catch{
  self.postMessage(null)
 }finally{
  image.close()
 }
}
