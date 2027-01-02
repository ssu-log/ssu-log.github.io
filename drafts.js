'use strict'
const $ = id => document.getElementById(id)
const prefix = 'ssu.draft.v1.'
const fields = ['title','topics','body']
let english = document.documentElement.lang === 'en'
try { english = localStorage.getItem('sunnie.language') === 'en' } catch {}
const tr = (ko,en) => english ? en : ko
let current = null, trash = false, dirty = false
const untitled = () => tr('제목 없음','Untitled')
function notice(msg='',error=false){
  $('status').textContent=msg
  $('status').classList.toggle('bad',error)
}
function problem(){
  notice(tr('저장 공간이나 접근 권한을 확인하세요. 현재 글은 Markdown으로 내보낼 수 있어요.','Check available storage and browser permissions. You can still export your draft.'),true)
}
function valid(d){
  return d && fields.every(k=>typeof d[k]==='string') && typeof d.trash==='boolean' && Number.isFinite(new Date(d.updated).getTime())
}
function all(){
  return Object.keys(localStorage).filter(k=>k.startsWith(prefix)).map(key=>{
    const d=JSON.parse(localStorage.getItem(key))
    if(!valid(d)) throw Error('invalid record')
    return {...d,key}
  }).sort((a,b)=>b.updated-a.updated)
}
function format(d){
  return new Date(d.updated).toLocaleString(tr('ko-KR','en-US'),{dateStyle:'medium',timeStyle:'short'})
}
function showList(){
  $('editor').hidden=true
  $('library').hidden=false
  $('active').setAttribute('aria-pressed',String(!trash))
  $('trash').setAttribute('aria-pressed',String(trash))
  $('list').replaceChildren()
  const q=$('search').value.trim().toLowerCase()
  try{
    const rows=all().filter(d=>d.trash===trash && fields.some(k=>d[k].toLowerCase().includes(q)))
    $('empty').textContent=rows.length?'':q?tr('검색 결과가 없어요.','No matches.'):trash?tr('휴지통이 비어 있어요.','Trash is empty.'):tr('저장된 초안이 없어요.','No drafts yet.')
    for(const d of rows){
      const row=document.createElement('li')
      function action(label,fn){
        const b=document.createElement('button')
        b.textContent=label
        b.onclick=fn
        row.append(b)
        return b
      }
      const open=action('',()=>edit(d))
      const title=document.createElement('strong'),meta=document.createElement('small')
      title.textContent=d.title.trim()||untitled()
      meta.textContent=[format(d),d.topics].filter(Boolean).join(' · ')
      open.append(title,meta)
      if(trash){
        action(tr('복원','Restore'),()=>move(d,false))
        action(tr('영구 삭제','Delete forever'),()=>{
          if(!confirm(tr('복원할 수 없습니다. 영구 삭제할까요?','Delete permanently? This cannot be undone.')))return
          try{localStorage.removeItem(d.key); showList()}catch{problem()}
        }).className='danger'
      }else action(tr('휴지통','Trash'),()=>move(d,true))
      $('list').append(row)
    }
  }catch{problem()}
}
function move(d,toTrash){
  try{
    const last=JSON.parse(localStorage.getItem(d.key))
    if(last)localStorage.setItem(d.key,JSON.stringify({...last,trash:toTrash,updated:Date.now()}))
    leave()
    notice(toTrash?tr('휴지통으로 옮겼어요.','Moved to trash.'):tr('작성 중으로 복원했어요.','Restored to drafts.'))
  }catch{problem()}
}
function edit(d){
  current=d || {key:prefix+crypto.randomUUID(),title:'',topics:'',body:'',trash:false}
  for(const k of fields){
    $(k).value=current[k]
    $(k).readOnly=current.trash
  }
  $('save').hidden=$('remove').hidden=current.trash
  $('library').hidden=true
  $('editor').hidden=false
  notice(current.trash?tr('복원하면 수정할 수 있어요.','Restore to edit.'):'')
  $('title').focus()
}
function read(){
  return Object.fromEntries(fields.map(k=>[k,$(k).value]))
}
function save(){
  if(!current||current.trash)return
  dirty=true
  try{
    const last=JSON.parse(localStorage.getItem(current.key))
    const conflict=current.updated && last?.updated!==current.updated
    const next={...read(),trash:false,updated:Date.now(),key:conflict?prefix+crypto.randomUUID():current.key}
    localStorage.setItem(next.key,JSON.stringify(next))
    current=next
    dirty=false
    notice(conflict?tr('다른 탭의 변경을 보존하고 사본을 저장했어요.','Saved a copy to keep changes in another tab.'):tr('저장됨 · ','Saved · ')+format(next))
  }catch{problem()}
}
function leave(){
  if(dirty && !confirm(tr('저장하지 못한 변경을 버릴까요?','Discard unsaved changes?')))return
  current=null
  dirty=false
  fields.forEach(k=>$(k).value='')
  notice()
  showList()
}
function download(name,text,type){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([text],{type}))
  a.download=name
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
$('download').onclick=()=>{
  const {title,topics,body}=read()
  const name=title.trim()||untitled()
  const md=['---','title: '+JSON.stringify(name),'topics: '+JSON.stringify(topics),'published: false','---','',body].join('\n')
  download(name.replace(/[^\p{L}\p{N}_-]+/gu,'-').slice(0,80)+'.md',md,'text/markdown')
}
$('backup').onclick=()=>{
  try{
    const data=all()
    if(!data.length)return notice(tr('백업할 초안이 없어요.','No drafts to back up.'))
    download('ssu-drafts-'+Date.now()+'.json',JSON.stringify({version:1,drafts:data},null,2),'application/json')
  }catch{problem()}
}
$('import').onclick=()=>$('file').click()
$('file').onchange=async()=>{
  const file=$('file').files[0]
  if(!file)return
  $('file').value=''
  const inserted=[]
  try{
    const text=await file.text()
    let rows
    if(/\.json$/i.test(file.name)){
      const data=JSON.parse(text)
      if(data.version!==1||!Array.isArray(data.drafts)||!data.drafts.every(valid))throw Error()
      rows=data.drafts
    }else{
      const m=text.match(/^---\r?\ntitle: (".*")\r?\ntopics: (".*")\r?\npublished: false\r?\n---\r?\n\r?\n/)
      rows=[{title:m?JSON.parse(m[1]):file.name.replace(/\.\w+$/,''),topics:m?JSON.parse(m[2]):'',body:m?text.slice(m[0].length):text,trash:false,updated:Date.now()}]
    }
    for(const {title,topics,body,trash,updated} of rows){
      const key=prefix+crypto.randomUUID()
      localStorage.setItem(key,JSON.stringify({key,title,topics,body,trash,updated}))
      inserted.push(key)
    }
    selectTab(false)
    notice(tr(rows.length+'개를 사본으로 가져왔어요.',rows.length+' copies imported.'))
  }catch{
    for(const key of inserted)localStorage.removeItem(key)
    notice(tr('가져오지 못했어요. 파일 형식과 저장 공간을 확인하세요.','Import failed. Check format and available space.'),true)
  }
}
function selectTab(value){
  trash=value
  $('search').value=''
  notice()
  showList()
}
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
  $('search').placeholder=tr('제목·태그·본문 검색','Search titles, topics and text')
  $('search').setAttribute('aria-label',$('search').placeholder)
  if(!current)showList()
}
$('lang').onclick=()=>{
  english=!english
  try{localStorage.setItem('sunnie.language',tr('ko','en'))}catch{}
  localize()
}
$('active').onclick=()=>selectTab(false)
$('trash').onclick=()=>selectTab(true)
$('search').oninput=showList
$('create').onclick=()=>edit()
$('back').onclick=leave
$('save').onclick=save
$('remove').onclick=()=>{if(dirty)save(); if(!dirty)move(current,true)}
fields.forEach(k=>$(k).oninput=save)
addEventListener('storage',()=>{if(!current)showList()})
addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true}})
localize()
