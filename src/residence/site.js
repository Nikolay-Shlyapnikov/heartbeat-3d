import './site.css';
import {createWorld} from './world.js';
const projects=[
 {id:'krona',title:'Крона',photo:'view',district:'Приморский',floors:22,years:'2021-2024',homes:528,
 headline:'Свет между деревьями',text:'С края двора дом виден целиком. Светлая середина фасада ловит солнце, а кирпичные края почти совпадают по цвету со стволами деревьев. Дорожки расходятся от подъездов и снова встречаются на газоне.'},
 {id:'brick',title:'Кирпичный',photo:'house',district:'Московский',floors:16,years:'2022-2024',homes:312,
 headline:'На уровне улицы',text:'У входа кирпичная кладка уступает место тёмным панелям и стеклу. Двери утоплены в фасад. Над ними ритм окон меняют небольшие балконы и широкие простенки из светлого кирпича.'}
];
const $=s=>document.querySelector(s);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
history.scrollRestoration='manual';
projects.forEach((p,i)=>{
 const next=projects[1-i],src=window.renders?.[p.photo]||'./media/moscow/'+p.photo+'.jpg';
 $('.list').insertAdjacentHTML('beforeend',`<a href="#${p.id}"><img src="${src}" alt=""><span>0${i+1} / ${p.district} район</span><strong>${p.title} ↗</strong></a>`);
 $('main').insertAdjacentHTML('beforeend',`
 <section id="${p.id}">
 <div class="stage"><div class="hero"><div class="intro">
 <small><i></i> Жилой комплекс &nbsp; / &nbsp; 0${i+1}</small>
 <h1>${p.title}</h1>
 <div class="location">${p.district} район &nbsp; · &nbsp; ${p.floors} этажей</div>
 <a class="explore" href="#${p.id}-view"><b>↓</b> Исследовать дом</a>
 </div>
 <div class="base"><button class="focus" aria-pressed="false">＋ Фасад</button><span>Потяните, чтобы повернуть</span><div><a href="#${next.id}" aria-label="Предыдущий проект">←</a> 0${i+1} <em></em> 02 <a href="#${next.id}" aria-label="Следующий проект">→</a></div></div></div></div>
 <article id="${p.id}-view">
 <button class="render" aria-label="Увеличить рендер"><img src="${src}" alt="ЖК ${p.title}, вид с улицы"><span>На весь экран ↗</span></button>
 <div class="story"><div><small>ЖК «${p.title}» &nbsp; / &nbsp; ${p.district} район</small><h2>${p.headline}</h2></div><p>${p.text}</p></div>
 <dl>${[['Этажей',p.floors],['Период строительства',p.years],['Сдано квартир',p.homes]].map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
 <footer><span>Демонстрационные данные</span><a href="#${next.id}">${i?'К началу':'Следующий проект'} &nbsp; ↗</a></footer>
 </article></section>`);
});
function navigate(hash,instant=false){
 const target=document.getElementById(hash.slice(1))||$('main');
 document.querySelectorAll('dialog[open]').forEach(d=>d.close());
 if(target.tagName==='DIALOG')target.showModal();
 else if(target===$("main"))target.scrollTo({top:0});else target.scrollIntoView({behavior:instant||reduced.matches?'instant':'smooth'});
}
document.addEventListener('click',e=>{
 const focus=e.target.closest('.focus');
 if(focus){
  const on=focus.closest('.hero').classList.toggle('detail');
  focus.setAttribute('aria-pressed',String(on));
  focus.textContent=on?'− Общий вид':'＋ Фасад';
  sync();
 }
 const a=e.target.closest('a');
 if(a){
  e.preventDefault();
  if(!['#about','#collection'].includes(a.hash))history.pushState(null,'',a.hash);
  navigate(a.hash);
 }
 if(e.target.closest('.close'))e.target.closest('dialog').close();
 const photo=e.target.closest('.render');
 if(photo){
  $('#viewer img').src=photo.querySelector('img').src;
  $('#viewer img').alt=photo.querySelector('img').alt;
  $('#viewer').showModal()
 }
});
window.onpopstate=()=>navigate(location.hash,true);
window.onkeydown=e=>{
 if(!document.querySelector('dialog[open]')&&['ArrowLeft','ArrowRight'].includes(e.key))
 navigate($("main").scrollTop<$('#brick').offsetTop-5?'#brick':'#krona')
};
navigate(location.hash,true);
let world;
try{world=createWorld($('#world'),reduced)}catch(err){console.warn(err);document.body.classList.add('still')}
const blocks=[...document.querySelectorAll('section')];
function sync(){
 const index=blocks[1].getBoundingClientRect().top<innerHeight?1:0;
 const hero=blocks[index].querySelector('.stage'),r=hero.getBoundingClientRect();
 const t=Math.max(0,Math.min(1,-r.top/innerHeight));
 hero.style.setProperty("--fade",Math.max(0,1-t*3));
 const visible=r.bottom>0&&r.top<innerHeight;
 if(visible)world?.update(index,t,!!hero.querySelector(".detail"));
 world?.setActive(visible&&!document.querySelector('dialog[open]'));
}
$("main").addEventListener('scroll',sync,{passive:true});window.addEventListener('resize',sync);
new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['open'],subtree:true});
sync();


let lastHeight=innerHeight;
window.addEventListener('resize',()=>{
 const scroller=$('main');
 const near=[...document.querySelectorAll('section, article')].find(el=>
  Math.abs(el.getBoundingClientRect().top)<Math.abs(innerHeight-lastHeight)*3+2);
 if(near&&lastHeight!==innerHeight)near.scrollIntoView({behavior:'instant'});
 lastHeight=innerHeight;
 sync();
});
