<!doctype html>
<html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>02 · Дом в разное время суток</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#121b26;color:#fff9ed;font:14px Arial;overflow:hidden;--night:.38}
main,.scene,.shade,.sun{position:fixed;inset:0}
main{touch-action:none}
.scene{overflow:hidden;transition:opacity 1.4s;opacity:0}
.scene.active{opacity:1}
.frame{position:absolute;left:50%;top:50%;width:max(100vw,177.78svh);height:max(56.25vw,100svh);transform:translate(-50%,-50%);transition:translate 1.8s ease-out}
.active .frame{animation:move 20s ease-in-out infinite alternate}
@keyframes move{from{scale:1.04}to{scale:1.16}}
img,svg{position:absolute;width:100%;height:100%;inset:0}
img{filter:brightness(calc(1.05 - var(--night)*.6)) saturate(calc(1.03 - var(--night)*.44))}
.blue{position:absolute;inset:0;background:linear-gradient(#162f66,#405184 46%,#0e2038);mix-blend-mode:multiply;opacity:var(--night)}
svg{mix-blend-mode:screen;opacity:var(--night);filter:drop-shadow(0 0 6px #ffae54)}
.sun{background:radial-gradient(ellipse at 30% 16%,#fff5c3cb,transparent 23%),linear-gradient(145deg,#ff944c8a,transparent 60%);mix-blend-mode:screen;opacity:var(--glow,.48)}
.shade{background:linear-gradient(#07101988,transparent 24%,transparent 42%,#060c11b8 86%,#080d13db),linear-gradient(65deg,#0d151c77,transparent 58%);pointer-events:none}
header,footer{position:fixed;left:5vw;right:5vw;display:flex;align-items:center;justify-content:space-between}
header{top:5vh}footer{bottom:5vh;padding-top:22px;border-top:1px solid #ffffff50}
button{font:inherit;background:none;color:inherit;cursor:pointer;border:none;padding:0}
.brand,small,.count,label{font:11px Arial;letter-spacing:.18em;text-transform:uppercase}
.brand{display:flex;align-items:center;gap:14px}
.brand:before{content:'';width:32px;height:30px;background:repeating-linear-gradient(90deg,currentColor 0 3px,transparent 3px 6px);clip-path:polygon(0 40%,100% 0,100% 100%,0 100%)}
#clean{border:1px solid #ffffff80;border-radius:32px;padding:12px 19px;font-size:12px}
article{position:fixed;left:5vw;bottom:19vh;pointer-events:none;transition:opacity .5s}
small{display:flex;align-items:center;gap:16px}
small:before{content:'';width:44px;height:1px;background:#ffdea4}
h1{font:normal clamp(48px,8.6vw,148px)/.98 Georgia;letter-spacing:-.06em;margin:20px 0 0}
.switch,label{display:flex;gap:18px;align-items:center}
.switch button{width:48px;height:48px;border-radius:50%;border:1px solid #ffffff90;font-size:22px}
button:hover{background:#ffffff24}
input{width:min(20vw,270px);cursor:ew-resize;accent-color:#ffe0a6}
output{color:#ffe0a6;letter-spacing:.08em;font-size:13px;font-variant-numeric:tabular-nums}
.quiet :is(article,footer,.brand){display:none}
.quiet #clean{margin-left:auto;opacity:.65}
@media(max-width:700px){footer{flex-direction:column;gap:22px;align-items:stretch}article{bottom:26vh}label,.switch{justify-content:space-between}input{width:40vw}header{top:3vh}.brand,small,label{font-size:9px}.switch .count{margin-right:auto}.brand{gap:7px}#clean{padding:10px}.brand:before{width:24px}}
@media(prefers-reduced-motion:reduce){.active .frame{animation:none}.scene{transition:none}}
</style>
<main>
<div class="scene active"><div class="frame"><img alt="Жилой дом со стороны двора" src="@view"><div class="blue"></div><svg viewBox="0 0 640 360" preserveAspectRatio="none"></svg></div></div>
<div class="scene"><div class="frame"><img alt="Детали фасада" src="@house"><div class="blue"></div><svg viewBox="0 0 640 360" preserveAspectRatio="none"></svg></div></div>
<div class="sun"></div></main><div class="shade"></div>
<header><div class="brand">Жилая архитектура</div><button id="clean">Скрыть текст</button></header>
<article><small>Вид со двора</small><h1>В свете дня</h1></article>
<footer><div class="switch"><span class="count">01 &nbsp; / &nbsp; 02</span><button aria-label="Назад">←</button><button aria-label="Вперёд">→</button></div>
<label>Свет <input type="range" min="0" max="100" value="44" aria-label="От дня к ночи"><output></output></label></footer>
<script>
const $=s=>document.querySelector(s), scenes=[...document.querySelectorAll('.scene')];
let current=0, touch, last=-1200;
const panes=(index,points,alpha)=>scenes[index].querySelector('svg').insertAdjacentHTML('beforeend','<polygon points="'+points+'" fill="#ffb355" opacity="'+alpha+'"/>');
// Window positions in the original views, normalized to 640 by 360.
for(const [x,y,w,step] of [[169,87,4,8.6],[187,85,5,8.7],[200,83,4,8.8],[242,76,6,9.3],[261,74,4,9.4],[346,61,6,10.2],[366,58,5,10.3],[391,56,5,10.5],[412,53,5,10.7],[444,49,6,10.9]]){
 for(let row=0;row<16;row++){
 const v=y+row*step;
 if(Math.sin(x*77+row*24)<.43||v>212||(x<205&&v>165)||(x<382&&x>300&&v>148))continue;
 panes(0,[x,v,x+w,v-.5,x+w,v+5,x,v+5.5],.53+.42*Math.cos(x+row)**2);
 }}
['130,30 154,33 154,74 130,72','158,34 183,37 183,78 158,75','218,118 240,120 240,163 218,161','377,73 397,76 397,113 377,111','439,147 455,149 455,185 439,184','563,63 578,66 578,101 563,99','219,225 232,226 232,312 219,312','235,226 250,227 250,312 235,312'].forEach((p,i)=>panes(1,p,i>5?.21:.44));
function light(){
 const t=$('input').value/100;
 document.body.style.setProperty('--night',t*t);
 document.body.style.setProperty('--glow',Math.sin(t*Math.PI)**3*.64);
 $('output').textContent=t<.32?'День':t<.76?'Закат':'Вечер';
 $('h1').textContent=current?'Ритм фасада':t<.32?'В свете дня':t<.76?'На закате':'Свет в окнах';
}
function flip(){
 current=1-current;
 scenes.forEach((s,i)=>s.classList.toggle('active',i===current));
 $('small').textContent=current?'Крупный план':'Вид со двора';
 $('.count').textContent='0'+(current+1)+'   /   02';light();
}
$('input').oninput=light;light();
document.querySelectorAll('.switch button').forEach(b=>b.onclick=flip);
$('#clean').onclick=()=>$('#clean').textContent=document.body.classList.toggle('quiet')?'Вернуть текст':'Скрыть текст';
window.onkeydown=e=>{if(e.target.tagName!=='INPUT'&&['ArrowRight','ArrowLeft'].includes(e.key))flip()};
const stage=$('main');
stage.onwheel=e=>{if(Math.abs(e.deltaY)>9&&e.timeStamp-last>1300){last=e.timeStamp;flip()}};
stage.onpointerdown=e=>touch=e.clientX;
stage.onpointerup=e=>{if(Math.abs(touch-e.clientX)>45)flip();touch=null};
stage.onpointermove=e=>{if(e.pointerType==='mouse'&&!matchMedia('(prefers-reduced-motion:reduce)').matches)
 $('.active .frame').style.translate=(.5-e.clientX/innerWidth)*2+'vw '+(.5-e.clientY/innerHeight)*2+'vh'};
</script></html>
