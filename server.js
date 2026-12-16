import { createClient } from '@libsql/client'
import { makeApp } from './backend/app.js'
import express from 'express'
const app = makeApp(
  createClient({ url: process.env.DB_URL || 'file:folio.db' }),
)
if (process.argv.includes('--production')) app.use(express.static('dist'))
else {
  const { createServer } = await import('vite')
  app.use(
    (await createServer({ server: { middlewareMode: true } })).middlewares,
  )
}
app.listen(process.env.PORT || 3000, () =>
  console.log(
    'Folio running on http://localhost:' + (process.env.PORT || 3000),
  ),
)
