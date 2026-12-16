import assert from 'node:assert/strict'
import { suite } from './harness.js'

await suite(async ({ context, page, url, click, saved, title }) => {
  await page.goto(url)
  await page.locator('.saved', { hasText: /^Saved$/ }).waitFor()
  await page.locator('.title').waitFor()
  // Exercise the custom notebook edge case, when its last note moves.
  await click('New notebook')
  await page.locator('dialog input').fill('Trip planning')
  await page.locator('dialog .primary').click()
  await page.locator('dialog').waitFor({ state: 'hidden' })
  await page.locator('.badge').click()
  await page.locator('.pop button').filter({ hasText: 'Travel' }).click()
  await saved()
  const scope = await page.locator('h1').innerText()
  assert.equal(scope, 'Travel')
  console.log('Last custom notebook member moves cleanly')
  await page.locator('aside .nav').filter({ hasText: 'All notes' }).click()

  let release
  const blocked = new Promise((resolve) => {
    release = resolve
  })
  await page.route('**/api/notes', async (route) => {
    if (route.request().method() === 'POST') await blocked
    await route.continue()
  })
  await page.locator('.new').click()
  const locked = await page.locator('main').evaluate((el) => el.inert)
  release()
  assert(locked, 'Editor must not accept edits during a delayed note switch')
  await page.locator('main:not([inert])').waitFor()
  console.log('Slow network keeps edits attached to the right note')
  assert.equal(await title.inputValue(), 'Untitled')
  await page.unroute('**/api/notes')
  const requests = []
  page.on('request', (r) => requests.push(r.url()))
  const search = page.locator('.search input')
  await search.fill('Japanese vacation')
  assert.equal(await page.locator('.card').count(), 0)
  assert(!requests.some((url) => url.includes('/model/')))
  await click('Search by meaning')
  const results = page.locator('.smart', { hasText: 'Best matches' })
  await results.waitFor({ timeout: 18000 })
  assert.equal(await page.locator('.card b').first().innerText(), 'A weekend in Kyoto')
  for (const [query, name] of [
    ['taking pictures', 'Film photography'],
    ['reading recommendations', 'Books to read'],
    ['team meeting', 'Studio standup'],
  ]) {
    await search.fill(query)
    await results.waitFor()
    assert.equal(await page.locator('.card b').first().innerText(), name)
  }
  assert(!requests.some((target) => target.startsWith('http') && !target.startsWith(url + '/')))
  console.log('On-device semantic retrieval, four paraphrases')
  await search.fill('Japanese vacation')
  await search.fill('Lisbon')
  await results.waitFor()
  assert.equal(await page.locator('.card b').first().innerText(), 'Lisbon city guide')
  await search.fill('xyzq991')
  await results.waitFor()
  assert.equal(await page.locator('.card').count(), 0)
  console.log('Latest query wins and unrelated input stays empty')
  await click('Search by meaning')
  await context.route('**/model/model.onnx', (route) => route.abort())
  await search.fill('Kyoto')
  await click('Search by meaning')
  await page.getByText(/AI unavailable/).waitFor({ timeout: 10000 })
  assert.equal(await page.locator('.card b').first().innerText(), 'A weekend in Kyoto')
  console.log('Blocked model falls back to keyword results')
})
