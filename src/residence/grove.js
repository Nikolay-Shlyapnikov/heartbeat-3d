import * as T from 'three';

// A twig atlas keeps the fine leaf silhouettes inexpensive in the reflection pass.
function spray(random){
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=256;
 const ctx=canvas.getContext('2d');
 function stem(x,y,u,v,width){
  ctx.strokeStyle='#756445';ctx.lineWidth=width;ctx.beginPath();
  ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
 }
 stem(128,255,124,39,3);
 for(let j=0;j<12;j++){
  const y=235-j*14,side=j%2?1:-1;
  const dx=side*(55+random()*54)*(1-j*.033),dy=-26-random()*38;
  stem(127,y,127+dx,y+dy,1.7);
  for(let k=0;k<24;k++){
   const t=random(),x=127+t*dx,Y=y+t*dy;
   const ex=x+random()*42-21,ey=Y+random()*45-27;
   stem(x,Y,ex,ey,.8);
   ctx.beginPath();ctx.ellipse(ex,ey,3+random()*2.2,5+random()*5,random()*3,0,Math.PI*2);
   const v=Math.floor(142+random()*112);
   ctx.fillStyle='rgb('+v+','+v+','+Math.floor(v*.83)+')';ctx.fill();
  }
 }
 const map=new T.CanvasTexture(canvas);
 map.anisotropy=4;
 return map;
}

export function grove(scene,random,wind){
 const branches=[],sprigs=[],tmp=new T.Object3D(),up=new T.Vector3(0,1,0);
 const point=(x,y,z)=>new T.Vector3(x,y,z);
 function branch(a,b,r){
  const axis=b.clone().sub(a);
  tmp.position.lerpVectors(a,b,.5);
  tmp.scale.set(r,axis.length()+.005,r);
  tmp.quaternion.setFromUnitVectors(up,axis.normalize());tmp.updateMatrix();
  branches.push([tmp.matrix.clone(),new T.Color(0x584336).multiplyScalar(.58+random()*.5)]);
 }
 function cluster(pos,w,tint){
  tmp.position.copy(pos);
  tmp.rotation.set(random()*1.7-.85,random()*Math.PI,random()*3-1.5);
  tmp.scale.set(w*(.68+random()*.53),w,1);tmp.updateMatrix();
  sprigs.push([tmp.matrix.clone(),tint]);
 }
 function tree(x,z,h){
  const trunk=point(x,0,z),base=point(x+h*(random()-.5)*.064,h*.37,z);
  const tilt=random()-.5,spread=.15+random()*.26;
  const green=new T.Color(0x293f2d).lerp(new T.Color(0x566d36),random()*.86);
  branch(trunk,base,h*.014);
  for(let j=0;j<16;j++){
   const t=j/16,a=j*2.399+random()*.48,r=h*spread*(1-t*.58)*(.72+random()*.46);
   const fork=point(base.x+Math.sin(a)*r*.43,h*(.46+.33*t),z+Math.cos(a)*r*.41);
   const crown=point(base.x+Math.sin(a)*r+tilt*h*.15,h*(.52+.49*t+random()*.14),z+Math.cos(a)*r);
   branch(base,fork,h*.007);branch(fork,crown,h*.004);
   for(let b=0;b<5;b++){
    const u=a+b*2.4;
    const end=crown.clone().add(point(Math.cos(u)*h*.104,h*(random()-.32)*.18,Math.sin(u)*h*.105));
    branch(crown,end,h*.0016);
    for(let k=0;k<4;k++){
     const pos=end.clone().add(point(random()-.5,random()-.5,random()-.5).multiplyScalar(h*.179));
     const sunlit=Math.max(0,Math.min(1,(pos.y/h-.55)*1.5-(pos.x-x)/h*.68+random()*.19));
     const tint=green.clone().lerp(new T.Color(0xabb956),sunlit*.78).multiplyScalar(.54+random()*.9);
     cluster(pos,h*(.114+random()*.124),tint);
    }
   }
  }
 }
 function finish(){
  const leaves=new T.MeshLambertMaterial({map:spray(random),alphaTest:.32,side:T.DoubleSide});
  const sway=shader=>{
   shader.uniforms.wind=wind;
   shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec3 anchor=instanceMatrix[3].xyz;
    float phase=anchor.x*1.6+anchor.z*2.+wind*1.32;
    transformed.x+=.057*(position.y+.5)*(sin(phase)+.36*sin(phase*3.+anchor.y*8.));
   `);
  };
  leaves.onBeforeCompile=shader=>{
   sway(shader);
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 L=directionalLights[0].direction;
    float forward=pow(max(0.,dot(-L,normalize(vViewPosition))),3.);
    outgoingLight+=diffuseColor.rgb*(vec3(.13,.185,.135)+vec3(.65,.62,.18)*forward);
    outgoingLight*=.79+.29*vMapUv.y;
    #include <opaque_fragment>
   `);
  };
  for(const [items,geo,mat] of [[branches,new T.CylinderGeometry(.52,1,1,6),new T.MeshLambertMaterial()],[sprigs,new T.PlaneGeometry(),leaves]]){
   const mesh=new T.InstancedMesh(geo,mat,items.length);
   items.forEach(([m,tint],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,tint)});
   if(mat===leaves){
    mesh.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:leaves.map,alphaTest:.32,side:T.DoubleSide});
    mesh.customDepthMaterial.onBeforeCompile=sway;
   }
   mesh.castShadow=mesh.receiveShadow=true;
   scene.add(mesh);
  }
 }
 return {tree,finish,cluster};
}
