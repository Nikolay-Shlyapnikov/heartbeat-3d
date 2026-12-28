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
   const delay=letter.delay+rand()*.057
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
 const light=new T.DirectionalLight(0xfffaf3,1.95)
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
  const flight=Math.min(1,t/.34)
  const approach=smooth(.11,.33,t)
  const pull=smooth(.625,.835,t)
  const z=1520-1260*(flight+flight*flight-flight**3)
  const worldHeight=642*height/heading.offsetWidth
  const distance=worldHeight/(2*Math.tan(21*Math.PI/180))
  // Follow the facade of the word from right to left, looking slightly ahead.
  const progress=T.MathUtils.clamp((t-.29)/.42,0,1)
  const track=mix(progress,smooth(0,1,progress),.48)
  const focus=mix(295,-302,track)
  const close=194+88*Math.max(0,1-camera.aspect)
  const lead=mix(130,53,track)
  const heightAbove=30*Math.cos(track*Math.PI)
  const offset=(heading.offsetTop/height-.5)*worldHeight*pull
  const framing=1-pull
  camera.position.set(
   mix(bend(z),focus+lead,approach)*framing,
   mix(lift(z),heightAbove,approach)*framing+offset,
   mix(mix(z,close,approach),distance,pull)
  )
  camera.lookAt(mix(bend(z-150),focus,approach)*framing,
   mix(lift(z-150),heightAbove*.3,approach)*framing+offset,0)
  camera.rotateZ(.06*Math.sin(t*12)*framing)
  scene.fog.near=380+distance*pull
  scene.fog.far=1950+distance*pull
  time.value=t
  const settle=smooth(.82,.985,t)
  light.intensity=1.95+.64*settle
  type.letters.forEach(({mesh,x,delay},i)=>{
   const tilt=1-smooth(.63+delay*.28,.952,t)
   mesh.rotation.set(.07*tilt,(-.29+.12*Math.sin(i*1.7))*tilt,.022*Math.cos(i)*tilt)
   mesh.position.set(x,Math.sin(i*1.4)*4*tilt,Math.cos(i*1.5)*12*tilt)
   mesh.visible=t>=.29+delay
   mesh.scale.z=.01+(.99-.57*settle)*smooth(.292+delay,.349+delay,t)
  })
  pieces.forEach((p,i)=>{
   if(t>=p.arrival)return
   // Clear the near plane before the lateral motion towards each letter.
   const gather=smooth(.13+p.delay*.24,.30+p.delay*.28,t)
   const lock=smooth(.183+p.delay,.29+p.delay,t)
   const loose=1-lock
   const size=mix(mix(p.size,13,gather),8,lock)
   const u=p.u*(width<height ? .72 : 1)
   const x=mix(bend(p.z)+u,p.x+u*.23,gather)
   const y=mix(lift(p.z)+p.v,p.y+p.v*.29,gather)
   const {mesh}=p.letter
   target.set(p.x-p.letter.x,p.y,-.1).applyQuaternion(mesh.quaternion).add(mesh.position)
   obj.position.set(mix(x,target.x,lock),mix(y,target.y,lock),mix(mix(p.z,-180+p.z*.17,gather),target.z,lock))
   obj.rotation.set(p.spin*.72*loose,(p.spin+Math.sin(t*8+p.spin)*.22)*loose,p.spin*.42*loose)
   obj.quaternion.slerp(mesh.quaternion,lock)
   obj.scale.set(size,size,mix(mix(size*.14,9,gather),.2,lock))
   obj.updateMatrix()
   blocks.setMatrixAt(i,obj.matrix)
  })
  blocks.visible=t<.70
  blocks.instanceMatrix.needsUpdate=true
  const reveal=smooth(.932,1,t)
  canvas.style.filter=t<.30?'none':'drop-shadow(4px 8px 5px rgba(57,49,39,'+(.29*smooth(.30,.64,t))+'))'
  canvas.style.opacity=smooth(0,.035,t)*(1-reveal)
  stage.style.setProperty('--reveal',reveal)
  renderer.render(scene,camera)
 }
 renderer.setAnimationLoop(frame)
}
