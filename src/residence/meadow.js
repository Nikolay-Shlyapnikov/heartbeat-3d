import * as T from 'three';

// Short grass blades with shaded roots. Only the two strips facing the river need geometry.
export function meadow(scene){
 let seed=3187;
 const rand=()=> (seed=seed*16807%2147483647)/2147483647;
 const points=[],colors=[];
 for(let i=0;i<48000;i++){
  const x=(i%2?1:-1)*(5.04+rand()*12),z=rand()*6.7-2.85;
  const patch=Math.sin(x*4.2+Math.sin(z*8.))*Math.sin(z*5.7+x*.4);
  const height=(.022+rand()*.064)*(1+.37*patch);
  const color=new T.Color(0x415224).lerp(new T.Color(0xb4b559),.38+.23*patch+rand()*.3);
  const width=.006+rand()*.009;
  points.push(x-width,.01,z, x+width,.01,z, x+height*.31,.012+height,z+.012);
  for(const light of [.26,.42,1.27])colors.push(color.r*light,color.g*light,color.b*light);
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geometry.computeVertexNormals();
 const grass=new T.Mesh(geometry,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
 grass.receiveShadow=true;scene.add(grass);
}

// Soft contact under each crown and trunk supplements directional shadow maps.
export function plantingShade(){
 const canvas=document.createElement('canvas');
 canvas.width=1024;canvas.height=256;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle='white';ctx.fillRect(0,0,1024,256);
 function shade(x,z,radius,opacity){
  const u=(x+16)*32,v=(6-z)*32;
  const g=ctx.createRadialGradient(u,v,0,u,v,radius*32);
  g.addColorStop(0,'rgba(0,0,0,'+opacity+')');g.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=g;ctx.fillRect(u-radius*32,v-radius*32,radius*64,radius*64);
 }
 const map=new T.CanvasTexture(canvas);map.flipY=false;
 return {map,plant(x,z,h){shade(x,z,h*.67,.62);shade(x,z,.18,.89)}};
}
