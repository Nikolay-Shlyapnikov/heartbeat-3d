import {rolldown} from 'rolldown'
import {readFileSync as read, writeFileSync} from 'node:fs'
const data=path=>'data:image/'+(path.endsWith('.png')?'png':'jpeg')+';base64,'+read(path).toString('base64')
const pack=await rolldown({input:'src/fold/main.js',moduleTypes:{'.png':'dataurl'}})
const {output}=await pack.generate({format:'iife',minify:true,codeSplitting:false})
const items=JSON.parse(read('public/collection.json'))
for(const item of items)item.photos=item.photos.map(path=>data('public/'+path))
const json=JSON.stringify(items).replaceAll('<','\\u003c')
const html=read('index.html','utf8')
 .replace('./src/fold/brand.png',data('src/fold/brand.png'))
 .replace(/<link rel="stylesheet".*?>/,()=>'<style>'+read('src/fold/style.css','utf8')+'</style>')
 .replace(/<script type="module".*?<\/script>/,()=>'<script>window.foldItems='+json+';'+output[0].code+'</script>')
writeFileSync('concepts/fold.html',html)
await pack.close()
