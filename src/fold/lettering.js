// Both faces share one grid cell. Only the original text is read aloud.
export function lettering(element){
 const pair=document.createElement('span')
 pair.className='type-pair'
 const pen=document.createElement('span')
 const print=document.createElement('span')
 print.setAttribute('aria-hidden','true')
 pen.append(...element.childNodes)
 print.append(...Array.from(pen.childNodes,node=>node.cloneNode(true)))
 pair.append(pen,print)
 element.append(pair)
 return text=>{
  pen.textContent=print.textContent=text
 }
}

export function pageLettering(){
 for(const el of document.querySelectorAll('#sections>*,#toggle,#album-title,footer>*,.bio h3,.bio p,.stamp-title>*,.stamp-foot>*')){
  lettering(el)
 }
 for(const label of document.querySelectorAll('.stamp label')){
  const text=document.createElement('span')
  text.append(label.firstChild)
  label.prepend(text)
  lettering(text)
 }
}
