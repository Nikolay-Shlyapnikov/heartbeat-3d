import * as T from 'three';
import {scene,camera,renderer,state as s,maps,run} from './space.js';
scene.background=new T.Color(0x070f19);
const w=480,h=270,geo=new T.BufferGeometry(),positions=[];
for(let j=0;j<h;j++)for(let i=0;i<w;i++)positions.push((i+.5)/w,(j+.5)/h,Math.random());
geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
const clouds=maps.map((map,i)=>{
 const mat=new T.ShaderMaterial({
 uniforms:{pic:{value:map},time:{value:0},scatter:{value:0},cursor:{value:new T.Vector2()},size:{value:1},fade:{value:1},view:{value:i}},
 transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`
 uniform sampler2D pic;
 uniform float time,scatter,size,fade,view;
 uniform vec2 cursor;
 varying vec3 tint;
 void main(){
 vec2 uv=position.xy;float r=position.z;
 vec3 c=texture2D(pic,uv).rgb;
 float l=dot(c,vec3(.3,.6,.1));
 vec3 p=vec3((uv-.5)*vec2(12.,6.75),0.);
 float sky=smoothstep(.02,.13,c.b-c.r)*smoothstep(.45,.7,uv.y);
 p.z=(1.-view)*(-sky*1.6+max(0.,.26-uv.y)*6.+.38*abs(p.x)*smoothstep(2.6,5.6,abs(p.x))*.45)+.36*(l-.45)+(r-.5)*.24;
 p.xy+=.012*vec2(sin(r*542.),cos(r*123.));
 vec2 d=p.xy-cursor;
 float hit=exp(-dot(d,d)*1.6);
 p.xy+=d*hit*1.14;
 p.z+=hit*r*1.8;
 float a=r*785.+time*.35;
 p+=scatter*vec3(sin(a)*3.,cos(a)*2.,(r-.5)*9.);
 p.z+=sin(time+uv.x*9.)*.085;
 vec4 mv=modelViewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*mv;
 gl_PointSize=clamp(size*(.78+r*.46)/max(.1,-mv.z),1.,22.);
 tint=(pow(c,vec3(.87))*.93+vec3(.005,.014,.026)+hit*vec3(.25,.55,.72))*fade*smoothstep(.08,1.3,-mv.z);
 }`,
 fragmentShader:`
 varying vec3 tint;
 void main(){
 float a=1.-smoothstep(.18,.5,length(gl_PointCoord-.5));
 gl_FragColor=vec4(tint,a);
 #include <colorspace_fragment>
 }`
 });
 const obj=new T.Points(geo,mat);obj.frustumCulled=false;scene.add(obj);return obj
});
let x=0,y=0,m=0;
run((time,k,n,f)=>{
 x+=(s.x-x)*k;y+=(s.y-y)*k;m+=(Number(s.mode)-m)*k;
 const dist=Math.max(11.6,15.8/camera.aspect);
 camera.position.set(1.35*x+.62*Math.sin(time*.5),.85*y+.7,dist);
 camera.lookAt(0,-.32,0);
 clouds.forEach((obj,i)=>{
 const first=Math.abs(n)%2===i;
 const a=first?f:f-1;
 obj.position.z=dist*a*1.48;
 const u=obj.material.uniforms;
 u.fade.value=first?1-T.MathUtils.smoothstep(f,.58,.82):T.MathUtils.smoothstep(f,.27,.68);
 u.size.value=renderer.domElement.height*.037;
 u.scatter.value=m*.86+(first?T.MathUtils.smoothstep(f,0,.65):T.MathUtils.smoothstep(1-f,0,.52))*.74;
 u.cursor.value.set(!s.hover?50:x*dist*.51*camera.aspect,y*dist*.51-.32);
 u.time.value=time
 })
});

