// Jekyll renders the initial list. Enhance those same rows for quick reading.
const rows = document.querySelector('#archiveRows')
const viewer = document.querySelector('#artView')
const artFrame = viewer.querySelector('.artFrame')
const artTitle = viewer.querySelector('#artTitle')
let selectedArt

const items = Array.from(rows.children, post => {
  const find = selector => post.querySelector(selector)
  const item = {
    post, visual: document.querySelector('.visual[data-post="' + CSS.escape(find('template').dataset.url) + '"]'), link: find('.headline'), summary: find('.copy p'),
    read: find('.read'), story: find('.story'), original: find('template[lang=ko]')
  }
  for (const tag of post.querySelectorAll('.topic')) {
    tag.onclick = () => openSearch('#' + tag.textContent)
  }
  item.read.hidden = false
  item.read.onclick = () => toggle(item, item.story.hidden)
  find('.fold').onclick = () => toggle(item, false)
  if (item.visual) {
    item.visual.disabled = false
    item.visual.onclick = () => {
      displayArt(item)
      viewer.showModal()
    }
  }
  return item
})

function label(item) {
  const open = !item.story.hidden
  item.read.setAttribute('aria-expanded', String(open))
  item.read.querySelector('span').textContent = open ? tr('본문 접기') : language === 'en' ? 'Quick read' : '펼쳐 읽기'
  item.read.setAttribute('aria-label', item.read.textContent.trim() + ' · ' + item.link.textContent)
  if (item.visual) item.visual.setAttribute('aria-label',
    language === 'en' ? 'Enlarge diagram for ' + item.link.textContent : item.link.textContent + ' 그림 확대')
}

function toggle(item, open) {
  item.story.hidden = !open
  label(item)
  const target = open ? item.story : item.read
  target.focus({preventScroll:true})
  const start = open ? item.post : item.read
  start.scrollIntoView({block:open ? 'start' : 'nearest'})
}

function render() {
  const anchor = items.find(i => !i.story.hidden && !i.post.hidden && i.post.getBoundingClientRect().bottom > 90)
  const top = anchor?.post.getBoundingClientRect().top
  for (const item of items) {
    const { post, link, original, summary, story } = item
    const source = post.querySelector('template[lang="' + language + '"]') || original
    item.source = source
    link.textContent = source.dataset.title
    link.href = source.dataset.url
    summary.textContent = source.dataset.summary || source.content.querySelector('p')?.textContent.slice(0,160) || ''
    // Avoid loading interactive labs while a preview is collapsed.
    const content = source.content.cloneNode(true)
    for (const frame of content.querySelectorAll('iframe')) frame.loading = 'lazy'
    // Different episodes share subheadings such as "1. The problem".
    const prefix = story.id + '-'
    for (const node of content.querySelectorAll('[id]')) node.id = prefix + node.id
    for (const a of content.querySelectorAll('a[href^="#"]')) a.hash = prefix + a.hash.slice(1)
    story.firstElementChild.replaceChildren(content)
    story.setAttribute('aria-label', link.textContent)
    label(item)
    if (!post.dataset.episode) {
      link.onclick = e => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
        e.preventDefault()
        toggle(item, story.hidden)
      }
    }
  }
  showFeature()
  paginate()
  if (typeof postEnglish !== 'undefined') postEnglish.sync(items)
  if (anchor && !anchor.post.hidden) window.scrollBy(0, anchor.post.getBoundingClientRect().top - top)
}

// The three newest notes are always independent of the search order.
const featured = items.slice(0, 3)
const lead = document.querySelector('#featureLink')
let index = 0
function showFeature() {
  const item = featured[index]
  if (!item) return
  lead.href = item.link.href
  lead.querySelector('h1').textContent = item.link.textContent
  lead.querySelector('p').textContent = item.summary.textContent
  lead.querySelector('.cover').className = 'cover cover-feature cover-' + (item.post.dataset.episode || 'general')
  lead.onclick = item.post.dataset.episode ? null : e => {
    e.preventDefault()
    toggle(item, true)
  }
}
function advance(step) {
  index = (index + step + featured.length) % featured.length
  showFeature()
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    lead.animate([{opacity:.35}, {opacity:1}], {duration:280,easing:'ease-out'})
  }
}
if (featured.length > 1) {
  const arrows = document.querySelector('.arrows')
  arrows.hidden = false
  for (const button of arrows.children) button.onclick = () => advance(Number(button.dataset.dir))
  lead.parentElement.onkeydown = event => {
    if (['ArrowRight','ArrowLeft'].includes(event.key)) {
      event.preventDefault()
      advance(event.key === 'ArrowRight' ? 1 : -1)
    }
  }
  let start
  lead.ontouchstart = e => { start = e.touches.length === 1 ? e.touches[0] : null }
  lead.ontouchend = e => {
    if (!start) return
    const dx = e.changedTouches[0].clientX - start.clientX
    const dy = e.changedTouches[0].clientY - start.clientY
    if (Math.abs(dx) > Math.max(40, 1.5 * Math.abs(dy))) {
      if (e.cancelable) e.preventDefault()
      advance(dx < 0 ? 1 : -1)
    }
  }
}

let current = 1
function paginate(next = current) {
  current = next
  const nav = document.querySelector('.pagination')
  const pages = Math.ceil(items.length / 5)
  nav.replaceChildren()
  nav.hidden = pages < 2
  for (const [i,item] of items.entries()) item.post.hidden = Math.floor(i / 5) + 1 !== current
  if (pages < 2) return
  for (let n = 0; n <= pages+1; n++) {
    const button = document.createElement('button')
    const arrow = n === 0 || n > pages
    const target = arrow ? current + (n ? 1 : -1) : n
    button.textContent = arrow ? (n ? '›' : '‹') : n
    if (arrow) button.setAttribute('aria-label', language==='en' ? (n?'Next':'Previous') : (n?'다음':'이전'))
    button.disabled = target < 1 || target > pages
    if (n === current) button.setAttribute('aria-current','page')
    button.onclick = () => {
      paginate(target)
      document.querySelector('#archive').focus()
      document.querySelector('#archive').scrollIntoView()
    }
    nav.append(button)
  }
}
function results(){
  showFeature()
  document.dispatchEvent(new Event('post-translation'))
}
function gallery() {
  return Array.from(document.querySelectorAll('.diagram-grid .visual'), el => items.find(i => i.visual === el)).filter(Boolean)
}
function displayArt(item) {
  selectedArt = item
  artTitle.textContent = item.link.textContent
  artFrame.replaceChildren(item.visual.firstElementChild.cloneNode(true))
  for (const button of viewer.querySelectorAll('[data-step]')) button.disabled = gallery().length < 2
}
function advanceArt(step) {
  const visible = gallery()
  if (visible.length > 1) displayArt(visible[(visible.indexOf(selectedArt) + step + visible.length) % visible.length])
}
viewer.onclick = e => {
  const button = e.target.closest('[data-step]')
  if (button) advanceArt(Number(button.dataset.step))
  else if (e.target === viewer || e.target.closest('.artFrame,#artExit')) viewer.close()
}
viewer.onkeydown = e => {
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault()
    advanceArt(e.key === 'ArrowLeft' ? -1 : 1)
  }
}
let touchOrigin
artFrame.ontouchstart = e => { touchOrigin = e.touches.length === 1 ? e.touches[0] : null }
artFrame.ontouchend = e => {
  if (!touchOrigin) return
  const dx = e.changedTouches[0].clientX - touchOrigin.clientX
  const dy = e.changedTouches[0].clientY - touchOrigin.clientY
  touchOrigin = null
  if (Math.abs(dx) > Math.max(45, Math.abs(dy)*1.5)) {
    if (e.cancelable) e.preventDefault()
    advanceArt(dx > 0 ? -1 : 1)
  }
}
document.addEventListener('languagechange-blog', render)
render()
