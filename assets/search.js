// Only fetch the archive on other pages, and only when the reader opens search.
const searchDialog = document.querySelector('#directory')
const query = document.querySelector('#query')
const order = document.querySelector('#order')
const resultList = document.querySelector('#results')
const count = document.querySelector('#count')
let cached, oldestFirst = false
function localizeSearch() {
  const en = language === 'en'
  document.querySelector('#find').setAttribute('aria-label', en ? 'Search' : '검색')
  document.querySelector('#exit').setAttribute('aria-label', en ? 'Close' : '닫기')
  query.placeholder = en ? 'Search topics and series' : '주제, 시리즈 검색'
  const title = en ? 'Search articles' : '아티클 검색'
  query.setAttribute('aria-label', title)
  searchDialog.setAttribute('aria-label', title)
  cached = null
}
function renderResults() {
  if (!cached || !searchDialog.open) return
  const term = query.value.trim().toLowerCase()
  const matches = cached.filter(post => term.startsWith('#') ?
    post.tags.includes(term.slice(1)) : post.key.includes(term))
  order.textContent = oldestFirst ? tr('오래된순') : tr('최신순')
  order.title = oldestFirst ? tr('최신순') : tr('오래된순')
  order.hidden = matches.length < 2
  count.textContent = term ? (language === 'en' ? matches.length + (matches.length === 1 ? ' article' : ' articles') : '검색 결과 ' + matches.length + '개') : ''
  resultList.replaceChildren()
  if (oldestFirst) matches.reverse()
  for (const post of matches) {
    const link = document.createElement('a')
    link.href = post.href
    const copy = document.createElement('div')
    const title = document.createElement('h3')
    const summary = document.createElement('p')
    title.textContent = post.title
    summary.textContent = post.summary
    copy.append(title, summary)
    link.append(copy)
    if (post.cover) link.append(post.cover.cloneNode(true))
    if (post.inline) link.onclick = e => {
      e.preventDefault()
      searchDialog.close()
      paginate(post.page)
      post.inline.click()
    }
    resultList.append(link)
  }
  if (!matches.length) resultList.textContent = language === 'en' ? 'No matching articles.' : '검색 결과가 없습니다.'
}

async function openSearch(value = '') {
  query.value = value
  searchDialog.showModal()
  query.focus()
  searchDialog.scrollTop = 0
  if (!cached) {
    resultList.replaceChildren()
    order.hidden = true
    count.textContent = language === 'en' ? 'Loading…' : '불러오는 중…'
    try {
      let source = document
      if (!document.querySelector('#archiveRows')) {
        const response = await fetch(localPath('/'))
        if (!response.ok) throw new Error(response.status)
        source = new DOMParser().parseFromString(await response.text(), 'text/html')
      }
      cached = Array.from(source.querySelectorAll('#archiveRows .entry'), (row,i) => {
        const title = row.querySelector('.headline')
        const summary = row.querySelector('.copy p').textContent
        const texts = Array.from(row.querySelectorAll('template'), t =>
          [t.dataset.title,t.dataset.summary,t.content.textContent].join(' '))
        const key = [title.textContent,summary,row.dataset.tags,...texts]
        if (row.dataset.episode) key.push('CKA 실습 노트 CKA Lab Notes Engineering')
        return {
          href:title.getAttribute('href'), title:title.textContent, summary,
          key:key.join(' ').toLowerCase(), tags:row.dataset.tags.toLowerCase().split(' · '),
          cover:row.querySelector('.cover'), page:Math.floor(i/5)+1,
          inline:source === document && !row.dataset.episode ? title : null
        }
      })
    } catch {
      count.textContent = language === 'en' ? 'Could not load articles. Reopen search to retry.' : '글을 불러오지 못했습니다. 검색을 다시 열어 주세요.'
      return
    }
  }
  renderResults()
}
localizeSearch()
document.addEventListener('languagechange-blog',localizeSearch)
document.addEventListener('post-translation', () => {
  cached = null
  if (searchDialog.open) openSearch(query.value)
})
document.querySelector('#find').onclick = () => openSearch()
document.querySelector('#exit').onclick = () => searchDialog.close()
query.oninput = renderResults
// Escape in a native search field otherwise only clears the current query.
query.onkeydown = event => {
  if (event.key === 'Escape' && !event.isComposing) {
    event.preventDefault()
    searchDialog.close()
  }
}
order.onclick = () => {oldestFirst = !oldestFirst; renderResults()}
document.addEventListener('keydown', event => {
  if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey ||
      document.querySelector('dialog[open]') || event.target.matches('input, textarea, [contenteditable]')) return
  event.preventDefault()
  openSearch()
})
