import {rolldown} from 'rolldown'
import {readFileSync as read, writeFileSync} from 'node:fs'
const data=path=>'data:image/'+(path.endsWith('.png')?'png':'jpeg')+';base64,'+read(path).toString('base64')
// Mirror Vite's inline worker when the page runs directly from file://.
const worker=await rolldown({input:'src/fold/sketch-worker.js'})
const script=(await worker.generate({format:'iife',minify:true})).output[0].code
await worker.close()
const pack=await rolldown({input:'src/fold/main.js',moduleTypes:{'.png':'dataurl'},plugins:[{
 name:'inline-sketch',
 resolveId(id){if(id.endsWith('?worker&inline'))return '\0inline-sketch'},
 load(id){
  if(id==='\0inline-sketch')return `export default function(){
   const url=URL.createObjectURL(new Blob([${JSON.stringify(script)}],{type:'text/javascript'}))
   try{return new Worker(url)}finally{URL.revokeObjectURL(url)}
  }`
 }
}]})
const {output}=await pack.generate({format:'iife',minify:true,codeSplitting:false})
const items=JSON.parse(read('public/collection.json'))
for(const item of items){
 item.coverPath=item.photos[0]
 item.sketchPath=item.sketch
 item.photos=item.photos.map(path=>data('public/'+path))
 if(item.sketch)item.sketch=data('public/'+item.sketch)
}
const team=JSON.parse(read('src/fold/bureau.json')).team
for(const item of team){
 item.photos=item.photos.map(path=>data('public/'+path))
 item.sketch=data('public/'+item.sketch)
}
const json=JSON.stringify({items,team}).replaceAll('<','\\u003c')
const fontDir='node_modules/@fontsource/caveat/'
const styles=read('src/fold/style.css','utf8').replace(/@import '@fontsource\/caveat\/([^']+)';/g,(_,file)=>
 read(fontDir+file,'utf8').replace(/url\(\.\/(.*?)\)/g,(_,path)=>'url(data:font/woff2;base64,'+read(fontDir+path).toString('base64')+')'))
const html=read('index.html','utf8')
 .replace('</head>',()=> '<!-- '+read(fontDir+'LICENSE','utf8')+' -->\n</head>')
 .replace('./src/fold/brand.png',data('src/fold/brand.png'))
 .replace('./src/fold/morozova.png',data('src/fold/morozova.png'))
 .replace(/<link rel="stylesheet".*?>/,()=>'<style>'+styles+'</style>')
 .replace(/<script type="module".*?<\/script>/,()=>'<script>window.foldItems='+json+';'+output[0].code+'</script>')
writeFileSync('concepts/fold.html',html)
await pack.close()
