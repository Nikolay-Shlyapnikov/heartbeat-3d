import * as T from 'three'
export function scene(canvas){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 const world=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,80)
 camera.position.set(6,5,12);camera.lookAt(0,0,0)
 const sun=new T.DirectionalLight(0xfffaf0,2.1)
 sun.position.set(-5,9,3);sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-8,right:8,bottom:-8,top:8})
 sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.012
 world.add(sun,new T.HemisphereLight(0xfffefa,0xcac5be,1.43))
 const floor=new T.Mesh(new T.PlaneGeometry(60,60),new T.ShadowMaterial({opacity:.27}))
 floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;world.add(floor)
 const model=new T.Group()
 world.add(model)
 const paper=new T.MeshStandardMaterial({color:0xfffdf7,side:T.DoubleSide})
 // Each fold rotates around the edge of the preceding panel.
 const hinges=[],a=Math.atan(.8)
 for(let j=0;j<3;j++){
  const block=new T.Group()
  model.add(block)
  const front=new T.Shape()
  front.moveTo(0,0);front.lineTo(.79,0);front.lineTo(.79,.77)
  front.lineTo(1.21,.77);front.lineTo(1.21,0);front.lineTo(2,0)
  front.lineTo(2,1.6);front.lineTo(1,2.4);front.lineTo(0,1.6);front.closePath()
  for(const x of [.22,.85,1.48]){
   const opening=new T.Path()
   opening.moveTo(x,1);opening.lineTo(x,1.46);opening.lineTo(x+.3,1.46)
   opening.lineTo(x+.3,1);opening.closePath()
   front.holes.push(opening)
  }
  const flap=new T.Mesh(new T.ExtrudeGeometry(front,{depth:.012,bevelEnabled:false}),paper)
  flap.position.z=1.4
  flap.castShadow=flap.receiveShadow=true
  block.add(flap)
  let parent=block
  const lengths=[1.6,Math.hypot(1,.8),Math.hypot(1,.8),1.6]
  for(let i=0;i<4;i++){
   const pivot=new T.Group()
   parent.add(pivot)
   pivot.position.x=i?lengths[i-1]:0
   const shape=new T.Shape()
   const l=lengths[i],depth=2.8
   shape.moveTo(0,0);shape.lineTo(l,0);shape.lineTo(l,depth);shape.lineTo(0,depth);shape.closePath()
   if(i===0||i===3)for(let k=0;k<5;k++)for(let row=0;row<2;row++){
    const x=.22+row*.68,y=.2+k*.52
    const hole=new T.Path()
    hole.moveTo(x,y);hole.lineTo(x,y+.3);hole.lineTo(x+.44,y+.3);hole.lineTo(x+.44,y);hole.closePath()
    shape.holes.push(hole)
   }
   const sheet=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.014,bevelEnabled:false}),paper)
   sheet.rotation.x=-Math.PI/2;sheet.position.z=depth/2
   sheet.castShadow=sheet.receiveShadow=true
   pivot.add(sheet);parent=pivot
   hinges.push({block,pivot,flap,j,angle:[Math.PI/2,a-Math.PI/2,-2*a,a-Math.PI/2][i]})
  }
 }
 let prev=''
 return t=>{
  const w=canvas.clientWidth,h=canvas.clientHeight,key=[w,h,t].join()
  if(prev===key||!w||!h)return
  prev=key
  if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio()))renderer.setSize(w,h,false)
  const span=Math.max(9*h/w,6.6)
  camera.left=-span*w/h/2;camera.right=-camera.left
  camera.top=span*(.78-.14*t);camera.bottom=camera.top-span
  camera.updateProjectionMatrix()
  const start=w<h?.52:.32
  model.scale.setScalar(start+(1-start)*t)
  model.rotation.y=.13*t
  for(const {block,pivot,flap,j,angle} of hinges){
   const f=Math.min(1,t*1.85+.13-j*.063)
   const shift=Math.min(1,t*1.85)
   const join=Math.max(0,Math.min(1,(t-.55)/.4))
   flap.visible=f===1
   flap.rotation.x=-Math.PI/2*(1-join)
   block.position.set(-2.95+(j-1)*(.15+2.12*shift)+1.95*f,.03,(j-1)*(3.02-2.65*join))
   pivot.rotation.z=angle*f
  }
  renderer.render(world,camera)
 }
}
