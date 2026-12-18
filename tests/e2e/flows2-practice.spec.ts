import type { Locator, Page } from '@playwright/test'
import { expect, test, uid, type Rpc } from './fixtures'

/**
 * Practice flows, round 2 (docs/quality-pass.md §6): a checklist template → run → ticks → «Готово X з Y» → all
 * done → reset; an English word → review session → its stage changes. Driven through the UI; RPC only checks.
 */

const hashPath = (win: Page): Promise<string> =>
  win.evaluate(() => location.hash.slice(1).split('?')[0])
const mode = (win: Page): Locator => win.locator('[data-detail-mode]').first()

/** «Переклад, приклад» of the add-word form: the other fields, folded under the one «Нове слово». */
async function openWordFields(win: Page): Promise<void> {
  const toggle = win.getByRole('button', { name: /Переклад, приклад/ })
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click()
}

/**
 * Answers every entry due today except `keep` («Згадали»), so a session holds only the test's words. The daily goal
 * is lifted first: with the default 10 new words a day, the seeded words would use it up before the test's ones.
 */
async function answerDueExcept(rpc: Rpc, keep: string[]): Promise<void> {
  await rpc('settings.update', { englishNewPerDay: 200, englishReviewsPerDay: 1000 })
  const fresh: { id: string }[] = await rpc('english.list', { stage: 'new', limit: 500 })
  const due: { id: string }[] = await rpc('english.queue')
  for (const w of [...fresh, ...due])
    if (!keep.includes(w.id)) await rpc('english.review', { id: w.id, grade: 2 })
}

/**
 * Lets the renderer catch up after an answer: main broadcasts `data:changed` before it replies, so by the time
 * two RPC round trips return, the queries it invalidated have been refetched; one frame renders them.
 */
async function settle(win: Page, rpc: Rpc): Promise<void> {
  await rpc('english.stats')
  await rpc('english.stats')
  await win.evaluate(() => new Promise((r) => requestAnimationFrame(() => r(null))))
}

test.describe('чек-лист: шаблон → запуск', () => {
  test('назва шаблону → пункти → «Запустити» → галочки → «Готово 3 з 3» → «Скинути»', async ({
    vault
  }) => {
    test.setTimeout(90_000)
    const { win, rpc, go } = vault
    const token = `cl${uid()}`
    const title = `Деплой ${token}`
    const steps = ['Зібрати реліз', 'Прогнати тести', 'Оновити гайд']

    // A template is created from its typed title (saveModel 'auto'): no empty «Новий чек-лист» before that. It
    // opens always editable, with the caret in «Додати пункт».
    await go('/checklists')
    const quick = win.getByRole('textbox', { name: 'Новий шаблон', exact: true })
    await quick.fill(title)
    await quick.press('Enter')
    await expect.poll(() => hashPath(win)).toMatch(/^\/checklists\/.+/)
    const templateId = (await hashPath(win)).split('/').pop()!
    await expect(mode(win)).toHaveAttribute('data-detail-mode', 'edit')
    await expect(mode(win)).toHaveAttribute('data-save-model', 'auto')
    await expect(win.getByRole('textbox', { name: 'Назва', exact: true })).toHaveValue(title)
    expect(
      (await rpc('checklists.list', { kind: 'template' })).some(
        (c: { title: string }) => c.title === 'Новий чек-лист'
      )
    ).toBe(false)

    // An empty template cannot be launched yet.
    await expect(win.getByRole('button', { name: 'Запустити' })).toBeDisabled()
    const add = win.getByRole('textbox', { name: 'Додати пункт', exact: true })
    await expect(add).toBeFocused()
    for (const s of steps) {
      await add.fill(s)
      await add.press('Enter')
      await expect(win.getByRole('listitem').filter({ hasText: s })).toBeVisible()
      await expect(add).toHaveValue('')
    }
    // No «Зберегти»: the items are stored as they are added.
    await expect(win.locator('[data-save]')).toHaveCount(0)
    await expect
      .poll(async () =>
        (await rpc('checklists.get', templateId)).items.map((i: { text: string }) => i.text)
      )
      .toEqual(steps)

    // Launch: the run gets a dated name, the template stays a template.
    await win.getByRole('button', { name: 'Запустити' }).click()
    const launch = win.getByRole('dialog', { name: 'Запустити' })
    await expect(launch.getByRole('textbox', { name: 'Назва запуску' })).toHaveValue(
      new RegExp(`^${title} — `)
    )
    await launch.getByRole('button', { name: 'Запустити', exact: true }).click()
    await expect(win.getByText('Запуск створено').first()).toBeVisible()
    await expect.poll(() => hashPath(win)).not.toBe(`/checklists/${templateId}`)
    const runId = (await hashPath(win)).split('/').pop()!
    await expect(win.getByText('Запуск', { exact: true }).first()).toBeVisible()
    await expect(win.getByText(/^Готово 0 з 3/)).toBeVisible()

    // A run is for ticking: the step's text toggles its tick, the pencil edits it.
    await win.getByText(steps[0], { exact: true }).click()
    await expect(win.getByText(/^Готово 1 з 3/)).toBeVisible()
    await expect(win.getByRole('checkbox', { name: steps[0] })).toBeChecked()
    // The template is untouched by the run's ticks.
    expect(
      (await rpc('checklists.get', templateId)).items.some((i: { done: boolean }) => i.done)
    ).toBe(false)

    await win.getByRole('checkbox', { name: steps[1] }).click()
    await win.getByRole('checkbox', { name: steps[2] }).click()
    await expect(win.getByText(/^Готово 3 з 3/)).toBeVisible()
    await expect
      .poll(async () =>
        (await rpc('checklists.get', runId)).items.every((i: { done: boolean }) => i.done)
      )
      .toBe(true)

    // The runs list shows it as finished.
    await win.getByRole('link', { name: 'Запуски' }).click()
    await expect.poll(() => hashPath(win)).toBe('/checklists')
    await win.locator('[data-page-search]').fill(token)
    const card = win
      .locator('[data-card="record"]')
      .filter({ hasText: title })
      .filter({ hasText: 'Готово 3 з 3' })
    await expect(card).toBeVisible()
    await expect(card.getByText('Готово', { exact: true })).toBeVisible()

    // «Скинути» asks, then clears every tick.
    await card.click()
    await expect.poll(() => hashPath(win)).toBe(`/checklists/${runId}`)
    await win.getByRole('button', { name: 'Скинути' }).click()
    const ask = win.getByRole('alertdialog', { name: 'Зняти всі позначки?' })
    await ask.getByRole('button', { name: 'Скинути' }).click()
    await expect(win.getByText(/^Готово 0 з 3/)).toBeVisible()
    await expect(win.getByRole('checkbox', { name: steps[0] })).not.toBeChecked()

    // «Змінити пункт» renames a step of the run; «Повернути як було» brings the name back and keeps the ticks.
    await win.getByRole('checkbox', { name: steps[0] }).click()
    await expect(win.getByText(/^Готово 1 з 3/)).toBeVisible()
    const row = win.getByRole('listitem').filter({ hasText: steps[2] })
    await row.hover()
    await row.getByRole('button', { name: 'Змінити пункт' }).click()
    // Editing, the row holds fields instead of its text: the only fields inside the list.
    const text = win.getByRole('listitem').getByRole('textbox').first()
    await expect(text).toBeFocused()
    await text.fill('Оновити гайд і FAQ')
    await text.press('Enter')
    await expect
      .poll(async () =>
        (await rpc('checklists.get', runId)).items.map((i: { text: string }) => i.text)
      )
      .toContain('Оновити гайд і FAQ')
    const status = win.locator('[data-save-status]')
    await status.click()
    await win.getByRole('button', { name: 'Повернути як було' }).click()
    await expect
      .poll(async () =>
        (await rpc('checklists.get', runId)).items.map((i: { text: string }) => i.text)
      )
      .toEqual(steps)
    await expect(win.getByText(/^Готово 1 з 3/)).toBeVisible()

    // From the run back to its template.
    await win.getByRole('link', { name: 'Відкрити вихідний шаблон' }).click()
    await expect.poll(() => hashPath(win)).toBe(`/checklists/${templateId}`)
    await expect(win.getByRole('textbox', { name: 'Назва', exact: true })).toHaveValue(title)
  })

  test('«Запустити» на картці шаблону відкриває той самий діалог', async ({ vault }) => {
    const { win, rpc, go } = vault
    const token = `cl${uid()}`
    const tpl = await rpc('checklists.create', { title: `SEO ${token}`, kind: 'template' })
    await rpc('checklists.addItem', { checklistId: tpl.id, text: 'Мета-теги', section: '' })
    await go('/checklists')
    await win.locator('[data-page-search]').fill(token)
    const card = win.locator('[data-card="record"]').filter({ hasText: `SEO ${token}` })
    await expect(card).toBeVisible()
    await card.getByRole('button', { name: 'Запустити' }).click()
    const launch = win.getByRole('dialog', { name: 'Запустити' })
    await expect(launch).toBeVisible()
    // Opening the dialog from the card must not also navigate into the template.
    expect(await hashPath(win)).toBe('/checklists')
    await launch.getByRole('button', { name: 'Скасувати' }).click()
    await expect(launch).toBeHidden()
    expect((await rpc('checklists.list', { kind: 'run', search: token })).length).toBe(0)
  })
})

test.describe('англійська: слово → тренування', () => {
  test('додати слово → «Тренуватися» → «Легко» → стадія «Вчу», повторення не сьогодні', async ({
    vault
  }) => {
    test.setTimeout(120_000)
    const { win, rpc, go } = vault
    const term = `rollout${uid()}`

    await go('/english')
    await win.getByRole('textbox', { name: 'Нове слово', exact: true }).fill(term)
    await openWordFields(win)
    await win.getByRole('textbox', { name: 'Переклад', exact: true }).fill('викатка')
    await win.getByRole('textbox', { name: 'Переклад', exact: true }).press('Enter')
    await expect(win.getByText('Слово додано').first()).toBeVisible()
    await expect(win.getByRole('textbox', { name: 'Нове слово', exact: true })).toHaveValue('')
    await expect(win.getByRole('textbox', { name: 'Нове слово', exact: true })).toBeFocused()

    const [created] = (await rpc('english.list', { search: term })) as {
      id: string
      stage: string
    }[]
    expect(created.stage).toBe('new')
    const row = win.getByRole('button').filter({ hasText: term }).first()
    await expect(row).toContainText('Нове')
    // The page clock follows the list's own refetch, so a word added a moment ago is already due.
    await expect(row).toContainText('повторити сьогодні')

    // Only this word is due today (the seeded ones are answered via RPC), so the session is just it.
    await answerDueExcept(rpc, [created.id])
    await go('/english')
    await expect(win.getByText('Ще 1 картка у тренуванні')).toBeVisible()
    await win.getByRole('button', { name: 'Тренуватися' }).click()
    await expect.poll(() => hashPath(win)).toBe('/english/review')
    // The dictionary stays on screen until the review chunk loads: wait for the card itself.
    await expect(win.getByRole('button', { name: 'Показати відповідь' })).toBeVisible()
    const card = win
      .locator('main [data-slot="card"]')
      .filter({ has: win.locator('.text-display') })
    await expect(card.locator('.text-display')).toHaveText(term)
    // The answer is hidden until Space.
    await expect(card.getByText('викатка', { exact: true })).toHaveCount(0)
    await win.keyboard.press(' ')
    await expect(card.getByText('викатка', { exact: true })).toBeVisible()
    await expect(win.getByText('Як ви згадали переклад?')).toBeVisible()
    await win.keyboard.press('4')
    await expect(win.getByText('Сесію завершено')).toBeVisible()

    await win.getByRole('button', { name: 'Повернутися до словника' }).click()
    await expect.poll(() => hashPath(win)).toBe('/english')
    const word = await rpc('english.get', created.id)
    expect(word.stage).toBe('learning')
    expect(word.dueAt).toBeGreaterThan(Date.now())

    await win.locator('[data-page-search]').fill(term)
    const after = win.getByRole('button').filter({ hasText: term }).first()
    await expect(after).toContainText('Вчу')
    await expect(after).toContainText('повторення ')
    await expect(after).not.toContainText('сьогодні')
  })

  // Regression: every answer is a write (english.review → data:changed → invalidateAll), so the `english.queue`
  // query refetches mid-session with only the words still due. Read live, the index counted over the shorter
  // list: «2/3» → «2/2», the second word was never shown, and the summary turned into «На сьогодні все».
  // The session now copies the queue once (use-review-session.ts).
  test('сесія показує кожне слово, що на сьогодні, рівно раз', async ({ vault }) => {
    test.setTimeout(90_000)
    const { win, rpc, go } = vault
    const token = uid()
    const words = await Promise.all(
      ['alpha', 'bravo', 'charlie'].map((t) =>
        rpc('english.create', { term: `${t}${token}`, translation: t })
      )
    )
    await answerDueExcept(
      rpc,
      words.map((w) => w.id)
    )
    await go('/english')
    await expect(win.getByText('Ще 3 картки у тренуванні')).toBeVisible()
    await win.getByRole('button', { name: 'Тренуватися' }).click()
    await expect.poll(() => hashPath(win)).toBe('/english/review')

    const shown: string[] = []
    for (let i = 0; i < 6; i++) {
      const reveal = win.getByRole('button', { name: 'Показати відповідь' })
      const done = win.getByText('Сесію завершено')
      await expect(reveal.or(done)).toBeVisible()
      if (await done.isVisible()) break
      shown.push(await win.locator('main .text-display').first().innerText())
      await win.keyboard.press(' ')
      await win.keyboard.press('3')
      await expect(win.getByText('Як ви згадали переклад?')).toBeHidden()
      await settle(win, rpc)
    }
    expect(shown.sort()).toEqual(words.map((w) => w.term).sort())
    await settle(win, rpc)
    // The summary stays: the refetched (now empty) queue used to swap it for «На сьогодні все».
    await expect(win.getByText('Сесію завершено')).toBeVisible()
    await expect(win.getByText('3 слова, відповідей: 3')).toBeVisible()
  })

  test('порожнє «Слово» не зберігається: помилка біля поля', async ({ vault }) => {
    const { win, rpc, go } = vault
    const before = (await rpc('english.stats')).total
    await go('/english')
    await openWordFields(win)
    const translation = win.getByRole('textbox', { name: 'Переклад', exact: true })
    await translation.fill('без слова')
    // «Слово» is required: no «Створити» while it is empty, and Enter adds nothing but says what is missing.
    await expect(win.getByRole('button', { name: 'Створити: нове слово' })).toHaveCount(0)
    await translation.press('Enter')
    await expect(win.getByText('Введіть слово або фразу')).toBeVisible()
    await expect(win.getByRole('textbox', { name: 'Нове слово', exact: true })).toBeFocused()
    await expect(win.getByRole('textbox', { name: 'Нове слово', exact: true })).toHaveAttribute(
      'aria-invalid',
      'true'
    )
    expect((await rpc('english.stats')).total).toBe(before)
  })

  test('імпорт CSV: колонки, дублікати, «Імпортувати N слів»', async ({ vault }) => {
    const { win, rpc, go } = vault
    const token = uid()
    await rpc('english.create', { term: `deploy${token}`, translation: 'розгорнути' })
    await go('/english')
    await win.getByRole('button', { name: 'Імпорт' }).click()
    await win.getByRole('menuitem', { name: 'З CSV або Anki…' }).click()
    const dialog = win.getByRole('dialog', { name: 'Імпорт слів з файлу' })
    await dialog.locator('input[type="file"]').setInputFiles({
      name: 'words.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(
        [
          'word;translation;example',
          `Deploy${token};розгорнути;`,
          `rollout${token};викатка;"We ship a staged rollout"`,
          `merge${token};злити;Merge it`
        ].join('\n')
      )
    })
    await expect(dialog.getByRole('combobox', { name: 'Слово' })).toContainText('word')
    await expect(dialog.getByRole('cell', { name: `rollout${token}` })).toBeVisible()
    await expect(dialog.getByText('Нових: 2 · дублікати: 1')).toBeVisible()
    await dialog.getByRole('button', { name: 'Імпортувати 2 слова' }).click()
    await expect(win.getByText('Імпортовано 2 слова').first()).toBeVisible()
    const added = (await rpc('english.list', { search: token })) as {
      term: string
      example: string
    }[]
    expect(added.map((w) => w.term).sort()).toEqual([
      `deploy${token}`,
      `merge${token}`,
      `rollout${token}`
    ])
    expect(added.find((w) => w.term === `rollout${token}`)?.example).toBe(
      'We ship a staged rollout'
    )
  })

  test('правило граматики → картка «заповни пропуск» → «Правильно» → оцінка', async ({ vault }) => {
    test.setTimeout(90_000)
    const { win, rpc, go } = vault
    const name = `Past Simple ${uid()}`
    await go('/english')
    await win.locator('[data-slot="page-header"]').getByRole('button', { name: 'Правило' }).click()
    const dialog = win.getByRole('dialog', { name: 'Нове правило' })
    await dialog.getByRole('textbox', { name: 'Назва' }).fill(name)
    await dialog.getByRole('textbox', { name: 'Правило' }).fill('Завершена дія в минулому')
    await dialog.getByRole('textbox', { name: 'Приклади' }).fill('Yesterday I [went|go] home.')
    await expect(dialog.getByText('1 картка «заповни пропуск» для тренування')).toBeVisible()
    await dialog.getByRole('button', { name: 'Створити правило' }).click()
    await expect(win.getByText('Правило створено').first()).toBeVisible()
    const [rule] = (await rpc('english.list', { kind: 'rule', search: name })) as { id: string }[]
    // The new rule opens beside the list. When the header leaves the list too little height the page scrolls as
    // one and the open record covers all of it, the filters too (by design) — close it before filtering.
    await expect(mode(win)).toBeVisible()
    // The record comes in while «Нове правило» still closes: an Esc then goes to the dialog, not to the record.
    await expect(dialog).toHaveCount(0)
    await win.keyboard.press('Escape')
    await expect(mode(win)).toHaveCount(0)

    // The «Граматика» filter shows rules only; the row reads the example as a sentence, without the brackets.
    await win.getByRole('combobox', { name: 'Тип' }).click()
    await win.getByRole('option', { name: 'Граматика' }).click()
    await win.locator('[data-page-search]').fill(name)
    await expect(win.getByRole('button').filter({ hasText: name }).first()).toContainText(
      '«Yesterday I went home.»'
    )
    expect(
      (await rpc('english.list', { kind: 'rule', search: 'Yesterday' })).length
    ).toBeGreaterThan(0)

    await answerDueExcept(rpc, [rule.id])
    await go('/english')
    await win.getByRole('button', { name: 'Тренуватися' }).click()
    await expect.poll(() => hashPath(win)).toBe('/english/review')
    await expect(win.getByText(`Граматика · ${name}`)).toBeVisible()
    await expect(win.getByText('(go)')).toBeVisible()
    const answer = win.getByRole('textbox', { name: 'Відповідь' })
    await expect(answer).toBeFocused()
    await answer.fill('Went')
    await answer.press('Enter')
    await expect(win.getByText('Правильно', { exact: true })).toBeVisible()
    await expect(win.getByText('Завершена дія в минулому')).toBeVisible()
    await expect(win.getByText('Як далося правило?')).toBeVisible()
    await win.keyboard.press('3')
    await expect(win.getByText('Сесію завершено')).toBeVisible()
    expect(((await rpc('english.get', rule.id)) as { stage: string }).stage).toBe('learning')
    const stats = await rpc('english.stats')
    expect(stats.today.newDone).toBeGreaterThanOrEqual(1)
  })
})
