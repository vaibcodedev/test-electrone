/** JSON import of notes, problems, the AI base, companies and cases: fields, defaults, limits, prompts; reading text. */
import { describe, expect, it } from 'vitest'
import { IMPORT_DEFS, importPrompt } from '@shared/domain/import'
import { describeZodError } from '@shared/zod-locale'
import { parseImport } from '@/components/common/data/import-dialog/import-dialog-model'

type Kind = keyof typeof IMPORT_DEFS
const parse = (kind: Kind, payload: unknown): unknown => IMPORT_DEFS[kind].schema.parse(payload)
const error = (kind: Kind, payload: unknown): string => {
  const res = IMPORT_DEFS[kind].schema.safeParse(payload)
  if (res.success) throw new Error('parsed')
  return describeZodError(res.error)
}

describe('defaults as the module’s own create; links by id stay out', () => {
  it('note', () => {
    expect(parse('note', [{ title: 'Н', projectId: 'x' }])).toEqual([
      { title: 'Н', body: '', folder: '' }
    ])
  })

  it('problem: resolved by default, the project is not taken', () => {
    expect(parse('problem', [{ title: 'Ф', projectId: 'abc' }])).toEqual([
      { title: 'Ф', errorText: '', cause: '', solution: '', context: '', resolved: true }
    ])
  })

  it('AI base: kind is required and one of the six; the copy counter is not taken', () => {
    expect(parse('claude', [{ kind: 'skill', title: 'С', copyCount: 9 }])).toEqual([
      { kind: 'skill', title: 'С', summary: '', content: '', url: '', works: false }
    ])
    expect(error('claude', [{ title: 'Без типу' }])).toMatch(/^Запис 1 → Тип:/)
    expect(error('claude', [{ kind: 'agent', title: 'x' }])).toMatch(/^Запис 1 → Тип:/)
  })

  it('company: a size typed with a hyphen or «людей» becomes the bucket; another one is kept as text', () => {
    const [c] = parse('company', [{ name: 'A', size: '51-200 людей' }]) as { size: string }[]
    expect(c.size).toBe('51–200')
    expect((parse('company', [{ name: 'B', size: ' ' }]) as { size: string }[])[0].size).toBe('')
    expect((parse('company', [{ name: 'C' }]) as { size: string }[])[0].size).toBe('')
    expect(
      (parse('company', [{ name: 'D', size: ' 201–800 ' }]) as { size: string }[])[0].size
    ).toBe('201–800')
    expect(error('company', [{ name: 'D', size: 'x'.repeat(101) }])).toMatch(/^Запис 1 → Розмір:/)
    expect(error('company', [{ name: 'E', rating: 6 }])).toMatch(/^Запис 1 → Рейтинг:/)
  })

  it('case: no cover, no project; textEn up to 5000', () => {
    const [c] = parse('case', [{ title: 'К', coverPath: 'a.png', projectId: 'p' }]) as object[]
    expect(c).not.toHaveProperty('coverPath')
    expect(c).not.toHaveProperty('projectId')
    expect(error('case', [{ title: 'К', textEn: 'a'.repeat(5001) }])).toMatch(
      /^Запис 1 → Текст англійською:/
    )
  })

  it('UI component: created without a file, the screenshot is not taken', () => {
    expect(parse('component', [{ title: 'К', coverPath: 'a.png' }])).toEqual([
      { title: 'К', description: '', code: '', language: 'tsx', sourceUrl: '', previewBg: 'light' }
    ])
    expect(error('component', [{ title: 'К', language: 'vue' }])).toMatch(/^Запис 1 → /)
  })

  it('limits come from the schemas, with the field named', () => {
    expect(error('note', [{ title: 'Н', folder: 'т'.repeat(101) }])).toMatch(/^Запис 1 → Тека:/)
    expect(error('problem', [{ title: 'Ф', context: 'x'.repeat(301) }])).toMatch(
      /^Запис 1 → Контекст:/
    )
    expect(error('claude', [{ kind: 'note', title: 'x', summary: 'x'.repeat(1001) }])).toMatch(
      /^Запис 1 → Підсумок:/
    )
  })
})

describe('prompts', () => {
  it('name the enums and ranges', () => {
    expect(importPrompt('claude')).toContain(
      'kind: note | branch | skill | plugin | guide | prompt'
    )
    expect(importPrompt('company')).toContain('1–10 | 11–50')
    expect(importPrompt('company')).toContain('rating — ваше враження 0–5')
    expect(importPrompt('problem')).toContain('resolved: true')
    expect(importPrompt('component')).toContain('language: tsx | jsx | html')
    expect(importPrompt('component')).toContain('previewBg — тло прев’ю: light | dark | grid')
    expect(importPrompt('case')).toMatch(/обкладинку додають у кейсі після імпорту/)
  })

  it('preview: a note shows its folder', () => {
    const def = IMPORT_DEFS.note
    expect(def.preview(parse('note', [{ title: 'А', folder: 'Т' }, { title: 'Б' }]))).toEqual([
      'Т · А',
      'Б'
    ])
  })
})

describe('reading the pasted text', () => {
  const notes = [{ title: 'Код', body: 'Приклад:\n```ts\nconst a = 1\n```\nкінець' }]

  it('JSON whose Markdown holds a ``` code block is read as it is', () => {
    const res = parseImport('note', JSON.stringify(notes, null, 2))
    expect(res).toMatchObject({ ok: true, count: 1 })
    expect(res?.ok && res.data).toEqual([{ ...notes[0], folder: '' }])
  })

  it('an AI answer: text and ```json fences around it, code blocks inside', () => {
    const answer = `Ось:\n\`\`\`json\n${JSON.stringify(notes)}\n\`\`\`\nГотово.`
    expect(parseImport('note', answer)).toMatchObject({ ok: true, count: 1 })
  })

  it('not JSON at all: the plain hint', () => {
    expect(parseImport('note', 'просто текст')).toMatchObject({ ok: false })
  })
})
