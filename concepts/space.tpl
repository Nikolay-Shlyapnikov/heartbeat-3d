<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>@title</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#080e15;color:#faf8ee;font:13px Arial;overflow:hidden;--accent:#adebff}
canvas{display:block;touch-action:none;cursor:grab}canvas:active{cursor:grabbing}
body:after{content:"";position:fixed;inset:0;pointer-events:none;background:linear-gradient(#0006,transparent 23%,transparent 62%,#000a);z-index:1}header,footer,section{z-index:2;position:fixed;left:4vw;right:4vw;display:flex;align-items:center;justify-content:space-between;pointer-events:none}
header{top:5vh}footer{bottom:5vh}section{bottom:16vh;align-items:end}
small,strong{font:11px Arial;letter-spacing:.2em;text-transform:uppercase}
strong{display:flex;align-items:center;gap:14px}
i{width:34px;height:34px;background:radial-gradient(circle,var(--accent) 1.4px,transparent 1.8px) 0 0/7px 7px;border-radius:50%}
.passage{--accent:#ffd792;background:#100e0d}
.passage i{border:1px solid;box-shadow:inset 0 0 0 4px #18130f,inset 0 0 0 5px var(--accent);border-radius:50% 50% 0 0;background:none;color:var(--accent)}
small{color:var(--accent)}
h1{font:300 clamp(38px,6vw,112px)/1 Arial;letter-spacing:-.07em;margin:12px 0 0}
.passage h1{font-family:Georgia;letter-spacing:-.05em}
button{color:inherit;background:#10141985;border:1px solid #ffffff50;backdrop-filter:blur(10px);padding:14px 22px;border-radius:32px;cursor:pointer;font:inherit;pointer-events:auto}
button:hover,#go{background:var(--accent);color:#101419}
nav{display:flex;gap:8px}article{width:25vw;height:1px;background:#ffffff45}div.bar{height:2px;background:var(--accent);transform-origin:left}
dialog{background:#08090b;border:0;width:100vw;height:100dvh;max-width:none;max-height:none;padding:0;color:white}dialog img{width:100%;height:100%;object-fit:contain}dialog button{position:absolute;top:5vh;right:4vw}
@media(max-width:760px){header{top:3vh}strong,small{font-size:9px}button{padding:11px 14px}footer{flex-direction:column-reverse;gap:18px}article{width:92vw}section{bottom:20vh}span{font-size:11px}}
@media(max-width:680px){header strong,header b{display:none}}</style>
<body class="@name"><canvas></canvas><header><a href="../variants.html" style="pointer-events:auto;color:inherit;text-decoration:none;font:12px Arial">← Все варианты</a><strong><i></i>@title</strong><button id="full">Исходный кадр ↗</button></header>
<section><div><small id="number"></small><h1></h1></div><article><div class="bar"></div></article></section>
<footer><span>@hint</span><nav><button id="mode">@mode</button><button id="go">@go ↗</button></nav></footer>
<dialog><img alt="Рендер жилого комплекса"><button>Закрыть ×</button></dialog>
<script>window.photos=['@view','@house']</script><script>@bundle</script></body></html>

