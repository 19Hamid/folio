import assert from 'node:assert/strict'
import { suite } from './harness.js'
import { LIMIT } from '../limits.js'

await suite(async ({ page: p, url, title, saved, click }) => {
  await p.goto(url)
  await title.fill('Race ')
  await saved()
  await p.keyboard.type('weekend')
  await saved()
  await p.reload()
  assert.equal(await title.inputValue(), 'Race weekend')
  await title.clear()
  await saved()
  assert.equal(await title.inputValue(), '')
  await p.keyboard.type('Race')
  await p.keyboard.press('ArrowLeft')
  await saved()
  await p.keyboard.type('X')
  assert.equal(await title.inputValue(), 'RacXe')
  await title.clear()
  await p.keyboard.press('Tab')
  assert.equal(await title.inputValue(), 'Untitled')
  await saved()
  console.log('Title spacing, selection and empty fallback')

  await p.locator('aside .nav').filter({ hasText: 'Pinned' }).click()
  await click('Unpin')
  await saved()
  assert.equal(await title.inputValue(), 'Design principles')
  await click('Unpin')
  await p.locator('main.empty').waitFor()
  assert.equal(await p.locator('.card').count(), 0)
  await p.locator('aside .nav').filter({ hasText: 'All notes' }).click()
  await click('Pin')
  await saved()
  await p.locator('aside .nav').filter({ hasText: 'Pinned' }).click()
  await p.locator('.search input').fill('design')
  await click('Unpin')
  await p.locator('main.empty').waitFor()
  console.log('Unpin moves the editor and clears empty filtered views')
})

await suite(async ({ page: p, url, saved }) => {
  await p.goto(url)
  const editor = p.locator('.tiptap')
  const limit = p.locator('.limit')
  const atLimit = 'a'.repeat(LIMIT - 7) // <p> and </p>
  await editor.fill(atLimit)
  await saved()
  await p.reload()
  assert.equal(await editor.innerText(), atLimit)
  await editor.fill(atLimit + 'x')
  await limit.waitFor()
  assert.match(await limit.innerText(), /60,000 characters by 1 /)
  await p.reload()
  await limit.waitFor()
  assert.equal(await editor.innerText(), atLimit + 'x')
  const file = p.waitForEvent('download')
  await limit.getByText('Export text').click()
  assert((await file).suggestedFilename().endsWith('.txt'))
  await limit.getByText('Discard changes').click()
  await p.locator('dialog .red').click()
  await limit.waitFor({ state: 'hidden' })
  assert.equal(await editor.innerText(), atLimit)
  await p.locator('.card').last().click()
  assert.notEqual(await editor.innerText(), atLimit)
  console.log('Exact HTML limit, oversized draft reload, export and confirmed discard')
})

await suite(async ({ page: p, url, title, saved }) => {
  await p.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Blocked', 'SecurityError')
      },
    }),
  )
  await p.goto(url)
  await p.getByText(/Local recovery unavailable/).waitFor()
  await title.fill('Saved without browser storage')
  await saved()
  await p.reload()
  assert.equal(await title.inputValue(), 'Saved without browser storage')
  console.log('Storage denial keeps the server editor available')
})

for (const bothFail of [true, false]) {
  await suite(async ({ context, page: a, url, saved }) => {
    const b = await context.newPage()
    await a.goto(url)
    await a.locator('.title').waitFor()
    await b.goto(url)
    await b.locator('.title').waitFor()
    const fail = (route) => route.fulfill({ status: 503, json: { error: 'Storage outage' } })
    await context.route('**/api/notes/*', (r) =>
      bothFail || r.request().postDataJSON()?.title === 'First draft' ? fail(r) : r.continue(),
    )
    await a.locator('.title').fill('First draft')
    await a.getByText(/Unsaved · Retry/).waitFor()
    await b.locator('.title').fill('Second draft')
    if (bothFail) await b.getByText(/Unsaved · Retry/).waitFor()
    else await saved(b)
    const count = await b.evaluate(
      () => Object.keys(localStorage).filter((k) => k.startsWith('folio:pending:')).length,
    )
    assert.equal(count, bothFail ? 2 : 1)
    await a.close()
    await b.close()
    await context.unroute('**/api/notes/*')
    const p = await context.newPage()
    await p.goto(url)
    await p.getByText('Save a copy').click()
    await p.locator('dialog').waitFor({ state: 'hidden' })
    await p.reload()
    for (const label of ['First draft', 'Second draft'])
      await p.locator('.card b').filter({ hasText: label }).waitFor()
    assert.equal(
      await p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('folio:pending:')).length),
      0,
    )
    console.log(
      bothFail ? 'Two unsaved tabs recover both edits' : 'A successful save preserves the other draft',
    )
  })
}

await suite(async ({ page, url, title, saved }) => {
  await page.goto(url)
  await page.evaluate(() => {
    Storage.prototype.removeItem = () => {
      throw new Error('Cleanup denied')
    }
  })
  await title.fill('Acknowledged')
  await saved()
  await page.getByText(/Local recovery unavailable/).waitFor()
  await page.reload()
  await saved()
  assert.equal(await title.inputValue(), 'Acknowledged')
  assert.equal(await page.locator('dialog[open]').count(), 0)
  console.log('Failed draft cleanup does not undo a successful server save')
})
