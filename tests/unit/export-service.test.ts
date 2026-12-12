/** Markdown export on a real database. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { join } from 'path'
import type { AppPaths } from '@main/core/paths'
import { ExportService } from '@main/services/export-service'
import { unzipAsync } from '@main/core/zip'
import { wikiLink } from '@shared/wikilinks'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

let v: Vault
beforeEach(() => {
  v = openVault()
})
afterEach(() => v.close())

describe('Markdown export', () => {
  it('lists a board with its live cards; a trashed card is not exported', async () => {
    const board = await v.api.boards.create({ title: 'Реліз' })
    const col = v.boards.columns(board.id)[0]
    await v.api.cards.create({ boardId: board.id, columnId: col.id, title: 'Жива' })
    const gone = await v.api.cards.create({
      boardId: board.id,
      columnId: col.id,
      title: 'Видалена'
    })
    await v.api.cards.remove(gone.id)
    const exporter = new ExportService(
      v.db,
      { filesDir: join(v.dir, 'files') } as AppPaths,
      v.registry,
      v.tags,
      v.links
    )
    const files = await unzipAsync(await exporter.markdownZip())
    const text = Object.entries(files)
      .filter(([name]) => name.endsWith('.md'))
      .map(([, bytes]) => new TextDecoder().decode(bytes))
      .join('\n')
    expect(text).toContain('- [ ] Жива')
    expect(text).not.toContain('Видалена')
  })

  it('exports checklist items by section, card subtasks and the designs of a collection', async () => {
    await v.api.checklists.importTemplate({
      title: 'Реліз-чек',
      sections: [
        { title: 'Збірка', items: ['Тести', { text: 'Версія', hint: 'npm version' }] },
        { title: 'Публікація', items: ['Тег'] }
      ]
    })
    const board = await v.api.boards.create({ title: 'Дошка' })
    const col = v.boards.columns(board.id)[0]
    const card = await v.api.cards.create({ boardId: board.id, columnId: col.id, title: 'Задача' })
    const check = await v.api.cards.addCheck({ cardId: card.id, text: 'Підзадача А' })
    await v.api.cards.updateCheck({ id: check.id, done: true })
    await v.api.cards.addCheck({ cardId: card.id, text: 'Підзадача Б' })
    const designs = v.media.designsApi()
    const d1 = await designs.create({ title: 'Лендинг кави', sourceUrl: 'https://coffee.example' })
    const d2 = await designs.create({ title: 'Магазин' })
    const gone = await designs.create({ title: 'Видалений дизайн' })
    const mb = await v.api.moodboards.create({ title: 'Натхнення' })
    await v.api.moodboards.addDesigns({ moodboardId: mb.id, designIds: [d2.id, d1.id, gone.id] })
    await designs.remove(gone.id)

    const exporter = new ExportService(
      v.db,
      { filesDir: join(v.dir, 'files') } as AppPaths,
      v.registry,
      v.tags,
      v.links
    )
    const files = await unzipAsync(await exporter.markdownZip())
    const md = (title: string): string => {
      const hit = Object.entries(files).find(([name]) => name.endsWith(`/${title}.md`))
      expect(hit, title).toBeDefined()
      return new TextDecoder().decode(hit![1])
    }
    expect(md('реліз-чек')).toContain(
      '## Пункти\n\n### Збірка\n\n- [ ] Тести\n- [ ] Версія\n  npm version\n\n### Публікація\n\n- [ ] Тег'
    )
    expect(md('задача')).toContain('## Підзадачі\n\n- [x] Підзадача А\n- [ ] Підзадача Б')
    const collection = md('натхнення')
    expect(collection).toContain('## Дизайни\n\n- Магазин\n- Лендинг кави — https://coffee.example')
    expect(collection).not.toContain('Видалений дизайн')
  })

  it('a link to an exported record points at its file; a trashed one leaves the label', async () => {
    const target = await v.api.boards.create({ title: 'Ціль експорту' })
    const gone = await v.api.boards.create({ title: 'Видалена' })
    await v.api.boards.remove(gone.id)
    const text = `Див. ${wikiLink({ type: 'board', id: target.id }, 'стара')} і ${wikiLink({ type: 'board', id: gone.id }, 'Видалена')}\n`
    await v.api.boards.create({ title: 'Джерело', description: text.repeat(3) })

    const exporter = new ExportService(
      v.db,
      { filesDir: join(v.dir, 'files') } as AppPaths,
      v.registry,
      v.tags,
      v.links
    )
    const files = await unzipAsync(await exporter.markdownZip())
    const source = Object.entries(files).find(([name]) => name.endsWith('/джерело.md'))
    expect(source).toBeDefined()
    const md = new TextDecoder().decode(source![1])
    expect(Object.keys(files)).toContain('дошки/ціль-експорту.md')
    expect(md).toContain('Див. [Ціль експорту](../дошки/ціль-експорту.md) і Видалена')
    expect(md).not.toContain('vault:')
  })
})
