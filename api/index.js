import { createClient } from '@libsql/client/web'
import { makeApp } from '../backend/app.js'
const url = process.env.TURSO_DATABASE_URL || process.env.TURSO_URL
const authToken =
  process.env.TURSO_AUTH_TOKEN || process.env.TURSO_DATABASE_AUTH_TOKEN
export default makeApp(createClient({ url, authToken }))
