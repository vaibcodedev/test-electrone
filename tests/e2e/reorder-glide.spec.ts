import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, uid } from './fixtures'

/**
 * A favourite goes to the front of «Локальні проєкти»: the cards glide to their new places (useReorderGlide) instead of
 * jumping, and no card is drawn anew.
 */
test('a favourite goes to the front and the cards glide there, none is redrawn', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  const tag = uid()
  const made: string[] = []
  for (let i = 0; i < 3; i++) {
    const p = await rpc('devProjects.create', {
      name: `Глайд ${tag} ${i}`,
      path: mkdtempSync(join(tmpdir(), 'vault-e2e-glide-'))
    })
    made.push(p.id)
  }
  await go('/dev')
  await win.locator('[data-page-search]').fill(`Глайд ${tag}`)
  const cards = win.locator('[data-flip-key]')
  await expect(cards).toHaveCount(3)
  const idsNow = (): Promise<string[]> =>
    cards.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.flipKey ?? ''))
  const before = await idsNow()
  // The same DOM nodes before and after: a card that is redrawn loses its mark.
  await cards.evaluateAll((els) =>
    els.forEach((e, i) => ((e as HTMLElement).dataset.mark = String(i)))
  )

  const last = before[2]
  await win.locator(`[data-flip-key="${last}"]`).getByRole('button', { name: 'Обране' }).click()
  // In the frames right after the move the cards on the way have a running animation…
  await expect.poll(async () => (await idsNow())[0]).toBe(last)
  const gliding = await win.evaluate(
    () => document.querySelectorAll('[data-flip-key]')[1]?.getAnimations().length ?? 0
  )
  expect(gliding).toBeGreaterThan(0)
  // …and they end: no card is left shifted.
  await expect
    .poll(() =>
      win.evaluate(() =>
        [...document.querySelectorAll('[data-flip-key]')].reduce(
          (n, e) => n + e.getAnimations().filter((a) => a.playState === 'running').length,
          0
        )
      )
    )
    .toBe(0)
  const marks = await cards.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.mark))
  expect(marks).toEqual(['2', '0', '1'])
})
