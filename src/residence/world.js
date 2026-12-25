import {daylight} from './daylight.js';
import {addQuay,edge,water} from './quay.js';
import * as T from 'three';
import {buildings} from './facade.js';
export function createWorld(host,reduced){
 const renderer=new T.WebGLRenderer({antialias:true});
 host.append(renderer.domElement);
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.1,100);
 const models=buildings();scene.add(...models);
 const wind={value:0},dusk={value:0};
 addQuay(scene,wind,dusk);
 const lighting=daylight(scene,renderer);
 const mirror=new T.PerspectiveCamera(), reflection=new T.WebGLRenderTarget();
 const target=new T.WebGLRenderTarget(1,1,{samples:2});
 const screen=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2);
 const clouds=new T.TextureLoader().load(window.clouds||'./media/sky/clouds.png');
 const uniforms={clouds:{value:clouds},...lighting.uniforms,mirrorPic:{value:reflection.texture},pic:{value:target.texture},time:{value:0},ratio:{value:1},line:{value:.24},evening:{value:0}};
 screen.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
 uniforms,
 vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`varying vec2 v;uniform sampler2D pic,mirrorPic,dome,clouds;uniform float yaw,exposure,loaded;uniform float time,ratio,line,evening;
 float hash(vec2 p){return fract(sin(dot(mod(p,1000.),vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 float fb(vec2 p){return noise(p)*.52+noise(p*2.15)*.27+noise(p*4.4)*.14+noise(p*9.3)*.07;}
 void main(){
 float h=v.y-line;
 float d=abs(h);
 vec2 p=vec2(v.x*ratio,d);
 float wave=fb(vec2(p.x*48.+time*.17,log(.04+d)*145.+time*.68));
 float w=(wave-.5)*(.001+d*.14);
 vec2 reflectUV=vec2(v.x+w*.27,line+d+w);
 vec2 uv=h<0.?reflectUV:v;
 vec4 b=h<0.?texture2D(mirrorPic,vec2(reflectUV.x,clamp(1.-v.y+w,1.-line,1.))):texture2D(pic,v);
 vec2 q=vec2((uv.x-.5)*ratio,(h<0.?1.-v.y+w:v.y)-.5);
 vec3 ray=normalize(vec3(q*.65,1.));
 vec2 skyUV=vec2(yaw-atan(ray.x,ray.z)*.159155,.5+asin(max(ray.y,0.))*.31831);
 vec3 sky=texture2D(dome,skyUV+vec2(.004*sin(time*.028),0.)).rgb*exposure;
 vec3 col=pow(sky/(1.+sky),vec3(.4545));
 vec2 cloudUV=(skyUV-vec2(.295,.5))*vec2(2.56,4.)+vec2(.50+.013*sin(time*.038),.0);
 vec3 fine=texture2D(clouds,cloudUV).rgb;
 if(evening<.5&&fine.g>.01)col=fine;
 if(evening>.5){
   float glow=length(vec2(q.x-.19,q.y-.155));
   col+=vec3(.85,.43,.12)*exp(-glow*9.);
 }
 col=mix(vec3(.79,.83,.88),col,loaded);
 col=mix(col,vec3(.96,.93,.87),.2*exp(-abs(q.y)*6.));
 vec3 surface=sqrt(max(b.rgb,vec3(0.)));
 surface*=mix(vec3(1.),vec3(.92,.9,.98),evening);
 col=mix(col,surface,b.a);
 if(h<0.){
 col=mix(col,vec3(.13,.25,.3),.17+d*1.25);
 col+=.14*(wave-.5)+.22*smoothstep(.72,.93,wave);
 col*=1.-smoothstep(.0,.45,d)*.5;
 }
 col*=1.-.33*(1.-smoothstep(.0,.14,v.y));
 col+=(hash(gl_FragCoord.xy)-.5)*.012;
 gl_FragColor=vec4(col,1.);
 }`
 })));
 renderer.setClearColor(0,0);
 let zoom=0,detail=false,frame=0,current=0,t=0,active=false,angle=0,aim=0,mouse=0,last=0;
 function resize(){
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(2,Math.max(1.35,devicePixelRatio)));renderer.setSize(innerWidth,innerHeight);
  reflection.setSize(Math.round(innerWidth*.8),Math.round(innerHeight*.8));
  target.setSize(renderer.domElement.width,renderer.domElement.height);uniforms.ratio.value=camera.aspect
 }
 resize();window.addEventListener('resize',resize);
 let drag=null;
 for(const el of document.querySelectorAll('.hero')){
  el.onpointerdown=e=>{if(e.target.closest('a,button'))return;el.setPointerCapture(e.pointerId);drag=[e.clientX,aim]};
  el.onpointermove=e=>{mouse=e.clientX/innerWidth-.5;if(drag)aim=drag[1]+(e.clientX-drag[0])*5/innerWidth};
  el.onlostpointercapture=()=>drag=null;
 }
 function draw(ms){
  if(!active)return;
  const dt=Math.min(.06,(ms-last)*.001);last=ms;
  if(!reduced.matches)uniforms.time.value+=dt;
  const clock=uniforms.time.value,aspect=camera.aspect,mobile=aspect<1;
  angle+=(aim-angle)*(1-Math.exp(-dt*7));
  zoom+=(Number(detail)-zoom)*(reduced.matches?1:1-Math.exp(-dt*5));
  const base=Math.max(25.2, mobile?Math.max(34,18/aspect):28/aspect)*(1-t*.64);
  const z=T.MathUtils.lerp(base, mobile?10.4:8.3,zoom);
  const x=mobile?0:(.18-t*.21)*z*.65*aspect*(1-zoom);
  const y=T.MathUtils.lerp(mobile?(z*.65*.212):2.55,3.8,zoom);
  camera.position.set(-x,y,z);camera.lookAt(-x,y,0);
  uniforms.line.value=.5-(y-water)/((z-edge)*.64984);
  wind.value=clock;dusk.value=current;uniforms.evening.value=current;lighting.change(current);
  models.forEach((g,i)=>{
   g.visible=i===current;
   g.rotation.y=(i?.52:-.69)+angle+Math.sin(clock*.31)*.095+(reduced.matches?0:mouse*.17)+t*.65;
  });
  renderer.setRenderTarget(target);renderer.render(scene,camera);
  if(uniforms.line.value>0){
   mirror.copy(camera);mirror.position.y=2*water-y;
   renderer.shadowMap.autoUpdate=false;
   renderer.setRenderTarget(reflection);renderer.render(scene,mirror);
   renderer.shadowMap.autoUpdate=true;
  }
  renderer.setRenderTarget(null);renderer.render(screen,ortho);
  frame=requestAnimationFrame(draw)
 }
 return {update(i,p,close){if(i!==current)zoom=0;detail=close;current=i;t=reduced.matches?0:p},setActive(v){if(v&&!active)frame=requestAnimationFrame(draw);if(!v)cancelAnimationFrame(frame);active=v}}
}

