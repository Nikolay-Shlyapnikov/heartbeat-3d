import * as T from 'three'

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

export function assemble(stage,heading,logo,images,finish){
 const scene=new T.Scene()
 scene.fog=new T.Fog(0xf3f2ef,380,1950)
 const camera=new T.PerspectiveCamera(42,1,.1,6000)
 const map=atlas(images)
 const geometry=new T.BoxGeometry(1,1,1)
 const material=new T.MeshLambertMaterial({map})
 const white={value:0}
 material.onBeforeCompile=shader=>{
  shader.uniforms.paper=white
  shader.vertexShader='varying float face;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
   #include <uv_vertex>
   face=step(.99,normal.z); float tile=mod(float(gl_InstanceID),36.);
   vMapUv=(vec2(mod(tile,6.),floor(tile/6.))+.015+uv*.97)/6.;
  `)
  shader.fragmentShader='varying float face; uniform float paper;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.985,.95),max(paper,1.-face));
  `)
 }
 // Sample the original wordmark at a fixed pitch, including its counters.
 const mask=document.createElement('canvas')
 mask.width=642;mask.height=147
 const ctx=mask.getContext('2d')
 ctx.drawImage(logo,0,0)
 const data=ctx.getImageData(0,0,642,147).data
 const pieces=[]
 let seed=127
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let y=4;y<147;y+=7)for(let x=3;x<642;x+=7){
  const n=4*(y*642+x)
  if(data[n]>140||!data[n+3])continue
  const angle=rand()*Math.PI*2,z=rand()*2320-960
  const size=15+rand()**2*78
  const r=84+size*.81+rand()**1.28*610
  pieces.push({x:x-321,y:73.5-y,u:Math.cos(angle)*r,v:Math.sin(angle)*r,
   z,size,spin:rand()-.5,delay:rand()*.064+Math.abs(x-321)*.00046})
 }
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
 let start,width,height
 function frame(now){
  start??=now
  const t=(now-start)/9200
  if(scrollY>5||t>=1||matchMedia('(prefers-reduced-motion: reduce)').matches){
   renderer.setAnimationLoop(null);canvas.remove()
   blocks.dispose();material.dispose();geometry.dispose();map.dispose();renderer.dispose()
   finish()
   return
  }
  if(width!==stage.clientWidth||height!==stage.clientHeight){
   width=stage.clientWidth;height=stage.clientHeight
   renderer.setSize(width,height,false)
   camera.aspect=width/height
   camera.updateProjectionMatrix()
  }
  const flight=Math.min(1,t/.42)
  const pull=smooth(.42,.76,t)
  const turn=smooth(.31,.53,t)
  const z=1520-1260*(flight+flight*flight-flight**3)
  const worldHeight=642*height/heading.offsetWidth
  const distance=worldHeight/(2*Math.tan(21*Math.PI/180))
  const side=125*turn*(1-pull)
  const offset=(heading.offsetTop/height-.5)*worldHeight*pull
  camera.position.set(bend(z)+side,lift(z)+side*.32+offset,mix(z,distance,pull))
  camera.lookAt(bend(z-150)*(1-turn),lift(z-150)*(1-turn)+offset,0)
  camera.rotateZ(.115*Math.sin(t*12)*(1-pull))
  scene.fog.near=380+distance*pull
  scene.fog.far=1950+distance*pull
  white.value=smooth(.87,.982,t)
  pieces.forEach((p,i)=>{
   // Clear the near plane before the lateral motion towards each letter.
   const gather=smooth(.34+p.delay*.19,.573+p.delay*.19,t)
   const lock=smooth(.435+p.delay,.621+p.delay,t)
   const loose=1-lock
   const size=mix(mix(p.size,13,gather),7.05,lock)
   const u=p.u*(width<height ? .72 : 1)
   const x=mix(bend(p.z)+u,p.x+u*.23,gather)
   const y=mix(lift(p.z)+p.v,p.y+p.v*.29,gather)
   obj.position.set(mix(x,p.x,lock),mix(y,p.y,lock),mix(p.z,-180+p.z*.17,gather)*loose)
   obj.rotation.set(p.spin*.72*loose,(p.spin+Math.sin(t*8+p.spin)*.22)*loose,p.spin*.42*loose)
   obj.scale.set(size,size,mix(size*.14,12,gather))
   obj.updateMatrix()
   blocks.setMatrixAt(i,obj.matrix)
  })
  blocks.instanceMatrix.needsUpdate=true
  const reveal=smooth(.91,1,t)
  canvas.style.opacity=smooth(0,.035,t)*(1-reveal)
  stage.style.setProperty('--reveal',reveal)
  renderer.render(scene,camera)
 }
 renderer.setAnimationLoop(frame)
}
