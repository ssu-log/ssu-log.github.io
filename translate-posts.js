// Translate only a rendered copy. Stored articles and editor data always stay original.
const postEnglish=(()=>{
 const korean=/[가-힣ㄱ-ㅎㅏ-ㅣ]/
 const protectedText=/(`+[^`\n]*`+|https?:\/\/[^\s<>]+|[\w.+-]+@[\w.-]+\.[A-Za-z]+|\n+)/g
 const cache=new Map()
 let generation=0,worker,nativeEngine,pending,sequence=0,working=false,queue=[]
 const notice=document.createElement('div')
 notice.id='translationStatus'
 notice.hidden=true
 notice.setAttribute('role','status')
 document.body.append(notice)
 function status(message,retry=false){
  notice.textContent=message
  notice.hidden=!message
  if(retry){
   const button=document.createElement('button')
   button.textContent='Retry'
   button.onclick=()=>{reset();render()}
   notice.append(' ',button)
  }
 }
 function reset(){
  worker?.terminate();worker=null
  nativeEngine?.destroy?.();nativeEngine=null
  if(pending)pending.reject(new Error('Cancelled'))
 }
 function localModel(text){
  return new Promise((resolve,reject)=>{
   if(!worker){
    worker=new Worker('/translator-worker.js',{type:'module'})
    worker.onmessage=({data})=>{
     if(data.progress){
      if(pending&&language==='en')status(data.progress.startsWith('ready')?'Translating on this device…':'Loading Korean → English model…')
      return
     }
     if(data.id!==pending?.id)return
     if(data.error)pending.reject(new Error(data.error))
     else pending.resolve(data.text)
    }
    worker.onerror=()=>pending?.reject(new Error('Worker unavailable'))
   }
   const id=++sequence
   const timer=setTimeout(()=>pending?.id===id&&pending.reject(new Error('Translation timed out')),180000)
   const finish=fn=>value=>{clearTimeout(timer);pending=null;fn(value)}
   pending={id,resolve:finish(resolve),reject:finish(reject)}
   try{worker.postMessage({id,text})}catch(error){pending.reject(error)}
  })
 }
 async function sentence(text){
  if(cache.has(text))return cache.get(text)
  if(Object.hasOwn(translations,text))return translations[text]
  let value
  if(!worker&&globalThis.Translator){
   try{
    const options={sourceLanguage:'ko',targetLanguage:'en'}
    if(!nativeEngine){
     const state=await Translator.availability(options)
     if(state==='available'||(state==='downloadable'&&navigator.userActivation?.isActive))
      nativeEngine=await Translator.create(options)
    }
    if(nativeEngine)value=await nativeEngine.translate(text)
   }catch{nativeEngine=null}
  }
  if(!value){
   if(!worker&&language==='en')status('Loading Korean → English model…')
   value=await localModel(text)
  }
  if(!value?.trim())throw new Error('Empty translation')
  if(cache.size>=1500)cache.delete(cache.keys().next().value)
  cache.set(text,value.trim())
  return value.trim()
 }
 async function translate(raw,run){
  if(Object.hasOwn(translations,raw))return translations[raw]
  const parts=raw.split(protectedText)
  for(let j=0;j<parts.length;j+=2){
   const part=parts[j]
   if(!korean.test(part))continue
   const chunks=[]
   let rest=part.trim()
   while(rest.length>180){
    const prefix=rest.slice(0,180)
    let end=Math.max(prefix.lastIndexOf('. '),prefix.lastIndexOf('! '),prefix.lastIndexOf('? '))+1
    if(end<64)end=prefix.lastIndexOf(' ')
    if(end<1)end=180
    chunks.push(rest.slice(0,end));rest=rest.slice(end).trimStart()
   }
   chunks.push(rest)
   for(let k=0;k<chunks.length;k++){
    if(run!==generation)return raw
    if(korean.test(chunks[k]))chunks[k]=await sentence(chunks[k])
   }
   parts[j]=part.match(/^\s*/)[0]+chunks.join(' ')+part.match(/\s*$/)[0]
   if(j>0&&!/^\s/.test(parts[j]))parts[j]=' '+parts[j]
   if(j+1<parts.length&&!/\s$/.test(parts[j]))parts[j]+=' '
  }
  return parts.join('')
 }
 async function drain(){
  if(working)return
  working=true
  try{
   while(queue.length){
    const {node,apply,run}=queue.shift()
    const result=await translate(node.data,run)
    if(run!==generation)continue
    node.data=result
    apply?.(result)
   }
   status('')
   if(language==='en'){results();layout()}
  }catch{
   queue=[];reset()
   if(language==='en')status('Translation unavailable. Showing original text where needed.',true)
  }finally{working=false}
 }
 function sync(items){
  generation++
  queue=[]
  status('')
  if(language!=='en')return
  const body=[]
  for(const item of items){
   if(item.source.lang==='en')continue
   const {story,spread,visual}=item
   const title=story.querySelector('.story-title').firstChild
   if(title&&korean.test(title.data))queue.push({node:title,run:generation,apply:value=>{
    item.heading=value
    spread.querySelector('h2').textContent=value
    item.rowTitle.textContent=value
    visual.setAttribute('aria-label','Enlarge illustration for '+value)
    if(selectedArt===item)artTitle.textContent=value
    results();layout()
   }})
   const content=story.querySelector('div')
   const lead=content.querySelector('p')
   const walker=document.createTreeWalker(content,NodeFilter.SHOW_TEXT)
   for(let node;node=walker.nextNode();){
    if(!korean.test(node.data)||node.parentElement.closest('pre,code,kbd,samp,script,style,svg,math,[translate=no],.notranslate'))continue
    const first=lead?.contains(node)
    const job={node,run:generation,apply:first?()=>{
     spread.querySelector('p').textContent=lead.textContent.slice(0,130)
     layout()
    }:null}
    if(first)queue.push(job);else body.push(job)
   }
  }
  queue.push(...body)
  if(queue.length){
   status('Translating on this device…')
   drain()
  }
 }
 return {sync}
})()
