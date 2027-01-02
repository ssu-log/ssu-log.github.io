const translations={
 "CKA 실습 노트": "CKA Lab Notes",
 "비공개 글": "Private posts",
 "초안함": "Drafts",
 "최신순": "Newest first",
 "오래된순": "Oldest first",
 "본문 접기": "Close article",
 "만든 이유": "Why I built it",
 "구현 과정": "How it works",
 "배운 점": "What I learned"
}
const footerLabels={
 '전체 아티클':'All articles','CKA 실습 노트':'CKA Lab Notes','실습 다이어그램':'Lab diagrams',
 '초안함':'Drafts','비공개 글':'Private posts'
}
const langKey='sunnie.language'
function preference(){
 try{return localStorage.getItem(langKey)==='en'?'en':'ko'}catch{return 'ko'}
}
function remember(next){
 try{localStorage.setItem(langKey,next)}catch{}
}
const pageLanguage=document.documentElement.lang
let savedLanguage=preference()
let language=pageLanguage==='en'?'en':savedLanguage
const localPath=path=>language==='en'?'/en'+path:path
const tr=key=>language==='en'?(translations[key]??key):key
const languageButton=document.querySelector('#language')
const bindings=[]
for(const link of document.querySelectorAll('a[data-local]')){
 const href=link.getAttribute('href').replace(/^\/en\//,'/')
 bindings.push(()=>link.setAttribute('href',localPath(href)))
}
for(const node of document.querySelectorAll('[data-ko][data-en]')){
 bindings.push(()=>node.textContent=node.dataset[language])
}
for(const node of document.querySelectorAll('[data-label-ko]')){
 bindings.push(()=>node.setAttribute('aria-label',language==='en'?node.dataset.labelEn:node.dataset.labelKo))
}

for (const link of document.querySelectorAll('.site-footer a')) {
 const ko=Object.keys(footerLabels).find(k=>[k,footerLabels[k]].includes(link.textContent))
 if (ko) bindings.push(()=>link.textContent=language==='en'?footerLabels[ko]:ko)
}
document.querySelector('#top').onclick=()=>{
 document.querySelector('header .label').focus()
 window.scrollTo(0,0)
}
const menuButton=document.querySelector('#menuToggle')
const menu=document.querySelector('#menu')
if(menuButton&&menu){
 document.documentElement.classList.add('has-menu')
 function setMenu(open){
  menuButton.setAttribute('aria-expanded',String(open))
  menu.classList.toggle('visible',open)
 }
 menuButton.onclick=()=>{
  const open=!menu.classList.contains('visible')
  setMenu(open)
  if(open)menu.querySelector('a').focus({preventScroll:true})
 }
 document.addEventListener('click',e=>{if(!menuButton.contains(e.target))setMenu(false)})
 document.addEventListener('focusin',e=>{if(!menu.contains(e.target)&&e.target!==menuButton)setMenu(false)})
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&menu.classList.contains('visible')){setMenu(false);menuButton.focus()}
 })
}
// Home and About switch in place so an open article keeps its position.
const basePath=location.pathname.replace(/^\/en\//,'/')
function useLanguage(next){
 language=next
 document.documentElement.lang=next
 const path=localPath(basePath)
 if(location.pathname!==path)history.replaceState(history.state,'',path+location.search+location.hash)
 const english=next==='en'
 languageButton.lang=english?'ko':'en'
 languageButton.textContent=english?'한국어':'English'
 languageButton.title=english?'한국어로 전환':'Switch to English'
 languageButton.setAttribute('aria-label',languageButton.title)
 menu.setAttribute('aria-label',english?'Main navigation':'주 메뉴')
 menuButton.setAttribute('aria-label',english?'Menu':'메뉴')
 menu.querySelector('[data-github]').textContent=english?'Visit GitHub':'GitHub 보기'
 const dns=document.querySelector('[data-dns]')
 if(dns)dns.search='?lang='+language
 for(const bind of bindings)bind()
 document.dispatchEvent(new Event('languagechange-blog'))
}
if(languageButton?.tagName==='A'){
 // CKA pages have independent, fully rendered permalinks.
 languageButton.addEventListener('click',()=>remember(languageButton.lang))
 if(pageLanguage==='ko'&&language==='en'){
  location.replace(languageButton.pathname+location.search+location.hash)
 }
}else if(languageButton){
 languageButton.onclick=()=>{
  const next=language==='en'?'ko':'en'
  remember(next)
  savedLanguage=preference()
  useLanguage(next)
 }
 addEventListener('pageshow',e=>{
  if(e.persisted&&preference()!==savedLanguage){
   savedLanguage=preference()
   useLanguage(savedLanguage)
  }
 })
 useLanguage(language)
}
