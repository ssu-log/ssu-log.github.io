// Build from the localized headings and existing Jekyll fragment IDs.
const body = document.querySelector('.cka-body')
const sections = Array.from(body.querySelectorAll('h2[id]'))
if (sections.length > 1) {
  const toc = document.createElement('details')
  toc.className = 'toc'
  const summary = document.createElement('summary')
  summary.textContent = document.documentElement.lang === 'en' ? 'On this page' : '이 글의 목차'
  const nav = document.createElement('nav')
  nav.setAttribute('aria-label', summary.textContent)
  const wide = matchMedia('(min-width: 1160px)')
  const links = sections.map(heading => {
    const a = document.createElement('a')
    a.textContent = heading.textContent
    a.href = '#' + heading.id
    a.onclick = () => { if (!wide.matches) toc.open = false }
    nav.append(a)
    return a
  })
  toc.append(summary, nav)
  body.before(toc)
  function resizeContents(){ toc.open = wide.matches }
  resizeContents()
  wide.addEventListener('change', resizeContents)
  function updateContents(){
    const active = Math.max(0,sections.findLastIndex(h => h.getBoundingClientRect().top <= 120))
    for (const [i, link] of links.entries()) {
      if (active === i) link.setAttribute('aria-current','location')
      else link.removeAttribute('aria-current')
    }
  }
  updateContents()
  window.addEventListener('scroll', updateContents, {passive:true})
}
