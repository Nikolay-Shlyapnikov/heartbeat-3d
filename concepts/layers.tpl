<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Слои города</title>
<style>
*{box-sizing:border-box}body{height:100dvh;margin:0;background:radial-gradient(ellipse at 48% 42%,#464340,#212122 57%,#101113);color:#fff7e9;font:12px Arial;overflow:hidden}
canvas{position:absolute;inset:0;touch-action:none;cursor:grab}canvas:active{cursor:grabbing}
header,footer,aside{position:fixed;left:4vw;right:4vw;display:flex;align-items:center;justify-content:space-between;pointer-events:none}
header{top:5vh}footer{bottom:5vh}aside{bottom:16vh;align-items:end}
b,small{font:11px Arial;letter-spacing:.18em;text-transform:uppercase}
b:before{content:'';display:inline-block;width:28px;height:22px;vertical-align:middle;background:repeating-linear-gradient(#edba87 0 2px,transparent 2px 5px);transform:skewY(-16deg);margin-right:16px}
small{color:#efbd8e}h1{font:normal clamp(40px,6.6vw,126px)/1 Georgia;letter-spacing:-.06em;margin:12px 0}
button{pointer-events:auto;font:inherit;color:inherit;background:#19191b66;border:1px solid #ffffff50;border-radius:32px;padding:14px 21px;cursor:pointer}
button:hover,button.on{color:#222;background:#f7dfc7}span{opacity:.74}
nav{display:flex;gap:6px}dialog{border:none;background:#101112;padding:0;width:100vw;height:100dvh;max-width:none;max-height:none}img{width:100%;height:100%;object-fit:contain}dialog button{position:absolute;right:4vw;top:5vh;color:white}
@media(max-width:750px){footer{flex-direction:column;gap:16px}footer small{display:none}aside{bottom:21vh}button{padding:11px 14px}small,b{font-size:9px}h1{font-size:36px}}
@media(max-width:680px){header strong,header b{display:none}}</style>
<canvas></canvas><header><a href="../variants.html" style="pointer-events:auto;color:inherit;text-decoration:none;font:12px Arial">← Все варианты</a><b>Слои города</b><button id="openPic">Весь кадр ↗</button></header>
<aside><div><small id="num">01 / 02</small><h1>Панорама</h1></div><small>Жилая архитектура</small></aside>
<footer><span>Вращайте мышью или прокручивайте</span><nav><button id="flat">Собрать</button><button id="wave">Волна</button><button id="turn">Оборот ↻</button></nav><small>3D / Макет</small></footer>
<dialog><img alt="Рендер дома"><button>Закрыть ×</button></dialog>
<script>window.photos=['@view','@house']</script><script>@bundle</script></html>

