const translations={
 "CKA 실습 노트": "CKA Lab Notes",
 "비공개 글": "Private posts",
 "초안함": "Drafts",
 "프로젝트 보기": "View projects",
 "검색": "Search",
 "프로젝트 검색": "Search projects",
 "프로젝트 목록": "Project list",
 "닫기 ✕": "Close ✕",
 "최신순": "Newest first",
 "오래된순": "Oldest first",
 "글쓰기": "Write",
 "아이템 이름, 기술, 본문 검색": "Search by project, technology or keyword",
 "새 아이템": "New project",
 "취소": "Cancel",
 "아이템 이름": "Project name",
 "사용 기술": "Technologies",
 "사용 기술 (쉼표로 구분)": "Technologies (comma-separated)",
 "작성 양식 추가": "Insert template",
 "미리보기": "Preview",
 "저장": "Save",
 "확대 닫기": "Close preview",
 "이전 그림": "Previous illustration",
 "다음 그림": "Next illustration",
 "닫기": "Close",
 "본문 읽기": "Read article",
 "본문 접기": "Close article",
 "글 목록으로": "Back to articles",
 "아직 등록한 아이템이 없습니다.": "No projects yet.",
 "검색 결과가 없습니다.": "No matching projects.",
 "아직 공개된 글이 없습니다. 비공개 글을 보려면 열람 권한이 있는 GitHub 계정으로 로그인하세요.": "No public articles yet. Sign in to GitHub with an authorized account to read private posts.",
 "편집": "Edit",
 "아이템 수정": "Edit project",
 "수정": "Edit",
 "삭제": "Delete",
 "이 글을 삭제할까요?": "Delete this article?",
 "저장하지 않고 나갈까요?": "Discard unsaved changes?",
 "저장하지 못했습니다. 연결과 글 길이를 확인한 뒤 다시 시도해 주세요.": "Could not save. Check your connection and article length, then try again.",
 "저장한 글을 불러오는 중입니다.": "Loading articles…",
 "저장한 글을 불러올 수 없습니다. 새로고침해 주세요.": "Could not load saved articles. Refresh to try again.",
 "첫 문단에는 무엇을 만들었는지 소개해 주세요.\n\n소제목은 ## 으로, 코드 블록은 위아래에 ``` 을 넣어 표시할 수 있습니다.": "Describe what you built in the first paragraph.\n\nUse ## for headings and wrap code blocks in triple backticks.",
 "주 메뉴": "Main navigation",
 "만든 이유": "Why I built it",
 "구현 과정": "How it works",
 "배운 점": "What I learned"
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
const menuLabels={Projects:'프로젝트',Articles:'글 목록',About:'소개','CKA Lab Notes':'CKA 실습 노트'}
for(const link of document.querySelectorAll('header nav a,header nav button,.indexTop strong,#archive .cka-link b')){
 const name=link.textContent
 if(menuLabels[name])bindings.push(()=>link.textContent=language==='en'?name:menuLabels[name])
}
const archiveName=document.querySelector('#archiveTitle')
if(archiveName)bindings.push(()=>archiveName.firstChild.nodeValue=language==='en'?'Articles':'글 목록')
for(const node of document.querySelectorAll('header,header *,footer *,#archive .cka-link b,.archive-actions .private-posts,dialog,dialog *,#order,.jump')){
 for(const attr of ['aria-label','placeholder']){
  const value=node.getAttribute(attr)
  if(Object.hasOwn(translations,value))bindings.push(()=>node.setAttribute(attr,tr(value)))
 }
 if(!node.children.length&&Object.hasOwn(translations,node.textContent)){
  const value=node.textContent
  bindings.push(()=>node.textContent=tr(value))
 }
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
 languageButton.textContent=english?'한국어':'EN'
 languageButton.title=english?'한국어로 전환':'Switch to English'
 languageButton.setAttribute('aria-label',languageButton.title)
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
