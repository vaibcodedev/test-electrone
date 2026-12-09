import { mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { expect, resizeWindow, test, uid } from './fixtures'

/**
 * The log of a script run in «Локальні проєкти»: a terminal-style view of what the script printed. A real script
 * runs in a temporary project; the colours, the stderr line, the rewritten progress line, search, wrapping, copy
 * and clearing are checked on what it printed.
 */
const SCRIPT = [
  String.raw`const e = '\u001b'`,
  String.raw`console.log(e + '[32mgreen-ok' + e + '[0m plain ' + e + '[2J' + e + ']0;title\u0007' + '<b>not-markup</b>')`,
  String.raw`console.log('needle one')`,
  String.raw`console.error('boom on stderr')`,
  String.raw`console.log('needle two')`,
  String.raw`process.stdout.write('downloading 10%\rdownloading 100%\n')`,
  String.raw`console.log('long-' + 'x'.repeat(700) + '-end')`,
  String.raw`console.log('needle three')`
].join('\n')

test('лог скрипта: кольори, stderr, \\r, пошук, перенесення, копіювання, очищення', async ({
  vault
}) => {
  test.setTimeout(90_000)
  const { app, win, rpc, go } = vault
  await resizeWindow(app, win, 1366, 768)
  const dir = mkdtempSync(join(tmpdir(), 'vault-e2e-log-'))
  writeFileSync(join(dir, 'say.js'), SCRIPT)
  writeFileSync(
    join(dir, 'package.json'),
    JSON.stringify({ name: 'log-demo', scripts: { say: 'node say.js' } })
  )
  const project = await rpc('devProjects.create', { name: `Лог ${uid()}`, path: dir })
  try {
    await go('/dev')
    await rpc('devProjects.run', { projectId: project.id, script: 'say' })
    const term = win.locator('[data-terminal]').filter({ hasText: 'say' })
    const log = term.getByRole('log')
    await expect(term).toContainText('Завершено · код 0', { timeout: 30_000 })

    // Colours are drawn, not printed: no escape codes, the markup stays text, the green is a palette colour.
    await expect(log).toContainText('green-ok plain <b>not-markup</b>')
    await expect(log).not.toContainText('[32m')
    await expect(log).not.toContainText('title')
    await expect(log.locator('span', { hasText: /^green-ok$/ })).toHaveCSS(
      'color',
      /^(rgb|color)\(.+\)$/
    )
    expect(await log.locator('b').count()).toBe(0)

    // stderr is told apart; a line rewritten with \r is one line with the last text.
    await expect(log.locator('[data-stream="err"]')).toContainText('boom on stderr')
    await expect(log.locator('[data-row]', { hasText: 'downloading' })).toHaveCount(1)
    await expect(log).toContainText('downloading 100%')
    await expect(log).not.toContainText('downloading 10%')
    // The header says what it is: state, time, number of lines.
    await expect(term).toContainText(/\d+ рядк/)
    await expect(term).toContainText(/\d:\d\d:\d\d/)

    // Wrapping: a long line is one row high until «Переносити довгі рядки» is on, then it takes several.
    const long = log.locator('[data-row]', { hasText: '-end' })
    await long.scrollIntoViewIfNeeded()
    const oneRow = (await long.boundingBox())?.height ?? 0
    expect(oneRow).toBeLessThan(26)
    const wrap = term.getByRole('button', { name: 'Переносити довгі рядки' })
    await wrap.click()
    await expect(wrap).toHaveAttribute('aria-pressed', 'true')
    await expect(async () => {
      await long.scrollIntoViewIfNeeded()
      expect((await long.boundingBox())?.height ?? 0).toBeGreaterThan(40)
    }).toPass()
    await wrap.click()
    await expect(wrap).toHaveAttribute('aria-pressed', 'false')

    // Search: Ctrl+F from the log, a counter «N з M», Enter / Shift+Enter move between the matches.
    await log.click({ position: { x: 40, y: 20 } })
    await win.keyboard.press('Control+KeyF')
    const box = term.getByRole('searchbox', { name: 'Пошук у логу' })
    await expect(box).toBeFocused()
    await box.fill('needle')
    const counter = term.locator('[data-log-search] [role="status"]')
    await expect(counter).toHaveText('3 з 3')
    await win.keyboard.press('Enter')
    await expect(counter).toHaveText('1 з 3')
    await win.keyboard.press('Shift+Enter')
    await expect(counter).toHaveText('3 з 3')
    await expect(log.locator('mark[data-active]')).toHaveText('needle')
    await box.fill('no-such-text')
    await expect(counter).toHaveText('Немає збігів')
    await win.keyboard.press('Escape')
    await expect(box).toHaveCount(0)

    // Copy: the whole log (nothing is selected), without colour codes.
    await term.getByRole('button', { name: 'Копіювати виділене або весь лог' }).click()
    await expect(win.getByText('Лог скопійовано').last()).toBeVisible()
    const copied = await app.evaluate(async ({ clipboard }) => clipboard.readText())
    expect(copied).toContain('green-ok plain <b>not-markup</b>')
    expect(copied).toContain('boom on stderr')
    expect(copied).toContain('downloading 100%')
    expect(copied).not.toContain('\u001b')

    // Clear: the log empties (also in the main process: a reopened tab stays empty).
    await term.getByRole('button', { name: 'Очистити лог' }).click()
    await expect(log).toContainText('Скрипт нічого не вивів')
    expect(await rpc('devProjects.logs', (await rpc('devProjects.runs'))[0].runId)).toEqual([])
  } finally {
    await rpc('devProjects.clearFinished')
    await rpc('devProjects.remove', project.id)
    rmSync(dir, { recursive: true, force: true, maxRetries: 3 })
  }
})
