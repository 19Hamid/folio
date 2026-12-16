import { test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { createClient } from '@libsql/client'
import { makeApp } from '../backend/app.js'
let db, app, client
const path = '/api/notes'
const note = {
  title: 'Trip',
  content: '<p>Hello</p>',
  cover: '',
  notebook: 'Travel',
  pinned: false,
}
const put = (version, trashed = false) => ({ ...note, trashed, version })
beforeEach(async () => {
  db = createClient({ url: ':memory:' })
  app = makeApp(db)
  client = request.agent(app)
  await client.get(path).expect(200)
})
afterEach(() => db.close())
test('list is seeded only once', async () => assert.equal((await client.get(path)).body.length, 8))
test('create, update, trash, restore and purge', async () => {
  const { body } = await client.post(path).send(note).expect(201)
  const url = path + '/' + body.id
  await client
    .put(url)
    .send({ ...put(1), title: 'Changed' })
    .expect(200)
  assert.equal((await client.get(path)).body.find((x) => x.id === body.id).title, 'Changed')
  await client.put(url).send(put(2, true)).expect(200)
  await client.put(url).send(put(3)).expect(200)
  await client.delete(url).send({ version: 4 }).expect(409)
  await client.put(url).send(put(4, true)).expect(200)
  await client.delete(url).send({ version: 5 }).expect(200)
  await client.put(url).send(put(6)).expect(404)
})
test('reject invalid input', async () => {
  for (const field of [{ title: ' ' }, { content: 'x'.repeat(60001) }, { pinned: 0 }, { workspace: 'abc' }])
    await client
      .post(path)
      .send({ ...note, ...field })
      .expect(400)
})
test('sanitize pasted markup', async () => {
  const { body } = await client
    .post(path)
    .send({
      ...note,
      content: '<script>bad()</script><p onclick="bad()">OK</p>',
    })
    .expect(201)
  assert.equal(body.content, '<p>OK</p>')
})
test('another workspace cannot update a note by ID', async () => {
  const { body } = await client.post(path).send(note)
  const other = request.agent(app)
  await other.get(path)
  await other
    .put(path + '/' + body.id)
    .send(put(1))
    .expect(404)
  await other
    .delete(path + '/' + body.id)
    .send({ version: 1 })
    .expect(404)
})
test('two writers with the same revision cannot both succeed', async () => {
  const { body } = await client.post(path).send(note)
  const results = await Promise.all(
    ['First', 'Second'].map((title) => client.put(path + '/' + body.id).send({ ...put(1), title })),
  )
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409])
  assert.equal(results.find((r) => r.status === 409).body.current.version, 2)
})
test('session required for writes', async () => {
  await request(app).post(path).send(note).expect(401)
})
test('single-note lookup respects workspace boundaries', async () => {
  const { body } = await client.post(path).send(note)
  const url = path + '/' + body.id
  await client.get(url).expect(200, body)
  const other = request.agent(app)
  await other.get(path)
  await other.get(url).expect(404)
})
test('body length includes formatting and failures explain the limit', async () => {
  const body = (size) => ({ ...note, content: '<p>' + 'x'.repeat(size - 7) + '</p>' })
  await client.post(path).send(body(60000)).expect(201)
  const response = await client.post(path).send(body(60001)).expect(400)
  assert.match(response.body.error, /60000.*formatting/)
})
