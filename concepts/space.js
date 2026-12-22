import {showProject} from './projects.js';
import * as T from 'three';
export const $=s=>document.querySelector(s),canvas=$('canvas'),scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.04,110);
export const renderer=new T.WebGLRenderer({canvas,antialias:true});
export const maps=window.photos.map(src=>{
 const t=new T.TextureLoader().load(src);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
});
export const state={x:0,y:0,progress:0,target:0,mode:false};
let last=0,down=null,index=-1;
const dialog=$('dialog'),label=$('#mode').textContent;
$('#full').onclick=()=>{$('img').src=window.photos[Math.max(0,index)];dialog.showModal()};
$('dialog button').onclick=()=>dialog.close();
$('#mode').onclick=()=>{
 state.mode=!state.mode;$('#mode').textContent=state.mode?'Вернуться':label
};
function step(dir){clearTimeout(timer);state.target=Math.round(state.target)+dir}
$('#go').onclick=()=>step(1);
window.onkeydown=e=>{if(!dialog.open&&e.key.startsWith('Arrow'))step(['ArrowDown','ArrowRight'].includes(e.key)?1:-1)};
let timer;canvas.onwheel=e=>{clearTimeout(timer);timer=setTimeout(()=>state.target=Math.round(state.target),480);e.preventDefault();state.target+=T.MathUtils.clamp(e.deltaY*.0012,-.18,.18)};
canvas.onpointerdown=e=>{clearTimeout(timer);canvas.setPointerCapture(e.pointerId);down=[e.clientY,state.target]};
canvas.onpointerleave=()=>state.hover=false;canvas.onpointermove=e=>{state.hover=true;
 state.x=e.clientX/innerWidth*2-1;state.y=1-e.clientY/innerHeight*2;
 if(down)state.target=down[1]+(down[0]-e.clientY)/innerHeight
};
canvas.onlostpointercapture=()=>{down=null;state.target=Math.round(state.target)};
function resize(){
 renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setSize(innerWidth,innerHeight);
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
}
resize();window.onresize=resize;
export function run(update){
 renderer.setAnimationLoop(ms=>{
 const dt=Math.min(.05,(ms-last)/1000);last=ms;
 if(dialog.open)return;
 const s=state;
 s.progress+=T.MathUtils.clamp((s.target-s.progress)*(1-Math.exp(-dt*5)),-dt*.46,dt*.46);
 const n=Math.floor(s.progress+.00001),f=s.progress+.00001-n;
 const next=Math.abs(n+(f>.62?1:0))%2;
 if(next!==index){
 index=next;$('#number').textContent='0'+(index+1)+' / 02';
 showProject(next)
 }
 $('.bar').style.transform='scaleX('+(.05+.95*f)+')';
 update(ms/1000,1-Math.exp(-dt*5),n,f);
 renderer.render(scene,camera)
 })
}

