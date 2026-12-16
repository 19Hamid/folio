import { Tokenizer } from '@huggingface/tokenizers'
import * as ort from 'onnxruntime-web/wasm'

let tokenizer, session, latest
const cache = new Map()
async function asset(name) {
  const r = await fetch('/model/' + name)
  if (!r.ok) throw Error('Cannot load ' + name)
  return name.endsWith('.json') ? r.json() : r.arrayBuffer()
}
async function initialize() {
  const [vocab, options, model, wasm] = await Promise.all(
    ['tokenizer.json', 'tokenizer_config.json', 'model.onnx', 'runtime.wasm'].map(asset),
  )
  tokenizer = new Tokenizer(vocab, options)
  ort.env.wasm.wasmPaths = {
    mjs: new URL('/model/runtime.mjs', self.location.href).href,
  }
  ort.env.wasm.numThreads = 1
  ort.env.wasm.wasmBinary = wasm
  session = await ort.InferenceSession.create(new Uint8Array(model), {
    executionProviders: ['wasm'],
  })
}
// One sequence at a time means no padding tokens in the mean.
async function embed(text) {
  const { ids } = tokenizer.encode(text)
  const tokens = ids.length > 256 ? [...ids.slice(0, 255), ids.at(-1)] : ids
  const tensor = (values) => new ort.Tensor('int64', BigInt64Array.from(values, BigInt), [1, tokens.length])
  const inputs = {
    input_ids: tensor(tokens),
    attention_mask: tensor(tokens.map(() => 1)),
  }
  if (session.inputNames.includes('token_type_ids')) inputs.token_type_ids = tensor(tokens.map(() => 0))
  const output = await session.run(inputs)
  const { data, dims } = output[session.outputNames[0]]
  const vec = new Float32Array(dims.at(-1))
  for (let i = 0; i < data.length; i++) vec[i % vec.length] += data[i]
  const norm = Math.hypot(...vec) || 1
  return vec.map((x) => x / norm)
}
let ready
self.onmessage = async ({ data: { id, query, docs } }) => {
  latest = id
  try {
    ready ??= initialize()
    await ready
    if (id !== latest) return
    const q = await embed(query.slice(0, 512))
    const scores = []
    const live = new Set(docs.map((d) => d.id))
    for (const key of cache.keys()) if (!live.has(key)) cache.delete(key)
    for (const doc of docs) {
      if (id !== latest) return
      if (cache.get(doc.id)?.text !== doc.text) {
        const vec = await embed(doc.text)
        if (id !== latest) return
        cache.set(doc.id, { text: doc.text, vec })
      }
      const { vec } = cache.get(doc.id)
      scores.push([doc.id, q.reduce((sum, v, i) => sum + v * vec[i], 0)])
    }
    if (id === latest) self.postMessage({ id, scores })
  } catch (err) {
    console.warn('Semantic search unavailable', err)
    self.postMessage({ id, failed: true })
  }
}
