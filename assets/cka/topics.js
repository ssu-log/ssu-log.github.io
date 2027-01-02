const filters = document.querySelector('.filters')
const episodes = [...document.querySelectorAll('.episodes li')]
const topics = episodes.map(node => node.querySelector('.episode-copy').dataset.tags.split(' · '))
const choices = new Set()
function filterEpisodes() {
  episodes.forEach((node,i) => {
    node.hidden = choices.size > 0 && !topics[i].some(t => choices.has(t))
  })
}
for (const tag of new Set(topics.flat().filter(Boolean))) {
  const label = document.createElement('label')
  const input = document.createElement('input')
  input.type = 'checkbox'
  input.onchange = () => {
    if (input.checked) choices.add(tag)
    else choices.delete(tag)
    filterEpisodes()
  }
  label.append(input, tag)
  filters.append(label)
}
filters.querySelector('button').onclick = () => {
  choices.clear()
  for (const input of filters.querySelectorAll('input')) input.checked = false
  filterEpisodes()
}
filters.hidden = !filters.querySelector('label')
