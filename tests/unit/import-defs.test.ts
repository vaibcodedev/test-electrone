/** JSON import schemas: tags, all bookmark fields, several checklist templates, old files still read. */
import { describe, expect, it } from 'vitest'
import { IMPORT_DEFS, IMPORT_KINDS, importPrompt } from '@shared/domain/import'
import { describeZodError } from '@shared/zod-locale'

const parse = (kind: keyof typeof IMPORT_DEFS, payload: unknown): unknown =>
  IMPORT_DEFS[kind].schema.parse(payload)
const error = (kind: keyof typeof IMPORT_DEFS, payload: unknown): string => {
  const res = IMPORT_DEFS[kind].schema.safeParse(payload)
  if (res.success) throw new Error('parsed')
  return describeZodError(res.error)
}

describe('every kind', () => {
  it.each(IMPORT_KINDS)(
    '%s: the example parses, its output parses again to itself, tags kept',
    (kind) => {
      const once = parse(kind, IMPORT_DEFS[kind].example)
      // The dialog sends the parsed data, main parses it once more: it must come out the same.
      expect(parse(kind, once)).toEqual(once)
      expect(JSON.stringify(once)).toContain('"tags":[')
    }
  )

  it.each(IMPORT_KINDS)('%s: the prompt explains tags', (kind) => {
    expect(importPrompt(kind)).toMatch(/- tags — назви міток/)
    expect(importPrompt(kind)).toContain('"tags"')
  })
})

describe('tags', () => {
  it('names are trimmed; no tags is fine; unknown keys are still ignored', () => {
    expect(
      parse('idea', [
        { title: 'А', tags: ['  React '] },
        { title: 'Б', foo: 1 }
      ])
    ).toEqual([
      { title: 'А', body: '', status: 'inbox', impact: 0, tags: ['React'] },
      { title: 'Б', body: '', status: 'inbox', impact: 0 }
    ])
  })

  it('more than 50 tags or a too long / empty name: a clear error with the record', () => {
    const many = Array.from({ length: 51 }, (_, i) => `t${i}`)
    expect(error('snippet', [{ title: 'a' }, { title: 'b', tags: many }])).toMatch(
      /^Запис 2 → Мітки:/
    )
    expect(error('word', [{ term: 'x', tags: ['a'.repeat(61)] }])).toMatch(/^Запис 1 → Мітки:/)
    expect(error('library', [{ name: 'x', tags: ['  '] }])).toMatch(/^Запис 1 → Мітки:/)
    expect(error('question', [{ question: 'x', tags: 'React' }])).toMatch(/^Запис 1 → Мітки:/)
  })
})

describe('bookmarks', () => {
  it('take description, reading, status, progress and rating', () => {
    const item = {
      title: 'Doc',
      url: 'https://example.com',
      kind: 'docs',
      description: 'Опис',
      reading: true,
      status: 'in_progress',
      progress: 40,
      rating: 5,
      notes: 'n',
      tags: ['Electron']
    }
    expect(parse('bookmark', [item])).toEqual([item])
    // Defaults as the module's own create.
    expect(parse('bookmark', [{ title: 'Б' }])).toEqual([
      {
        title: 'Б',
        url: '',
        kind: 'article',
        description: '',
        reading: false,
        status: 'queue',
        progress: 0,
        rating: 0,
        notes: ''
      }
    ])
  })

  it('out of range: progress over 100, rating over 5, an unknown status', () => {
    expect(error('bookmark', [{ title: 'a', progress: 101 }])).toMatch(/^Запис 1 → Прогрес:/)
    expect(error('bookmark', [{ title: 'a', rating: 6 }])).toMatch(/^Запис 1 → Рейтинг:/)
    expect(() => parse('bookmark', [{ title: 'a', status: 'reading' }])).toThrow()
  })
})

describe('checklist templates', () => {
  const one = {
    title: 'Деплой',
    sections: [{ title: 'А', items: ['x', { text: 'y', hint: 'h' }] }]
  }
  const two = { title: 'Реліз', tags: ['реліз'], sections: [{ items: ['z'] }] }

  it('one object (old files, «Скопіювати як JSON»), an array or { items } — always a list', () => {
    const single = parse('checklist', one) as unknown[]
    expect(single).toHaveLength(1)
    expect(single[0]).toMatchObject({ title: 'Деплой', description: '' })
    expect(parse('checklist', [one, two])).toHaveLength(2)
    expect(parse('checklist', { items: [one, two] })).toEqual(parse('checklist', [one, two]))
    expect((parse('checklist', [two]) as { tags?: string[] }[])[0].tags).toEqual(['реліз'])
  })

  it('preview: the sections of one template, a line per template for several', () => {
    const def = IMPORT_DEFS.checklist
    expect(def.preview(parse('checklist', one))).toEqual(['А · 2'])
    expect(def.preview(parse('checklist', [one, two]))).toEqual(['Деплой · 2', 'Реліз · 1'])
  })

  it('a broken template in the array is named by its number', () => {
    expect(error('checklist', [one, { title: 'Без розділів', sections: [] }])).toMatch(
      /^Запис 2 → Розділи:/
    )
    expect(() => parse('checklist', [])).toThrow()
  })
})
