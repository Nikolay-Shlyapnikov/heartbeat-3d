import {readFileSync,writeFileSync} from 'node:fs';
const read = path => readFileSync(new URL(path,import.meta.url));
if(process.argv.includes('--extras'))for(const name of ['gallery','cinema']){
  let html=read(name+'.tpl').toString();
  for(const key of ['view','house']){
    const data=read('../public/media/moscow/'+key+'.jpg').toString('base64');
    html=html.replaceAll('@'+key,'data:image/jpeg;base64,'+data);
  }
  writeFileSync(new URL(name+'.html',import.meta.url),html);
}
import {mkdirSync} from 'node:fs';
const out=new URL(process.argv.includes('--dist')?'../dist/concepts/':'./',import.meta.url);
mkdirSync(out,{recursive:true});
import {rolldown} from 'rolldown';
const pack=await rolldown({input:'concepts/layers.js'});
const {output}=await pack.generate({format:'iife',minify:true});
let page=read('layers.tpl').toString().replace('@bundle',()=>output[0].code);
for(const key of ['view','house'])page=page.replace('@'+key,'data:image/jpeg;base64,'+read('../public/media/moscow/'+key+'.jpg').toString('base64'));
writeFileSync(new URL('layers.html',out),page);
await pack.close();
for(const [name,title,hint,mode,go] of [
 ['dust','Материя','Ведите по точкам или прокрутите для полёта','Рассеять','Пролететь'],
 ['passage','Анфилада','Прокрутите или потяните вверх для прохода','Оглядеться','Войти']
]){
 const bundle=await rolldown({input:'concepts/'+name+'.js'});
 const {output}=await bundle.generate({format:'iife',minify:true});
 let html=read('space.tpl').toString();
 for(const [key,value] of Object.entries({name,title,hint,mode,go}))html=html.replaceAll('@'+key,value);
 for(const key of ['view','house'])html=html.replace('@'+key,'data:image/jpeg;base64,'+read('../public/media/moscow/'+key+'.jpg').toString('base64'));
 writeFileSync(new URL(name+'.html',out),html.replace('@bundle',()=>output[0].code));
 await bundle.close();
}
