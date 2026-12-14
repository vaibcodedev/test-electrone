import type { Locator, Page } from '@playwright/test'
import { expect, resizeWindow, test, uid, type Rpc } from './fixtures'

/**
 * The review session keeps its picture still: «Показати відповідь» doesn't move the card (the grade row is as tall
 * before the answer as after it), and a long answer in a grammar gap stays inside the sentence at 960 px.
 */

const hashPath = (win: Page): Promise<string> =>
  win.evaluate(() => location.hash.slice(1).split('?')[0])

/** A session of only `keep`: everything else due today is answered first (with the daily goal lifted). */
async function onlyThese(rpc: Rpc, keep: string[]): Promise<void> {
  await rpc('settings.update', { englishNewPerDay: 200, englishReviewsPerDay: 1000 })
  const fresh: { id: string }[] = await rpc('english.list', { stage: 'new', limit: 500 })
  const due: { id: string }[] = await rpc('english.queue')
  for (const w of [...fresh, ...due])
    if (!keep.includes(w.id)) await rpc('english.review', { id: w.id, grade: 2 })
}

const top = async (card: Locator): Promise<number> => (await card.boundingBox())!.y

/**
 * Waits until the card stops moving: two reads in a row at the same place. The card may mount mid-entrance (fade-up),
 * when the skeleton before it was seen and held its minimum, so a place read once could be a frame of the motion.
 */
async function settled(card: Locator): Promise<void> {
  let last = Number.NaN
  await expect
    .poll(async () => {
      const y = Math.round(await top(card))
      const still = y === last
      last = y
      return still
    })
    .toBe(true)
}

test.describe('тренажер English: картка не зсувається', () => {
  test('слово: «Показати відповідь» не рухає картку', async ({ vault }) => {
    test.setTimeout(90_000)
    const { win, rpc, go } = vault
    const term = `rollout${uid()}`
    const created: { id: string } = await rpc('english.create', {
      term,
      translation: 'викатка',
      example: 'We ship a staged rollout'
    })
    await onlyThese(rpc, [created.id])
    await go('/english/review')
    await expect.poll(() => hashPath(win)).toBe('/english/review')
    const card = win.locator('main [data-slot="card"]').filter({ hasText: term })
    await expect(card).toBeVisible()
    // The entrance motion (fade-up, 0.22s) is over once the card stops moving.
    await settled(card)
    await win.waitForTimeout(400)
    const before = await top(card)
    await card.getByRole('button', { name: 'Показати відповідь' }).click()
    await expect(win.getByText('Як ви згадали переклад?')).toBeVisible()
    await win.waitForTimeout(400)
    expect(Math.abs((await top(card)) - before)).toBeLessThan(1)
  })

  test('правило: довга відповідь у пропуску не виходить за речення (960 px)', async ({ vault }) => {
    test.setTimeout(90_000)
    const { app, win, rpc, go } = vault
    const name = `Perfect ${uid()}`
    const answer = 'would have been working there for several years by then'
    const created: { id: string } = await rpc('english.create', {
      term: name,
      kind: 'rule',
      translation: 'Умовний спосіб',
      example: `If he had stayed, he [${answer}|work] and we all knew it very well indeed.`
    })
    await onlyThese(rpc, [created.id])
    await resizeWindow(app, win, 960, 760)
    try {
      await go('/english/review')
      const card = win.locator('main [data-slot="card"]').filter({ hasText: `Граматика · ${name}` })
      await expect(card).toBeVisible()
      await win.waitForTimeout(400)
      const before = await top(card)
      const fits = (): Promise<boolean> =>
        card.evaluate((c) => {
          const sentence = c.querySelector<HTMLElement>('.font-display.text-headline')!
          const box = c.getBoundingClientRect()
          const r = sentence.getBoundingClientRect()
          return (
            sentence.scrollWidth <= sentence.clientWidth + 1 &&
            r.left >= box.left &&
            r.right <= box.right
          )
        })
      expect(await fits()).toBe(true)
      await win.getByRole('textbox', { name: 'Відповідь' }).fill('x')
      await win.keyboard.press('Enter')
      await expect(win.getByText('Як далося правило?')).toBeVisible()
      await win.waitForTimeout(400)
      expect(await fits()).toBe(true)
      expect(Math.abs((await top(card)) - before)).toBeLessThan(1)
    } finally {
      await resizeWindow(app, win, 1440, 900)
    }
  })
})
