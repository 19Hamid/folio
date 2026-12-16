import { ref, watch } from 'vue'
import SearchWorker from './semantic.worker.js?worker'

export function useSearch(query, documents) {
  const enabled = ref(false),
    state = ref(''),
    related = ref(new Map())
  let worker,
    sequence = 0
  function stop() {
    worker?.terminate()
    worker = null
  }
  watch(enabled, (on) => {
    if (!on) stop()
  })
  watch(
    () => (enabled.value && query.value.trim() ? [query.value.trim(), documents.value] : null),
    (job, _, cleanup) => {
      const id = ++sequence
      related.value = new Map()
      state.value = ''

      if (!job) return
      state.value = 'Searching on device…'
      let timeout
      const fail = () => {
        if (id !== sequence) return
        clearTimeout(timeout)
        stop()
        state.value = 'AI unavailable · Keyword results only'
      }
      const timer = setTimeout(() => {
        try {
          worker ??= new SearchWorker()
          worker.onerror = fail
          worker.onmessage = ({ data }) => {
            if (data.id !== sequence) return
            clearTimeout(timeout)
            if (data.failed) return fail()
            related.value = new Map(
              data.scores
                .filter(([, score]) => score >= 0.25)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 5),
            )
            state.value = 'On-device search · Best matches'
          }
          timeout = setTimeout(fail, 60000)
          worker.postMessage({ id, query: job[0], docs: job[1] })
        } catch {
          fail()
        }
      }, 300)
      cleanup(() => {
        clearTimeout(timer)
        clearTimeout(timeout)
      })
    },
  )
  return { enabled, state, related }
}
