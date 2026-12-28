import * as T from 'three'
import {paperLetters} from './letters.js'

const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
const mix=T.MathUtils.lerp
// The flight path and the empty space between photographs share a centreline.
const bend=z=>82*Math.sin((z-260)/320)
const lift=z=>34*Math.sin((z-260)/215)

// Each atlas cell is a different detail from the published photographs.
function atlas(images){
 const sheet=document.createElement('canvas')
 sheet.width=sheet.height=1536
 const ctx=sheet.getContext('2d')
 for(let i=0;i<36;i++){
  const img=images[i%images.length]
  const side=Math.min(img.width,img.height)*(.42+.56*(i*17%36)/36)
  const x=(img.width-side)*(i*13%36)/36
  const y=(img.height-side)*(i*23%36)/36
  ctx.filter=i%4?'grayscale(90%)':'saturate(70%)'
  ctx.drawImage(img,x,y,side,side,i%6*256,Math.floor(i/6)*256,256,256)
 }
 const map=new T.CanvasTexture(sheet)
 map.colorSpace=T.SRGBColorSpace
 return map
}

export function assemble(stage,heading,logo,images,finish,edges){
 const scene=new T.Scene()
 scene.fog=new T.Fog(0xf3f2ef,380,1950)
 const camera=new T.PerspectiveCamera(42,1,.1,6000)
 const map=atlas(images)
 const geometry=new T.BoxGeometry(1,1,1)
 const material=new T.MeshLambertMaterial({map})
 const time={value:0}
 material.onBeforeCompile=shader=>{
  shader.uniforms.elapsed=time
  shader.uniforms.silhouette={value:contour}
  shader.vertexShader='attribute vec3 cell; varying vec3 cut; varying float face;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
   #include <uv_vertex>
   face=step(.99,normal.z);
   float tile=mod(float(gl_InstanceID),36.);
   cut=vec3((cell.xy+position.xy*vec2(8.,-8.))/vec2(642.,147.),cell.z);
   vMapUv=(vec2(mod(tile,6.),floor(tile/6.))+.015+uv*.97)/6.;
  `)
  shader.fragmentShader='varying vec3 cut; varying float face; uniform sampler2D silhouette; uniform float elapsed;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   if(elapsed>=cut.z) discard;
   float coverage=texture2D(silhouette,cut.xy).r;
   if(coverage<smoothstep(cut.z-.032,cut.z,elapsed)*.5) discard;
   if(face<.5) diffuseColor.rgb=vec3(1.,.985,.95);
  `)
 }
 const mask=document.createElement('canvas')
 mask.width=642;mask.height=147
 const ctx=mask.getContext('2d')
 ctx.drawImage(logo,0,0)
 const data=ctx.getImageData(0,0,642,147).data
 const ink=(x,y)=>{
  const n=4*(y*642+x)
  return x>=0&&x<642&&y>=0&&y<147&&data[n]<=140&&data[n+3]>0
 }
 const alpha=new Uint8Array(642*147)
 for(let i=0;i<alpha.length;i++)alpha[i]=(255-data[i*4])*data[i*4+3]/255
 const contour=new T.DataTexture(alpha,642,147,T.RedFormat)
 contour.magFilter=contour.minFilter=T.LinearFilter
 contour.needsUpdate=true
 const type=paperLetters(scene,ink,edges,map,time)
 const pieces=[]
 let seed=127
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 // Include partially filled cells, even when their centres fall outside the ink.
 for(const letter of type.letters){
  for(let y=0;y<147;y+=8)for(let x=letter.left;x<letter.right;x+=8){
   let filled=false
   for(let v=y;v<y+8&&!filled;v++)for(let u=x;u<Math.min(x+8,letter.right);u++){
    if(ink(u,v)){filled=true;break}
   }
   if(!filled)continue
   const angle=rand()*Math.PI*2,z=rand()*2320-960
   const size=15+rand()**2*78
   const r=84+size*.81+rand()**1.28*610
   const delay=letter.delay+.028*y/147+rand()*.033
   const arrival=Math.fround(.29+delay)
   letter.register(x,y,pieces.length%36,arrival)
   pieces.push({letter,x:x+4-321,y:73.5-y-4,u:Math.cos(angle)*r,v:Math.sin(angle)*r,
    z,size,spin:rand()-.5,delay,arrival})
  }
 }
 geometry.setAttribute('cell',new T.InstancedBufferAttribute(new Float32Array(
  pieces.flatMap(p=>[p.x+321,73.5-p.y,p.arrival])
 ),3))
 const blocks=new T.InstancedMesh(geometry,material,pieces.length)
 blocks.frustumCulled=false
 const light=new T.DirectionalLight(0xfffcf7,1.95)
 light.position.set(-3,6,6)
 scene.add(blocks,light,new T.HemisphereLight(0xffffff,0xccc6c0,1.68))
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
 renderer.setPixelRatio(Math.min(1.5,devicePixelRatio))
 const canvas=renderer.domElement
 canvas.className='assembly'
 canvas.setAttribute('aria-hidden','true')
 stage.append(canvas)
 const obj=new T.Object3D()
 const target=new T.Vector3()
 let start,width,height
 function frame(now){
  start??=now
  const t=(now-start)/11500
  if(scrollY>5||t>=1||matchMedia('(prefers-reduced-motion: reduce)').matches){
   renderer.setAnimationLoop(null);canvas.remove()
   contour.dispose();type.dispose();blocks.dispose();material.dispose();geometry.dispose();map.dispose();renderer.dispose()
   finish()
   return
  }
  if(width!==stage.clientWidth||height!==stage.clientHeight){
   width=stage.clientWidth;height=stage.clientHeight
   renderer.setSize(width,height,false)
   camera.aspect=width/height
   camera.updateProjectionMatrix()
  }
  const approach=smooth(.105,.32,t)
  const pull=T.MathUtils.smootherstep(t,.635,.86)
  const z=mix(1520,260,smooth(-.035,.345,t))
  const worldHeight=642*height/heading.getBoundingClientRect().width
  const distance=worldHeight/(2*Math.tan(21*Math.PI/180))
  // Follow the facade of the word from right to left, looking slightly ahead.
  const progress=T.MathUtils.clamp((t-.29)/.42,0,1)
  const track=mix(progress,smooth(0,1,progress),.32)
  const focus=mix(295,-302,track)
  const close=218+92*Math.max(0,1-camera.aspect)
  const lead=mix(130,53,track)
  const heightAbove=30*Math.cos(track*Math.PI)
  const offset=(heading.offsetTop/height-.5)*worldHeight*pull
  const framing=1-pull
  camera.position.set(
   mix(bend(z),focus+lead,approach)*framing,
   mix(lift(z),heightAbove,approach)*framing+offset,
   // Interpolate zoom ratios so portrait screens decelerate at the same pace.
   mix(z,close,approach)*Math.pow(distance/close,pull)
  )
  camera.lookAt(mix(bend(z-150),focus,approach)*framing,
   mix(lift(z-150),heightAbove*.3,approach)*framing+offset,0)
  camera.rotateZ(.018*Math.sin(t*9)*framing)
  scene.fog.near=380+distance*pull
  scene.fog.far=1950+distance*pull
  time.value=t
  const settle=smooth(.79,.95,t)
  const sweep=smooth(.69,.94,t)
  light.position.set(-3-2*sweep,6,6+2*sweep)
  light.intensity=1.95+.46*settle
  type.letters.forEach(({mesh,x,delay,assembledAt},i)=>{
   const tilt=1-smooth(.62+delay*.24,.865,t)
   // Keep the mosaic flat until the last tile lands, then lift the whole letter.
   const age=t-assembledAt
   const rise=T.MathUtils.smootherstep(age,0,.088)
   const crest=rise*(1-smooth(.088,.185,age))
   const emboss=smooth(.735+i*.007,.835+i*.007,t)
   const liftOff=emboss*(1-smooth(.835+i*.007,.95,t))
   mesh.rotation.set(.07*tilt,(-.29+.12*Math.sin(i*1.7))*tilt,.022*Math.cos(i)*tilt)
   mesh.position.set(x,Math.sin(i*1.4)*4*tilt+2*liftOff,
    Math.cos(i*1.5)*9*tilt+13*crest+14*liftOff)
   mesh.visible=t>=.29+delay
   mesh.scale.z=.001+rise*(.999-.72*emboss)
  })
  pieces.forEach((p,i)=>{
   if(t>=p.arrival)return
   // Clear the near plane before the lateral motion towards each letter.
   const gather=smooth(.13+p.delay*.24,.30+p.delay*.28,t)
   const lock=T.MathUtils.smootherstep(t,.164+p.delay,p.arrival)
   const glide=4*lock*(1-lock)
   const loose=1-lock
   const size=mix(mix(p.size,13,gather),8,lock)
   const u=p.u*(width<height ? .72 : 1)
   const x=mix(bend(p.z)+u,p.x+u*.23,gather)
   const y=mix(lift(p.z)+p.v,p.y+p.v*.29,gather)
   const {mesh}=p.letter
   target.set(p.x-p.letter.x,p.y,-.1).applyQuaternion(mesh.quaternion).add(mesh.position)
   obj.position.set(mix(x,target.x,lock)+p.spin*32*glide,
    mix(y,target.y,lock)+(9+12*p.spin)*glide,
    mix(mix(p.z,-180+p.z*.17,gather),target.z,lock)+34*glide)
   obj.rotation.set(p.spin*.72*loose+.16*glide,(p.spin+Math.sin(t*8+p.spin)*.22)*loose,p.spin*(.42*loose+.55*glide))
   obj.quaternion.slerp(mesh.quaternion,lock)
   obj.scale.set(size,size,mix(mix(size*.14,9,gather),.2,lock))
   obj.updateMatrix()
   blocks.setMatrixAt(i,obj.matrix)
  })
  blocks.visible=t<.70
  blocks.instanceMatrix.needsUpdate=true
  const reveal=smooth(.942,.998,t)
  const depth=mix(1.35,.55,settle)*Math.min(1,width/900)
  canvas.style.filter=t<.30?'none':'drop-shadow('+4*depth+'px '+8*depth+'px '+5*depth+'px rgba(57,49,39,'+(.29*smooth(.30,.64,t)*(1-smooth(.91,.985,t)))+'))'
  canvas.style.opacity=smooth(0,.035,t)*(1-reveal)
  stage.style.setProperty('--reveal',smooth(.915,.975,t))
  renderer.render(scene,camera)
 }
 renderer.setAnimationLoop(frame)
}
