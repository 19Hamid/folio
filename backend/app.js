import { LIMIT } from '../limits.js'
import express from 'express'
import cookieParser from 'cookie-parser'
import { z } from 'zod'
import sanitize from './sanitize.cjs'
import { createHash, randomUUID } from 'node:crypto'
import { seed } from './seed.js'

const htmlOptions = {
  allowedTags: 'p strong em s u blockquote h1 h2 h3 ul ol li br pre code hr'.split(' '),
  allowedAttributes: { ul: ['data-type'], li: ['data-type', 'data-checked'] },
}
const fields = z.object({
  title: z
    .string()
    .max(160)
    .refine((v) => v.trim().length > 0),
  content: z
    .string()
    .max(LIMIT)
    .transform((v) => sanitize(v, htmlOptions)),
  notebook: z.string().trim().min(1).max(32),
  pinned: z.boolean(),
  cover: z.enum(['', 'hills', 'dusk', 'sea']),
})
const revision = z.number().int().positive()
const columns = 'id,title,content,notebook,pinned,cover,updated,version,trashed'
const insert = 'INSERT INTO notes (workspace,' + columns + ') VALUES (?,?,?,?,?,?,?,?,?,?)'
const format = (row) => ({
  ...row,
  pinned: !!row.pinned,
  trashed: !!row.trashed,
})
export function makeApp(db) {
  const app = express()
  app.disable('x-powered-by')
  app.use('/api', cookieParser(), express.json({ limit: '400kb' }))
  let ready
  app.use('/api', async (req, res, next) => {
    res.set('Cache-Control', 'no-store')
    if (req.get('sec-fetch-site') === 'cross-site') return res.sendStatus(403)
    ready ??= db
      .execute(
        `CREATE TABLE IF NOT EXISTS notes (
      workspace TEXT, id TEXT, title TEXT, content TEXT, notebook TEXT, pinned INTEGER,
      cover TEXT, updated INTEGER, version INTEGER, trashed INTEGER, PRIMARY KEY(workspace,id))`,
      )
      .catch((err) => {
        ready = null
        throw err
      })
    await ready
    const key = req.cookies.folio
    if (z.uuid().safeParse(key).success) req.space = key
    else {
      if (req.method !== 'GET' || req.path !== '/notes')
        return res.status(401).json({ error: 'Please reload the workspace.' })
      req.space = randomUUID()
      await db.batch(
        seed.map(([title, label, pin, cover, body], i) => ({
          sql: insert,
          args: [
            req.space,
            randomUUID(),
            title,
            body,
            label,
            pin,
            cover,
            Date.now() - [0, 45, 270, 1480, 2100, 3100, 4700, 6500][i] * 60000,
            1,
            0,
          ],
        })),
        'write',
      )
      res.cookie('folio', req.space, {
        httpOnly: true,
        sameSite: 'lax',
        secure: !!process.env.VERCEL,
        maxAge: 31536000000,
      })
    }
    next()
  })
  app.get('/api/notes', async (req, res) => {
    res.set('X-Workspace', createHash('sha256').update(req.space).digest('hex'))
    const { rows } = await db.execute(
      'SELECT ' + columns + ' FROM notes WHERE workspace=? ORDER BY updated DESC',
      [req.space],
    )
    res.json(rows.map(format))
  })
  app.post('/api/notes', async (req, res) => {
    const n = fields.strict().parse(req.body)
    const result = await db.execute(insert + ' RETURNING ' + columns, [
      req.space,
      randomUUID(),
      n.title,
      n.content,
      n.notebook,
      +n.pinned,
      n.cover,
      Date.now(),
      1,
      0,
    ])
    res.status(201).json(format(result.rows[0]))
  })
  const path = '/api/notes/:id'
  const find = (req) =>
    db.execute('SELECT ' + columns + ' FROM notes WHERE workspace=? AND id=?', [req.space, req.params.id])
  app.get(path, async (req, res) => {
    const { rows } = await find(req)
    if (!rows.length) return res.status(404).json({ error: 'Note not found' })
    res.json(format(rows[0]))
  })
  async function respond(req, res, sql, args) {
    const { rows } = await db.execute(sql + ' RETURNING ' + columns, args)
    if (rows.length) return res.json(format(rows[0]))
    const current = await find(req)
    if (!current.rows.length) return res.status(404).json({ error: 'Note not found' })
    res.status(409).json({
      error: 'This note changed elsewhere.',
      current: format(current.rows[0]),
    })
  }
  app.put(path, async (req, res) => {
    const n = fields.extend({ version: revision, trashed: z.boolean() }).strict().parse(req.body)
    return respond(
      req,
      res,
      `UPDATE notes SET title=?,content=?,notebook=?,pinned=?,cover=?,trashed=?,updated=?,version=version+1
      WHERE workspace=? AND id=? AND version=?`,
      [
        n.title,
        n.content,
        n.notebook,
        +n.pinned,
        n.cover,
        +n.trashed,
        Date.now(),
        req.space,
        req.params.id,
        n.version,
      ],
    )
  })
  app.delete(path, async (req, res) => {
    const version = revision.parse(req.body?.version)
    return respond(req, res, 'DELETE FROM notes WHERE workspace=? AND id=? AND version=? AND trashed=1', [
      req.space,
      req.params.id,
      version,
    ])
  })
  app.use('/api', (_, res) => res.status(404).json({ error: 'Unknown route' }))
  app.use('/api', (err, req, res, next) => {
    if (err instanceof z.ZodError && err.issues.some((i) => i.path[0] === 'content' && i.code === 'too_big'))
      return res
        .status(400)
        .json({ error: 'Content exceeds the ' + LIMIT + ' character limit including formatting.' })
    if (err instanceof z.ZodError || err.status === 400)
      return res.status(400).json({ error: 'Check title, content and notebook.' })
    if (err.status === 413) return res.status(413).json({ error: 'This note is too large.' })
    console.error(err.message)
    res.status(503).json({ error: 'Storage unavailable.' })
  })
  return app
}
