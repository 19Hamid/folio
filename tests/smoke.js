// Use a disposable test deployment with an empty database.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
const [base, state] = process.argv.slice(2)
const api = base + '/api/notes'
if (state) {
  const { cookie, id } = JSON.parse(readFileSync(state))
  const r = await fetch(api + '/' + id, { headers: { cookie } })
  assert.equal((await r.json()).title, 'Restart check')
  console.log('Note retained after restart')
} else {
  assert.match(await (await fetch(base)).text(), /id="app"/)
  const r = await fetch(api)
  assert.equal((await r.json()).length, 8)
  const cookie = r.headers.get('set-cookie').split(';')[0]
  const data = {
    title: 'Restart check',
    content: '<p>Persistent</p>',
    notebook: 'Work',
    cover: '',
    pinned: false,
  }
  const created = await fetch(api, {
    method: 'POST',
    headers: { cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  assert.equal(created.status, 201)
  writeFileSync('.smoke.json', JSON.stringify({ cookie, id: (await created.json()).id }), { mode: 0o600 })
  console.log('UI and API ready')
}
