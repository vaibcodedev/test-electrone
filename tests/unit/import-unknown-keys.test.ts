/** JSON import: keys the kind doesn't take are named (a typo lost data silently), the import itself still works. */
import { describe, expect, it } from 'vitest'
import { IMPORT_DEFS, IMPORT_KINDS, unknownImportKeys } from '@shared/domain/import'
import {
  parseImport,
  unknownKeyLines,
  unknownKeyNames
} from '@/components/common/data/import-dialog/import-dialog-model'

type Kind = keyof typeof IMPORT_DEFS
const unknown = (kind: Kind, json: unknown): ReturnType<typeof unknownImportKeys> =>
  unknownImportKeys(IMPORT_DEFS[kind].schema, json)

describe('unknown keys', () => {
  it('a typo at the top level, with the likely field', () => {
    expect(
      unknown('note', [
        { title: 'А', tag: ['x'] },
        { title: 'Б', Body: 'т' }
      ])
    ).toEqual([
      { path: 'tag', records: [1], suggestion: 'tags' },
      { path: 'Body', records: [2], suggestion: 'body' }
    ])
    expect(unknown('problem', [{ title: 'Ф', error_text: 'e' }])).toEqual([
      { path: 'error_text', records: [1], suggestion: 'errorText' }
    ])
  })

  it('one entry per field, every record that has it; nothing alike — no suggestion', () => {
    const items = [1, 2, 3, 4, 5].map((i) => ({ title: `Т${i}`, priority: i }))
    expect(unknown('snippet', items)).toEqual([{ path: 'priority', records: [1, 2, 3, 4, 5] }])
  })

  it('inside the { "items": […] } wrapper', () => {
    expect(unknown('idea', { items: [{ title: 'І', statuss: 'inbox' }] })).toEqual([
      { path: 'statuss', records: [1], suggestion: 'status' }
    ])
  })

  it('nested: checklist sections and their items, one template object or an array', () => {
    const template = {
      title: 'Ч',
      sections: [
        {
          titel: 'Розділ',
          items: ['Пункт', { text: 'Пункт 2', hnit: 'підказка' }]
        }
      ]
    }
    const expected = [
      { path: 'sections.titel', records: [1], suggestion: 'title' },
      { path: 'sections.items.hnit', records: [1], suggestion: 'hint' }
    ]
    expect(unknown('checklist', template)).toEqual(expected)
    expect(unknown('checklist', [{ title: 'Ч0', sections: [{ items: ['x'] }] }, template])).toEqual(
      expected.map((e) => ({ ...e, records: [2] }))
    )
  })

  it('fields a kind maps itself (question group, idea description) and Vault service fields are known', () => {
    expect(unknown('question', [{ question: 'П', group: 'nontechnical', id: 'x' }])).toEqual([])
    expect(unknown('idea', [{ title: 'І', description: 'о', createdAt: 1, updatedAt: 2 }])).toEqual(
      []
    )
  })

  it('the example of every kind is clean', () => {
    for (const kind of IMPORT_KINDS) expect(unknown(kind, IMPORT_DEFS[kind].example)).toEqual([])
  })
})

describe('the warning in the dialog', () => {
  it('the preview carries them; the import still goes ahead without them', () => {
    const res = parseImport('note', JSON.stringify([{ title: 'А', tag: ['x'] }]))
    expect(res).toMatchObject({ ok: true, count: 1 })
    expect(res?.ok && res.data).toEqual([{ title: 'А', body: '', folder: '' }])
    expect(res?.ok && unknownKeyLines(res.unknown)).toEqual(['«tag» (запис 1) — можливо, «tags»?'])
  })

  it('a few fields and record numbers, then «і ще»', () => {
    const keys = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((path) => ({
      path,
      records: [1, 2, 3, 4, 5]
    }))
    const lines = unknownKeyLines(keys)
    expect(lines).toHaveLength(6)
    expect(lines[0]).toBe('«a» (записи 1, 2, 3 і ще 2)')
    expect(lines[5]).toBe('і ще 2 поля')
    expect(unknownKeyNames(keys)).toBe('a, b, c, d, e і ще 2')
  })
})
