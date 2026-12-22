<!doctype html>
<html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>01 · Архитектурная галерея</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#292b24;background:#f4f2eb;font:14px Arial;overflow:hidden}
main{height:100svh;display:grid;grid-template-rows:10% 16% 53% 13% 8%}
header,footer,.controls{display:flex;align-items:center;justify-content:space-between;margin:0 4vw}
header,footer,small{font:11px Arial;letter-spacing:.15em;text-transform:uppercase}
header{border-bottom:1px solid #ccc9bc}footer{border-top:1px solid #ccc9bc;color:#676859}
strong{display:flex;align-items:center;gap:14px;font-weight:500}
i{width:37px;height:32px;background:repeating-linear-gradient(90deg,currentColor 0 3px,transparent 3px 6px);clip-path:polygon(0 40%,100% 0,100% 100%,0 100%)}
button{font:inherit;color:inherit;background:none;border:none;cursor:pointer;padding:0}
#grid{display:flex;align-items:center;gap:12px;letter-spacing:inherit;text-transform:inherit}
#grid:before{content:'';width:6px;height:6px;background:currentColor;box-shadow:8px 0,0 8px,8px 8px;margin:-8px 9px 0 0}
h1{align-self:center;text-align:center;margin:0;font:normal min(6.3vw,9vh)/1 Georgia;letter-spacing:-.055em}
#rail{position:relative;perspective:1200px;touch-action:none;transform-style:preserve-3d}
.card{position:absolute;inset:2% 20%;width:60%;height:96%;overflow:hidden;transition:transform .95s cubic-bezier(.2,.72,.2,1),filter .65s,opacity .55s;box-shadow:0 18px 35px -22px #32291280}
img{width:100%;height:100%;object-fit:cover;pointer-events:none;transition:transform 1.1s}
.card[data-pos="0"]{cursor:zoom-in}
.card:hover img{transform:scale(1.055)}
.controls{justify-content:center;gap:5vw}
.arrow,#close{border:1px solid #aaa99d;border-radius:50%;width:48px;height:48px;font-size:23px}
.arrow:hover,#close:hover{background:#292b24;color:white}
#caption{min-width:215px;text-align:center;font:24px Georgia}
#caption span{display:block;color:#9e5035;font:11px Arial;letter-spacing:.16em;margin-bottom:7px}
.line{display:flex;gap:6px}.line button{padding:10px 0;width:4vw}.line b{display:block;height:2px;background:#c9c6ba}.line .on b{background:#974d32}
dialog{padding:0;border:none;background:#171813;width:100vw;max-width:none;height:100svh;max-height:none;overflow:hidden}
dialog img{pointer-events:auto;object-fit:contain;cursor:zoom-in;transition:transform .35s}
#close{position:absolute;top:20px;right:20px;background:#f4f2eb;color:#222}
@media(max-aspect-ratio:1/1){.card{inset:4% 10%;width:80%;height:92%}h1{font-size:10vw}header,footer{font-size:9px}.controls{gap:3vw}#caption{min-width:50%;font-size:20px}footer>span:last-child{display:none}}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}
</style>
<main>
<header><strong><i></i>Жилая архитектура</strong><button id="grid">Все кадры</button></header>
<h1>Городской дом</h1>
<section id="rail"></section>
<div class="controls"><button class="arrow" id="prev" aria-label="Назад">←</button><div id="caption" aria-live="polite"></div><button class="arrow" id="next" aria-label="Вперёд">→</button></div>
<footer><span>Архитектурный альбом</span><div class="line"></div><span>Нажмите для увеличения</span></footer>
</main>
<dialog><img alt=""><button id="close" aria-label="Закрыть">×</button></dialog>
<script>
const sources=['@view','@house'],shots=[['Общий вид',0,1,'50% 45%'],['Кирпичная кладка',1,1.9,'20% 12%'],['Силуэт',0,1.85,'65% 5%'],['Первый этаж',1,1,'50% 65%'],['Двор',0,1.8,'28% 100%']];
const $=s=>document.querySelector(s),rail=$('#rail'),lightbox=$('dialog'),large=$('dialog img');
let index=0,all=false,down=null,moved=false;
const cards=shots.map(([title,src,zoom,origin],i)=>{
 const b=document.createElement('button'),img=new Image(),dot=document.createElement('button');
 b.className='card';img.src=sources[src];img.alt=title;img.style.scale=zoom;img.style.transformOrigin=origin;
 b.append(img);rail.append(b);dot.innerHTML='<b></b>';dot.ariaLabel=title;$('.line').append(dot);
 dot.onclick=()=>select(i);
 b.onclick=()=>{if(moved)return;if(i!==index||all)return select(i);large.src=img.src;large.alt=title;large.style.transform='';lightbox.showModal()};
 return {b,dot};
});
function select(i,overview=false){
 index=(i+shots.length)%shots.length;all=overview;
 $('#grid').textContent=all?'Галерея':'Все кадры';
 $('#caption').innerHTML='<span>0'+(index+1)+' / 05</span>'+shots[index][0];
 cards.forEach(({b,dot},j)=>{
 const d=(j-index+7)%5-2,side=Math.sign(d);
 b.dataset.pos=d;dot.classList.toggle('on',!d);
 b.style.filter=all||!d?'none':'brightness(.79) saturate(.7)';
 b.style.opacity=!all&&Math.abs(d)>1?0:1;
 b.style.pointerEvents=b.style.opacity==='0'?'none':'auto';
 b.style.transform=all?'translate('+((j%3-1+(j>=3?.5:0))*38)+'%,'+(j<3?-20:20)+'%) scale(.36)':
 'translateX('+(d*98)+'%) translateZ('+(-Math.abs(d)*95)+'px) rotateY('+(-side*24)+'deg) scale('+(d?.85:1)+')';
 });
}
$('#grid').onclick=()=>select(index,!all);$('#prev').onclick=()=>select(index-1);$('#next').onclick=()=>select(index+1);
$('#close').onclick=()=>lightbox.close();
large.onclick=e=>{large.style.transformOrigin=e.clientX+'px '+e.clientY+'px';large.style.transform=large.style.transform?'':'scale(2)'};
large.onpointermove=e=>{if(large.style.transform)large.style.transformOrigin=e.clientX+'px '+e.clientY+'px'};
rail.onpointerdown=e=>{moved=false;down=e.clientX};
window.onpointerup=e=>{if(down!==null&&Math.abs(e.clientX-down)>40){moved=true;select(index+Math.sign(down-e.clientX))}down=null};
window.onkeydown=e=>{if(!lightbox.open&&e.key.startsWith('Arrow'))select(index+(e.key==='ArrowRight'?1:-1))};
let last=-500;rail.onwheel=e=>{if(e.timeStamp-last>500){last=e.timeStamp;select(index+Math.sign(e.deltaY||e.deltaX))}};
select(0);
</script></html>
