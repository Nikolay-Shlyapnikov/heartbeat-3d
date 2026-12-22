import {showProject} from './projects.js';
import * as T from 'three';
const $=s=>document.querySelector(s), canvas=$('canvas'), dialog=$('dialog');
const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.1,100);
const maps=window.photos.map(src=>{
 const t=new T.TextureLoader().load(src);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t
});
const count=20,H=4.4,W=6.6,D=1.65;
const group=new T.Group();scene.add(group);
const mat=color=>new T.MeshStandardMaterial({color,roughness:.36,metalness:.28});
const bronze=mat(0xbd835a),top=mat(0x65554a),edge=mat(0x332b29);
const faces=maps.map(map=>new T.MeshBasicMaterial({map}));
const slices=[];
for(let i=0;i<count;i++){
 const geo=new T.BoxGeometry(W,H/count-.004,D);
 const uv=geo.attributes.uv;
 for(let j=16;j<24;j++)uv.setXY(j,.5+(uv.getX(j)-.5)*.84,(i+uv.getY(j))/count);
 const slab=new T.Mesh(geo,[bronze,bronze,top,edge,...faces]);
 const rim=new T.LineSegments(new T.EdgesGeometry(geo),new T.LineBasicMaterial({color:0xffdaa0,transparent:true,opacity:.18}));
 slab.add(rim);group.add(slab);slices.push(slab);
}
scene.add(new T.HemisphereLight(0xfff6e8,0x806c69,1.65));
for(const [x,y,z,c] of [[4,7,3,0xffddb5],[-5,2,-3,0xb4d9ff]]){
 const light=new T.DirectionalLight(c,3);light.position.set(x,y,z);scene.add(light)
}
const pad=document.createElement('canvas');pad.width=pad.height=256;
const ctx=pad.getContext('2d'),g=ctx.createRadialGradient(128,128,0,128,128,128);
g.addColorStop(0,'#000d');g.addColorStop(1,'#0000');ctx.fillStyle=g;ctx.fillRect(0,0,256,256);
const shadow=new T.Mesh(new T.PlaneGeometry(10,6),new T.MeshBasicMaterial({map:new T.CanvasTexture(pad),transparent:true,depthWrite:false}));
shadow.rotation.x=-Math.PI/2;scene.add(shadow);
function resize(){
 renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setSize(innerWidth,innerHeight);
 camera.aspect=innerWidth/innerHeight;camera.position.z=Math.max(16.6,14/camera.aspect);camera.updateProjectionMatrix()
}
resize();window.onresize=resize;
const pi=Math.PI;
let target=-.48,angle=-.48,tilt=.2,pitch=.2,spread=.66,amount=.66,drag=null,mode='wave',timer,side=0;
function setMode(m){
 clearTimeout(timer);mode=m;spread=m==='wave'? .84:0;
 if(m==='flat'){target=Math.round(target/pi)*pi;tilt=0}
 if(m==='wave'){target=Math.round(target/pi)*pi-.48;tilt=.2}
 for(const id of ['flat','wave'])$('#'+id).classList.toggle('on',id===m)
}
$('#flat').onclick=()=>setMode('flat');
$('#wave').onclick=()=>setMode('wave');
function turn(dir){
 setMode('turn');target=(Math.round(target/pi)+dir)*pi;tilt=0;
}
$('#turn').onclick=()=>turn(1);
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,target,tilt];clearTimeout(timer)};
canvas.onpointermove=e=>{
 if(!drag)return;
 target=drag[2]+(e.clientX-drag[0])*5/innerWidth;
 tilt=T.MathUtils.clamp(drag[3]+(e.clientY-drag[1])*3/innerHeight,-.75,.75)
};
canvas.onlostpointercapture=()=>{drag=null};
canvas.onwheel=e=>{
 e.preventDefault();setMode('scroll');target+=T.MathUtils.clamp(e.deltaY*.004,-.55,.55);tilt=.14;
 timer=setTimeout(()=>setMode('flat'),520)
};
window.onkeydown=e=>{if(!dialog.open&&e.key.startsWith('Arrow'))turn(e.key==='ArrowRight'?1:-1)};
$('#openPic').onclick=()=>{$('img').src=window.photos[side];dialog.showModal()};
$('dialog button').onclick=()=>dialog.close();
setMode('wave');
let prev=0;
renderer.setAnimationLoop(ms=>{
 const dt=Math.min(.05,(ms-prev)/1000);prev=ms;
 if(dialog.open)return;
 const smooth=1-Math.exp(-dt*(drag?13:4));
 angle+=(target-angle)*smooth;pitch+=(tilt-pitch)*smooth;amount+=(spread-amount)*smooth;
 const next=Number(Math.cos(angle)<0);
 if(next!==side){side=next;$('#num').textContent=side?'02 / 02':'01 / 02';showProject(next)}
 const motion=drag?0:T.MathUtils.clamp(target-angle,-1,1);
 group.rotation.x=pitch;group.position.y=.55+.08*amount*Math.sin(ms*.001);
 slices.forEach((s,i)=>{
 const f=i/(count-1)-.5;
 s.position.y=(i-(count-1)/2)*(H/count+.07*amount+.058*Math.abs(motion));
 s.rotation.y=angle+f*motion*1.6+amount*(f*1.42+.2*Math.sin(f*5+ms*.0014))
 });
 shadow.position.y=-2.38-.6*amount;
 renderer.render(scene,camera)
});

