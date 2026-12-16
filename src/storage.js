import { ref } from 'vue'

export const storageWarning = ref('')
export function storage(fn) {
  try {
    return fn(window.localStorage)
  } catch {
    storageWarning.value = 'Local recovery unavailable. Keep this tab open until changes are saved.'
  }
}

// A document owns one pending edit at a time. Other tabs use different IDs.
const owner = 'folio:' + crypto.getRandomValues(new Uint32Array(4)).join('-')
let locks
try {
  locks = navigator.locks
  locks?.request(owner, () => new Promise(() => {})).catch(() => {})
} catch {
  /* Browser policy may also disable Web Locks. */
}
const prefix = 'folio:pending:'
let scope = ''
export function workspace(id) {
  scope = id || 'demo'
}
const key = prefix + owner
export const stash = (note) =>
  storage((s) => {
    s.setItem(key, JSON.stringify({ ...note, scope }))
    return true
  })
export const forget = () => storage((s) => s.removeItem(key))

export async function pending(notes) {
  const snapshot = await locks?.query().catch(() => null)
  const live = new Set(snapshot?.held.map((lock) => lock.name))
  const entries =
    storage((s) =>
      Object.keys(s)
        .filter((k) => k.startsWith(prefix) && !live.has(k.slice(prefix.length)))
        .map((k) => [k, s.getItem(k)]),
    ) || []
  const drafts = []
  for (const [id, raw] of entries) {
    let draft
    try {
      draft = JSON.parse(raw)
    } catch {
      continue
    }
    if (!draft || (draft.scope ? scope !== draft.scope : !notes.some((n) => n.id === draft.id))) continue
    delete draft.scope
    // Never remove a newer edit that replaced the snapshot we read.
    const clear = () =>
      storage((s) => {
        if (s.getItem(id) === raw) s.removeItem(id)
      })
    drafts.push({ draft, clear })
  }
  return drafts
}
