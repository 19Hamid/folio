import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createClient } from '@libsql/client'
import request from 'supertest'
import { makeApp } from '../backend/app.js'

test('reopening a file-backed database preserves the same browser workspace', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'folio-'))
  const url = pathToFileURL(join(dir, 'restart.db')).href
  let db = createClient({ url })
  try {
    const agent = request.agent(makeApp(db))
    const first = await agent.get('/api/notes').expect(200)
    const cookie = first.headers['set-cookie'][0].split(';')[0]
    const { body } = await agent
      .post('/api/notes')
      .send({
        title: 'After restart',
        content: '<p>Still here</p>',
        notebook: 'Personal',
        cover: '',
        pinned: false,
      })
      .expect(201)
    db.close()
    db = createClient({ url })
    const restored = await request(makeApp(db))
      .get('/api/notes/' + body.id)
      .set('Cookie', cookie)
      .expect(200)
    assert.deepEqual(restored.body, body)
  } finally {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
