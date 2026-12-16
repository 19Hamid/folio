import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import express from 'express'
import { createClient } from '@libsql/client'
import { makeApp } from '../backend/app.js'

export async function suite(run) {
  const db = createClient({ url: ':memory:' })
  const server = makeApp(db).use(express.static('dist')).listen(0, '127.0.0.1')
  await new Promise((r) => server.once('listening', r))
  const url = 'http://127.0.0.1:' + server.address().port
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH })
  const errors = []
  try {
    const context = await browser.newContext()
    context.setDefaultTimeout(9000)
    context.on('page', (p) => p.on('pageerror', (err) => errors.push(err.message)))
    const page = await context.newPage()
    const click = (name) => page.getByTitle(name, { exact: true }).click()
    const saved = (p = page) => p.locator('.saved', { hasText: /^Saved$/ }).waitFor()
    await run({ context, page, url, click, saved, title: page.locator('.title') })
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
    server.close()
    db.close()
  }
}
