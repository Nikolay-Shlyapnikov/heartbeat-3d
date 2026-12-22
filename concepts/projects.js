const projects=[
 ['ЖК «Крона»','Приморский','22 этажа','2021-2024 · 36 мес.','528'],
 ['ЖК «Кирпичный»','Московский','16 этажей','2022-2024 · 28 мес.','312']
];
const style=document.createElement('style');
style.textContent=`
#facts{position:fixed;right:4vw;bottom:16vh;z-index:4;width:clamp(258px,21vw,340px);font:13px Arial;color:#fffaf2;border:1px solid #ffffff30;background:#131518df;backdrop-filter:blur(16px);border-radius:14px;overflow:hidden}
#facts summary{list-style:none;padding:15px 17px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;color:var(--accent,#efbd8e);font-size:10px;text-transform:uppercase;letter-spacing:.13em}
#facts summary::-webkit-details-marker{display:none}
#facts summary:after{content:'+';font:17px/1 Arial}
#facts[open] summary:after{content:'−'}
#facts dl{margin:0 17px 14px}
#facts dl div{border-top:1px solid #ffffff24;display:flex;justify-content:space-between;align-items:baseline;padding:10px 0;gap:8px}
#facts dt{color:#d2d1ce;font-size:12px}
#facts dd{margin:0;font-variant-numeric:tabular-nums}
#facts p{font-size:11px;color:#b9b8b5;margin:0 17px 15px}
aside>small{display:none}section>article{position:absolute;top:-14px;left:0;width:125px}
h1{text-shadow:0 2px 22px #0009}
@media(max-width:850px),(max-height:520px){
 #facts{bottom:auto;top:calc(5vh + 56px);width:max-content;max-width:92vw}
 #facts[open]{width:min(290px,92vw)}
 #facts summary{padding:10px 14px;gap:14px}
 h1{font-size:clamp(29px,7vw,48px)}
}
@media(max-height:520px){#facts{top:3vh;right:calc(4vw + 160px)}#facts[open]{right:4vw;top:18vh}footer span{display:none}aside,section{bottom:23vh}}
`;
document.head.append(style);
const panel=document.createElement('details');
panel.id='facts';
panel.innerHTML='<summary>О проекте</summary><dl>'+['Район','Этажность','Строительство','Сдано квартир'].map(label=>'<div><dt>'+label+'</dt><dd></dd></div>').join('')+'</dl><p>Демонстрационные данные</p>';
document.body.append(panel);
const small=matchMedia('(max-width:850px),(max-height:520px)');
function resize(){panel.open=!small.matches}
small.addEventListener('change',resize);resize();
export function showProject(index){
 const [title,...values]=projects[index];
 document.querySelector('h1').textContent=title;
 panel.querySelectorAll('dd').forEach((el,i)=>el.textContent=values[i]);
}
showProject(0);

