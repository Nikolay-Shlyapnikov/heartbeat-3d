import * as T from 'three'

// Trace the ink boundary clockwise. Inner loops wind the other way.
function outline(ink,left,right,center){
 const stride=643
 const next=new Map()
 for(let y=0;y<147;y++)for(let x=left;x<right;x++){
  if(!ink(x,y))continue
  const a=y*stride+x,b=a+1,c=b+stride,d=a+stride
  if(!ink(x,y-1))next.set(a,b)
  if(!ink(x+1,y))next.set(b,c)
  if(!ink(x,y+1))next.set(c,d)
  if(!ink(x-1,y))next.set(d,a)
 }
 const path=new T.ShapePath()
 while(next.size){
  const first=next.keys().next().value
  const points=[]
  let k=first
  while(next.has(k)){
   points.push(new T.Vector2(k%stride-center,73.5-Math.floor(k/stride)))
   const end=next.get(k)
   next.delete(k)
   k=end
  }
  if(k!==first||points.length<10)continue
  // Soften the steps of the bitmap before cutting the bevel.
  const count=points.length
  const at=i=>points[(i+count)%count]
  points.forEach((v,i)=>{
   if(i&&at(i-1).distanceToSquared(at(i+1))===4&&
       at(i-2).distanceToSquared(at(i+2))===16)return
   const p=v.clone().multiplyScalar(2).add(at(i-1)).add(at(i+1)).multiplyScalar(.25)
   if(i===0)path.moveTo(p.x,p.y)
   else path.lineTo(p.x,p.y)
  })
 }
 return path.toShapes()
}

export function paperLetters(scene,ink,edges,map,time){
 // Each cell stores the flying photograph's atlas index and landing time.
 const cells=new Float32Array(120*19*2)
 const lookup=new T.DataTexture(cells,120,19,T.RGFormat,T.FloatType)
 lookup.needsUpdate=true
 const face=new T.MeshLambertMaterial({map})
 const edge=new T.MeshStandardMaterial({color:0xe9e5db,roughness:.78})
 for(const material of [face,edge]){
  material.onBeforeCompile=shader=>{
   shader.uniforms.cells={value:lookup}
   shader.uniforms.elapsed=time
   shader.vertexShader='attribute vec2 grid; varying vec2 tilePos;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\n tilePos=grid;'
   )
   shader.fragmentShader='varying vec2 tilePos; uniform sampler2D cells; uniform float elapsed;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    vec2 cell=texelFetch(cells,ivec2(floor(tilePos)),0).rg;
    if(cell.y==0. || elapsed<cell.y) discard;
    #ifdef USE_MAP
     vec2 local=fract(tilePos);
     vec2 origin=vec2(mod(cell.x,6.),floor(cell.x/6.));
     vec2 coord=(origin+.015+vec2(local.x,1.-local.y)*.97)/6.;
     vec3 photo=textureGrad(map,coord,dFdx(tilePos)/6.,dFdy(tilePos)/6.).rgb;
     float x=tilePos.x/120.;
     float wash=smoothstep(.736,.895,elapsed-.048*x);
     float grain=fract(52.982*fract(dot(tilePos*24.,vec2(.06711,.00584))))-.5;
     float glint=1.-smoothstep(.0,.24,abs(x-(elapsed-.765)*6.8));
     vec3 paper=mix(vec3(1.,1.,.992),vec3(.91,.91,.895),x);
     paper*=1.005+.037*grain+.065*glint;
     vec3 ink=vec3(dot(photo,vec3(.2126,.7152,.0722)));
     diffuseColor.rgb=mix(mix(photo,ink,smoothstep(0.,.65,wash)),paper,wash);
    #endif
   `)
  }
 }
 const letters=edges.slice(1).map((right,i)=>{
  const center=(edges[i]+right)/2
  const geometry=new T.ExtrudeGeometry(outline(ink,edges[i],right,center),{
   depth:17,bevelSize:.48,bevelThickness:.72,bevelSegments:3
  })
  geometry.translate(0,0,-17.72)
  const left=edges[i]
  const pos=geometry.getAttribute('position')
  const grid=new T.BufferAttribute(new Float32Array(pos.count*2),2)
  for(let j=0;j<pos.count;j++){
   grid.setXY(j,i*10+(pos.getX(j)+center-left)/8,(73.5-pos.getY(j))/8)
  }
  geometry.setAttribute('grid',grid)
  const mesh=new T.Mesh(geometry,[face,edge])
  const x=center-321
  // The travelling assembly front meets the camera at each letter.
  const delay=(321-x)/642*.35
  scene.add(mesh)
  let assembledAt=0
  function register(u,v,tile,arrival){
   assembledAt=Math.max(assembledAt,arrival)
   const offset=2*(120*v/8+i*10+(u-left)/8)
   cells[offset]=tile
   cells[offset+1]=arrival
   // The bevel can extend a fraction of a pixel into an empty neighbour.
   // Give it the same arrival time until that cell gets its own photograph.
   for(const du of [-1,0,1])for(const dv of [-1,0,1]){
    const col=(u-left)/8+du,row=v/8+dv
    if(col<0||col>=10||row<0||row>=19)continue
    const adjacent=offset+2*(du+120*dv)
    if(!cells[adjacent+1]){
     cells[adjacent]=tile
     cells[adjacent+1]=arrival
    }
   }
  }
  return {mesh,x,delay,left,right,register,get assembledAt(){return assembledAt}}
 })
 return {
  letters,
  dispose(){
   for(const {mesh} of letters)mesh.geometry.dispose()
   lookup.dispose()
   face.dispose()
   edge.dispose()
  }
 }
}
