'use strict'
const $ = id => document.getElementById(id)
let english = false
try { english = localStorage.getItem('sunnie.language') === 'en' } catch {}
const tr = (ko,en) => english ? en : ko
let copies = null
function localize(){
  document.documentElement.lang=tr('ko','en')
  document.title=tr('초안함','Drafts')+' · sunnie side up'
  $('lang').textContent=tr('EN','한국어')
  $('archiveLink').href=tr('/#archive','/en/#archive')
  document.querySelector('header .label').href=tr('/','/en/')
  document.querySelectorAll('[data-en]').forEach(el=>{
    el.dataset.ko??=el.textContent
    el.textContent=tr(el.dataset.ko,el.dataset.en)
  })
  if(copies) renderCopies()
}
$('lang').onclick=()=>{
  english=!english
  try{localStorage.setItem('sunnie.language',tr('ko','en'))}catch{}
  localize()
}
localize()

// GitHub controls all remote access. This opt-in recovery path only reads old
// browser copies. The fragment is never sent to GitHub or stored by this script.
function download(name,text,type){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([text],{type}))
  a.download=name
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function renderCopies(){
  $('list').replaceChildren()
  $('backup').disabled=!copies.length
  $('status').textContent=copies.length?'':tr('이 브라우저에는 이전 초안이 없어요.','No older drafts in this browser.')
  for(const d of copies){
    const row=document.createElement('li'), title=document.createElement('span'), button=document.createElement('button')
    const name=d.title.trim()||tr('제목 없음','Untitled')
    title.textContent=(d.trash?tr('휴지통 · ','Trash · '):'')+name
    button.textContent='Markdown ↓'
    button.onclick=()=>{
      const md=['---','title: '+JSON.stringify(d.title),'topics: '+JSON.stringify(d.topics),'published: false','---','',d.body].join('\n')
      download(name.replace(/[^\p{L}\p{N}_-]+/gu,'-').slice(0,70)+'-'+d.key.slice(-8).replace(/[^a-z0-9]/gi,'')+'.md',md,'text/markdown')
    }
    row.append(title,button)
    $('list').append(row)
  }
}
function closeRecovery(){
  copies=null
  $('list').replaceChildren()
  $('status').textContent=''
  $('gateway').hidden=false
  $('recovery').hidden=true
}
$('lock').onclick=closeRecovery
$('backup').onclick=()=>{
  if(copies)download('ssu-drafts-'+Date.now()+'.json',JSON.stringify({version:1,drafts:copies},null,2),'application/json')
}
async function recover(){
  const fragment=location.hash
  if(!fragment)return
  history.replaceState(null,'',location.pathname)
  if(!/^#recover=[0-9a-f]{64}$/.test(fragment))return
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(fragment.slice(9)))
  if(Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')!=='5ebe4381e94241061ac75d1f6086957331b6294452d6b0d7e11f26e63408ddc0')return
  copies=Object.keys(localStorage).filter(k=>k.startsWith('ssu.draft.v1.')).map(key=>{
    const d=JSON.parse(localStorage.getItem(key))
    if(!['title','topics','body'].every(k=>typeof d[k]==='string'))throw Error()
    return {...d,key}
  }).sort((a,b)=>b.updated-a.updated)
  $('gateway').hidden=true
  $('recovery').hidden=false
  renderCopies()
}
addEventListener('pagehide',closeRecovery)
recover().catch(()=>{
  closeRecovery()
  $('status').textContent=tr('이전 초안을 읽을 수 없어요. 기존 데이터는 유지됩니다.','Cannot read older drafts. Original data was not changed.')
})
