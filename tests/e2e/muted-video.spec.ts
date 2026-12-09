import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures'

/**
 * A video on a gallery tile plays while the pointer or the focus is on the tile: it stays where it stopped, Tab
 * between the tile's own controls doesn't restart it, and with «reduce motion» it doesn't start at all.
 */

/** A 2-second webm drawn on a canvas, added to the gallery (the same way the player's own test does it). */
async function addClip(win: Page): Promise<void> {
  await win.evaluate(async () => {
    const c = document.createElement('canvas')
    c.width = 320
    c.height = 180
    const x = c.getContext('2d')!
    const rec = new MediaRecorder(c.captureStream(30), { mimeType: 'video/webm' })
    const chunks: Blob[] = []
    rec.ondataavailable = (e) => chunks.push(e.data)
    rec.start()
    for (let i = 0; i < 60; i++) {
      x.fillStyle = `hsl(${i * 6},70%,50%)`
      x.fillRect(0, 0, 320, 180)
      await new Promise((r) => setTimeout(r, 33))
    }
    rec.stop()
    await new Promise((r) => (rec.onstop = r))
    const data = new Uint8Array(await new Blob(chunks, { type: 'video/webm' }).arrayBuffer())
    await (
      window as unknown as { vault: { rpc: (p: string, a: unknown) => Promise<unknown> } }
    ).vault.rpc('designs.importImage', {
      source: { kind: 'bytes', name: 'tile-clip.webm', mime: 'video/webm', data }
    })
  })
}

const paused = (video: Locator): Promise<boolean> =>
  video.evaluate((v: HTMLVideoElement) => v.paused)

test('відео на плитці: грає під курсором, стоїть на місці після відведення; при «зменшити рух» не стартує', async ({
  vault
}) => {
  test.setTimeout(120_000)
  const { win, go } = vault
  await addClip(win)
  await go('/designs')
  const tile = win
    .locator('[data-slot="card"]')
    .filter({ has: win.locator('video') })
    .first()
  const video = tile.locator('video')
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState), { timeout: 25_000 })
    .toBeGreaterThan(0)
  await tile.scrollIntoViewIfNeeded()
  const box = (await tile.boundingBox())!

  // Reduced motion: the pointer on the tile starts nothing, the first frame stays.
  await win.emulateMedia({ reducedMotion: 'reduce' })
  await win.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await win.waitForTimeout(600)
  expect(await paused(video)).toBe(true)
  expect(await video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeLessThan(0.2)
  await win.mouse.move(2, 2)

  // Motion allowed: it plays under the pointer and pauses where it is — no jump back to the start.
  await win.emulateMedia({ reducedMotion: 'no-preference' })
  await win.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await expect.poll(() => paused(video)).toBe(false)
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime))
    .toBeGreaterThan(0.3)
  await win.mouse.move(2, 2)
  await expect.poll(() => paused(video)).toBe(true)
  const stopped = await video.evaluate((v: HTMLVideoElement) => v.currentTime)
  await win.waitForTimeout(300)
  expect(stopped).toBeGreaterThan(0.3)
  expect(await video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBe(stopped)
})
