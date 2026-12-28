// Trace ridges of the gradient, then draw simplified contours with a tapered nib.
export function lineStudy(source){
 const {width:w,height:h}=source
 const sheet=document.createElement('canvas')
 sheet.width=w;sheet.height=h
 const pen=sheet.getContext('2d',{willReadFrequently:true})
 pen.drawImage(source,0,0)
 const rgb=pen.getImageData(0,0,w,h).data
 let seed=8123
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 function light(radius){
  pen.filter='blur('+radius+'px)'
  pen.drawImage(source,0,0)
  const p=pen.getImageData(0,0,w,h).data
  const a=new Float32Array(w*h)
  for(let i=0;i<a.length;i++)a[i]=(p[i*4]*.28+p[i*4+1]*.6+p[i*4+2]*.12)/255
  return a
 }
 const fine=light(.85),soft=light(3.2),broad=light(12)
 const size=w*h
 const field=new Float32Array(size),strength=new Float32Array(size)
 const green=new Uint8Array(size)
 const histogram=new Uint32Array(256)
 for(let i=0;i<size;i++){
  const r=rgb[i*4],g=rgb[i*4+1],b=rgb[i*4+2]
  green[i]=g>b+6&&g>=r*.88&&b<r*.9
  field[i]=green[i]?fine[i]*.32+soft[i]*.68:fine[i]*.7+soft[i]*.3
  histogram[Math.round(field[i]*255)]++
 }
 function quantile(q){
  let count=0
  for(let i=0;i<256;i++)if((count+=histogram[i])>=size*q)return i/255
 }
 const black=quantile(.19),middle=quantile(.41)
 pen.filter='none'
 pen.fillStyle='#fff'
 pen.fillRect(0,0,w,h)
 pen.strokeStyle=pen.fillStyle='#19191c'
 function line(x,y,a,b,width,alpha,over=0){
  const length=Math.hypot(a-x,b-y)
  if(length<1)return
  const u=(a-x)/length,v=(b-y)/length
  const nib=Math.min(2,length*.28)
  const r=width*.5
  const s=over*rand(),e=over*rand()
  pen.globalAlpha=alpha
  pen.beginPath()
  pen.moveTo(x-u*s,y-v*s)
  pen.lineTo(x+u*nib-v*r,y+v*nib+u*r)
  pen.lineTo(a-u*nib-v*r*.73,b-v*nib+u*r*.73)
  pen.lineTo(a+u*e,b+v*e)
  pen.lineTo(a-u*nib+v*r,b-v*nib-u*r)
  pen.lineTo(x+u*nib+v*r*.65,y+v*nib-u*r*.65)
  pen.fill()
 }
 // Ink masses are made of individual slashes. End each one at the light boundary.
 for(let k=0;k<w+h;k+=.95+rand()*.63){
  const intercept=k+(rand()-.5)*.8
  let start=-1
  const end=Math.min(w-1,Math.floor(intercept))
  for(let x=Math.max(0,Math.ceil(intercept-h+1));x<=end;x++){
   const y=Math.round(intercept-x),i=y*w+x
   const value=field[i]+.26*(field[i]-broad[i])
   // Keep air between strokes in even, shaded grass. Preserve deep branch shadows.
   const lawn=green[i]&&Math.abs(field[i]-broad[i])<.032&&y>h*.68
   const dark=value<black*(green[i] ? .78:1)&&(!lawn||Math.floor(k)%4===0)
   if(start<0&&dark)start=x
   if(start>=0&&(!dark||x===end)){
    if(x-start>=3)line(start,intercept-start,x,intercept-x+rand()-.5,1.35+rand()*.94,.85+rand()*.15,4)
    start=-1
   }
  }
 }
 for(let i=w+1;i<size-w-1;i++){
  strength[i]=Math.hypot(field[i+1]-field[i-1],field[i+w]-field[i-w])
 }
 const ridge=new Uint8Array(size)
 for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){
  const i=y*w+x,g=strength[i]
  if(g<(green[i] ? .077:.047))continue
  const dx=field[i+1]-field[i-1],dy=field[i+w]-field[i-w]
  const step=Math.abs(dx)>Math.abs(dy)?1:w
  if(g>=strength[i-step]&&g>strength[i+step])ridge[i]=1
 }
 const offsets=[1,-1,w,-w,w+1,w-1,1-w,-w-1]
 function follow(i){
  const chain=[]
  let last=0
  while(true){
   let best=0,next=0
   for(const d of offsets){
    if(!ridge[i+d])continue
    const score=strength[i+d]+(d===last ? .23 : 0)
    if(score>best){best=score;next=d}
   }
   if(!next)return chain
   i+=next;last=next;ridge[i]=0;chain.push(i)
  }
 }
 for(let i=0;i<size;i++){
  if(!ridge[i]||strength[i]<.092)continue
  ridge[i]=0
  const path=follow(i).reverse().concat(i,follow(i))
  if(path.length<(green[i]?9:5))continue
  for(let j=0;j<path.length-1;){
   const x=path[j]%w,y=Math.floor(path[j]/w)
   let k=j+1
   while(k+1<path.length&&k-j<110){
    const dx=path[k+1]%w-x,dy=Math.floor(path[k+1]/w)-y
    // Test the whole chord so a short return at a window corner is preserved.
    const tolerance=.89*Math.hypot(dx,dy)
    let m=j+1
    for(;m<=k;m++){
     const point=path[m]
     if(Math.abs((point%w-x)*dy-(Math.floor(point/w)-y)*dx)>tolerance)break
    }
    if(m<=k||!tolerance)break
    k++
   }
   const a=path[k]%w,b=Math.floor(path[k]/w)
   const g=strength[path[(j+k)>>1]]
   const weight=Math.min(2.7,.58+g*5.5)*(path.length<10 ? .72:1)
   line(x,y,a,b,weight,.93,k-j<7 ? .75 : 3)
   if(k-j>14){
    line(x+1.4,y-1,a+.6,b-1.6,.85,.66,9)
    if(k-j>38)line(x,y,a,b,.85,.77,65)
   }
   j=k
  }
 }
 // Cluster short tapered marks around local highlights and breaks in foliage.
 for(let n=0;n<size/12;n++){
  const i=Math.floor(rand()*size)
  if(!green[i]||fine[i]>.57)continue
  const x=i%w,y=Math.floor(i/w)
  const contrast=broad[i]-fine[i]
  if(contrast<-.014||rand()>.19+contrast*4)continue
  const angle=rand()*Math.PI
  for(let j=0;j<4;j++){
   const a=angle+j*.39,r=2+rand()*5
   const u=x+j*1.6,v=y+rand()*3
   line(u,v,u+Math.cos(a)*r,v-Math.sin(a)*r,.6+rand(),.58+rand()*.4)
  }
 }
 // Sparse sets of parallel accents in half tones.
 for(let n=0;n<size/750;n++){
  const x=Math.floor(rand()*w),y=Math.floor(rand()*h)
  const value=field[y*w+x]
  if(green[y*w+x]||value<black||value>middle)continue
  for(let j=0;j<5;j++){
   const a=x+j*4,b=y+j
   if(a>=w||b>=h||field[b*w+a]>middle)break
   const r=3+rand()*5
   line(a-r,b+r,a+r,b-r,1.15,.84,2)
  }
 }
 pen.globalAlpha=1
 return pen.canvas
}
