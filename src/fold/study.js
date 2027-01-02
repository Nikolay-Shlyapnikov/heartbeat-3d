// Draw along the illustration's actual contours. Using the study itself as
// the pencil texture keeps highlights and fine facial details intact.
export function drawStudy(pen,source,{order,paths,shadows},color,done){
 const canvas=pen.canvas
 const {width,height}=canvas
 const texture=canvas.cloneNode()
 texture.getContext('2d').drawImage(source,0,0,width,height)
 pen.strokeStyle=pen.createPattern(texture,'no-repeat')
 pen.lineCap=pen.lineJoin='round'
 const scale=Math.max(width,height)/1000
 const active=new Set()
 let cursor=0,shade=0,finished=false,colored=false
 function point(index,first){
  const i=order[index]
  if(first)pen.moveTo(i%width,Math.floor(i/width))
  else pen.lineTo(i%width,Math.floor(i/width))
 }
 function trace(t){
  while(cursor<paths.length&&paths[cursor+2]<=t){
   const start=paths[cursor++],end=paths[cursor++]-1,at=paths[cursor++]
   const duration=Math.min(.48,.045+(end-start)/(scale*740))
   active.add({start,end,at,duration,last:start})
  }
  pen.lineWidth=Math.max(2,2.7*scale)
  pen.beginPath()
  for(const path of active){
   const f=Math.min(1,(t-path.at)/path.duration)
   const progress=f*(.55+f*(1.35-.9*f))
   const next=path.start+Math.round((path.end-path.start)*progress)
   if(next>path.last){
    point(path.last,true)
    for(let i=path.last+3;i<next;i+=3)point(i,false)
    point(next,false)
    path.last=next
   }
   if(f===1)active.delete(path)
  }
  pen.stroke()
 }
 return t=>{
  if(t>=9.3)return done()
  if(cursor<paths.length||active.size)trace(t)
  if(t>4.8&&shade<shadows.length){
   const limit=shadows.length*Math.min(1,(t-4.8)/2.1)
   pen.lineWidth=3.2
   pen.beginPath()
   while(shade<limit){
    const a=shadows[shade++],b=shadows[shade++]
    pen.moveTo(a%width,Math.floor(a/width))
    pen.lineTo(b%width+.1,Math.floor(b/width))
   }
   pen.stroke()
  }
  if(t>=6.95&&!finished){
   pen.drawImage(texture,0,0)
   finished=true
  }
  if(t>=7.95){
   if(!colored){color();colored=true}
   const f=(t-7.95)/1.35
   canvas.style.opacity=1-f*f*(3-2*f)
  }
 }
}
