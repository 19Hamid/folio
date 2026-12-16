import { ref, computed } from 'vue'
import { stash, forget, pending, workspace } from './storage.js'
import { LIMIT } from '../limits.js'

export const notes = ref([]),
  active = ref(null),
  status = ref('Loading…')
export const conflict = ref(null),
  loaded = ref(false),
  revision = ref(0)
export const current = computed(() => notes.value.find((n) => n.id === active.value))
export const excess = computed(() => Math.max(0, (current.value?.content.length || 0) - LIMIT))
const root = '/api/notes'
async function request(path = '', method = 'GET', body) {
  const response = await fetch(root + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  })
  const data = await response.json()
  if (!response.ok) throw Object.assign(new Error(data.error), { code: response.status, current: data.current })
  if (method === 'GET') workspace(response.headers.get('X-Workspace'))
  return data
}
const payload = ({ title, content, notebook, pinned, cover }) => ({
  title: title.trim() || 'Untitled',
  content,
  notebook,
  pinned,
  cover,
})
const same = (a, b) => a.trashed === b.trashed && JSON.stringify(payload(a)) === JSON.stringify(payload(b))
let timer,
  flight,
  base,
  queue = []
export const remaining = ref(0)

export async function load() {
  try {
    notes.value = await request()
    active.value = notes.value.find((n) => !n.trashed)?.id
    revision.value++
    status.value = 'Saved'
    queue = await pending(notes.value)
    await recoverNext()
    loaded.value = true
  } catch {
    status.value = 'Could not load notes'
  }
}

// Recover one at a time. A stale draft must never replace a newer server revision.
export async function recoverNext() {
  while (queue.length && !base) {
    const { draft, clear } = queue.shift()
    remaining.value = queue.length
    const saved = notes.value.find((n) => n.id === draft.id) || { id: draft.id, deleted: true }
    if (saved.deleted) notes.value.unshift({ ...draft })
    if (!saved.deleted && same(saved, draft)) {
      clear()
      continue
    }
    active.value = saved.id
    revision.value++
    if (edit(draft)) clear()
    if (saved.deleted || base.version !== draft.version) conflict.value = saved.deleted ? saved : base
    if (!(await flush())) break
  }
}

export function edit(change) {
  const n = current.value
  base ??= { ...n }
  Object.assign(n, change)
  const stored = stash(n)
  clearTimeout(timer)
  status.value = excess.value ? 'Too long' : 'Saving…'
  if (!excess.value) timer = setTimeout(flush, 600)
  return stored
}

export function flush() {
  clearTimeout(timer)
  if (!flight)
    flight = save().finally(() => {
      flight = null
    })
  return flight
}

async function save() {
  while (base && !conflict.value && !excess.value) {
    const n = current.value,
      sent = { ...n }
    let result
    try {
      result = await request('/' + n.id, 'PUT', { ...payload(n), version: n.version, trashed: n.trashed })
    } catch (err) {
      if (err.current && same(err.current, sent)) result = err.current
      else {
        if (err.current) conflict.value = err.current
        if (err.code === 404) conflict.value = { deleted: true }
        status.value = navigator.onLine ? 'Unsaved · Retry' : 'Offline · Retry'
        return false
      }
    }
    // Preserve the raw title and cursor. Changes typed during the PUT use its new version.
    n.version = result.version
    n.updated = result.updated
    if (same(n, sent)) {
      base = null
      forget()
      status.value = 'Saved'
    } else {
      base = result
      stash(n)
    }
  }
  return !base
}

export async function create(notebook, source) {
  const body = source
    ? { ...payload(source), title: (source.title.trim() || 'Untitled').slice(0, 150) + ' (copy)' }
    : { title: 'Untitled', content: '', notebook, pinned: false, cover: '' }
  const n = await request('', 'POST', body)
  notes.value.unshift(n)
  active.value = n.id
  status.value = 'Saved'
}

export async function resolve(copy = false) {
  if (flight) await flight
  const old = current.value,
    saved = conflict.value || base
  if (!saved) return
  if (copy) await create(old.notebook, old)
  if (saved.deleted) notes.value = notes.value.filter((n) => n !== old)
  else Object.assign(old, saved)
  clearTimeout(timer)
  forget()
  conflict.value = base = null
  revision.value++
  status.value = 'Saved'
  await recoverNext()
}

export async function remove() {
  const n = current.value
  await request('/' + n.id, 'DELETE', { version: n.version })
  notes.value = notes.value.filter((item) => item !== n)
}
