import { computed, ref } from 'vue'
import {
  notes,
  current,
  active,
  conflict,
  edit,
  flush,
  create,
  remove,
  resolve,
  load,
  excess,
  recoverNext,
} from './notes.js'
import { storage } from './storage.js'
import { useSearch } from './search.js'

export const dark = ref(storage((s) => s.theme) === 'dark'),
  drawer = ref(false),
  collapsed = ref(false)
export const reading = ref(false),
  focus = ref(false),
  busy = ref(false),
  error = ref('')
export const popup = ref(''),
  modal = ref(''),
  scope = ref('All notes'),
  query = ref(''),
  sort = ref('Last edited')
export const views = ['All notes', 'Pinned', 'Trash']
export const books = computed(() => [
  ...new Set(['Personal', 'Work', 'Ideas', 'Travel', ...notes.value.map((x) => x.notebook)]),
])
const colors = ['#9a82c9', '#e39a5c', '#5998c7', '#55a58c', '#d2778d']
export const color = (b) => colors[books.value.indexOf(b) % colors.length]
export function theme() {
  dark.value = !dark.value
  storage((s) => (s.theme = dark.value ? 'dark' : 'light'))
}
export function toggle(name) {
  popup.value = popup.value === name ? '' : name
}
export function ask(name) {
  popup.value = ''
  modal.value = name
  error.value = ''
}

export function date(time, full = false) {
  const d = new Date(time),
    today = new Date()
  const stamp = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  if (full)
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) + ' · ' + stamp
  if (d.toDateString() === today.toDateString()) return stamp
  today.setDate(today.getDate() - 1)
  return d.toDateString() === today.toDateString()
    ? 'Yesterday'
    : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

// Parse each unchanged note only once, even when filtering or re-sorting.
const cache = new WeakMap()
export function text(n) {
  const saved = cache.get(n)
  if (saved?.html === n.content) return saved.text
  const html = n.content.replace(/<\/(p|h\d|li)>|<br\s*\/?>/gi, '$&\n')
  const body = new DOMParser().parseFromString(html, 'text/html').body.textContent.trim()
  cache.set(n, { html: n.content, text: body })
  return body
}
export function download() {
  const n = current.value,
    a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([n.title + '\n\n' + text(n)], { type: 'text/plain' }))
  a.download = (n.title || 'Untitled') + '.txt'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  popup.value = ''
}
function matches(n, s) {
  if (n.trashed) return s === 'Trash'
  return s === 'All notes' || (s === 'Pinned' ? n.pinned : n.notebook === s)
}
export const count = (s) => notes.value.filter((n) => matches(n, s)).length
const scoped = computed(() => notes.value.filter((n) => matches(n, scope.value)))
const documents = computed(() =>
  scoped.value.map((n) => ({ id: n.id, text: (n.title + '. ' + text(n)).slice(0, 1800) })),
)
export const { enabled: smart, state: searchStatus, related } = useSearch(query, documents)
export const exact = computed(() => {
  const q = query.value.trim().toLowerCase()
  return new Set(
    scoped.value
      .filter((n) => !q || [n.title, n.notebook, text(n)].join(' ').toLowerCase().includes(q))
      .map((n) => n.id),
  )
})
export const visible = computed(() =>
  scoped.value
    .filter((n) => exact.value.has(n.id) || related.value.has(n.id))
    .sort((a, b) => {
      const direct = Number(exact.value.has(b.id)) - Number(exact.value.has(a.id))
      if (direct) return direct
      if (!exact.value.has(a.id)) return related.value.get(b.id) - related.value.get(a.id)
      if (sort.value === 'Title') return a.title.localeCompare(b.title)
      return (sort.value === 'Oldest first' ? 1 : -1) * (a.updated - b.updated)
    }),
)

function show(id, read = false) {
  active.value = id
  drawer.value = false
  reading.value = read && !!id
  if (!id) focus.value = false
  document.querySelector('article')?.scrollTo(0, 0)
}
function first() {
  show(visible.value[0]?.id)
}
function syncScope() {
  scope.value = current.value?.trashed ? 'Trash' : 'All notes'
  query.value = ''
  if (!current.value) first()
}
async function action(fn, save = true) {
  if (busy.value) return
  busy.value = true
  popup.value = error.value = ''
  try {
    if (!save || (await flush())) await fn()
    else if (!conflict.value) {
      modal.value = ''
      drawer.value = false
      reading.value = true
      if (!excess.value) error.value = 'Save this note before continuing.'
    }
  } catch (e) {
    error.value = e.code ? e.message : 'Connection failed. Please try again.'
  } finally {
    busy.value = false
  }
}
export const select = (s) =>
  action(() => {
    scope.value = s
    query.value = ''
    first()
  })
export const openNote = (id) => action(() => show(id, true))
export const add = (book) =>
  action(async () => {
    await create(book || (books.value.includes(scope.value) ? scope.value : 'Personal'))
    scope.value = book || 'All notes'
    query.value = modal.value = ''
    show(active.value, true)
    requestAnimationFrame(() => document.querySelector('.title')?.select())
  })
export function changeBook(book) {
  const inside = books.value.includes(scope.value)
  edit({ notebook: book })
  popup.value = modal.value = ''
  if (inside) scope.value = book
}
export function pin() {
  if (scope.value !== 'Pinned') return edit({ pinned: !current.value.pinned })
  action(async () => {
    edit({ pinned: false })
    if (await flush()) first()
    else if (!conflict.value) {
      await resolve()
      error.value = 'Could not unpin. Check your connection and retry.'
    }
  })
}
export const trash = () =>
  action(async () => {
    modal.value = ''
    edit({ trashed: !current.value.trashed })
    if (await flush()) first()
    else if (!conflict.value) {
      await resolve()
      error.value = 'Could not change Trash. Check your connection and retry.'
    }
  })
export const purge = () =>
  action(async () => {
    try {
      await remove()
    } catch (err) {
      if (![404, 409].includes(err.code)) throw err
      await load()
      error.value = 'The note changed in another tab. Trash has been refreshed.'
    }
    modal.value = ''
    first()
  })
export const recover = (copy) =>
  action(async () => {
    await resolve(copy)
    modal.value = ''
    syncScope()
  }, false)
export const resume = () =>
  action(async () => {
    await recoverNext()
    syncScope()
  })
export const start = async () => {
  await load()
  syncScope()
}
