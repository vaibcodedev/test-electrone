/** The phone app's record screens as Vault draws them: templates to fill, Markdown, plain notes; its storage. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createElement, type FunctionComponent } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { TooltipProvider } from '@/components/ui/tooltip'
import { SNAPSHOT_FORMAT, type PhoneSnapshot } from '@shared/domain/phone/snapshot'
import { sectionViews } from '../../src/mobile/model/sections'
import type { Block } from '../../src/mobile/model/types'
import { RecordBlock } from '../../src/mobile/components/record-block'
import { SafeMarkdown } from '../../src/mobile/components/safe-markdown'
import { highlight } from '../../src/mobile/lib/highlight'
import { IdbStorage } from '../../src/mobile/lib/storage'

const snap = (sections: PhoneSnapshot['sections']): PhoneSnapshot => ({
  format: SNAPSHOT_FORMAT,
  protocol: 1,
  createdAt: 1,
  appVersion: 't',
  sections
})

const blocksOf = (s: PhoneSnapshot, section: string): Block[] =>
  sectionViews(s).find((v) => v.id === section)!.groups[0].entries[0].blocks

const html = <P extends object>(node: FunctionComponent<P>, props: P): string =>
  renderToStaticMarkup(createElement(TooltipProvider, null, createElement(node, props)))

const template = {
  id: 't1',
  updatedAt: 1,
  tags: [],
  title: 'Відгук',
  situation: 'proposal',
  purpose: 'freelance',
  trigger: 'Коли є задача',
  note: 'Підставити **ім’я**',
  versions: [
    { name: '', body: '' },
    { name: 'English', body: 'Hi {client}, about {task}…' }
  ]
}

describe('phone app: templates', () => {
  it('fills a template like Vault does: versions, its variables, the finished text', () => {
    const blocks = blocksOf(snap({ templates: [template] }), 'templates')
    expect(blocks.map((b) => b.type)).toEqual(['text', 'template', 'text'])
    // Plain fields of Vault stay plain text: no Markdown, no copy button.
    expect(blocks[0]).toMatchObject({ label: 'Коли використовувати', copy: false })
    expect(blocks[2]).toMatchObject({ text: 'Підставити **ім’я**', copy: false })
    const out = html(RecordBlock, { block: blocks[1] })
    // Starts on the first version with text; both versions offered by name.
    expect(out).toContain('Основна')
    expect(out).toContain('English')
    expect(out).toContain('Клієнт')
    expect(out).toContain('{client}')
    expect(out).toContain('Завдання')
    expect(out).toContain('Готовий текст')
    expect(out).toContain('Hi {client}, about {task}…')
    expect(out).toContain('Скопіювати')
  })

  it('shows no fill block for a template without text', () => {
    const empty = { ...template, versions: [{ name: '', body: ' ' }] }
    expect(blocksOf(snap({ templates: [empty] }), 'templates').map((b) => b.type)).toEqual([
      'text',
      'text'
    ])
  })
})

describe('phone app: Markdown', () => {
  it('keeps a wide table in its own scrolling box', () => {
    const out = html(SafeMarkdown, { source: '| a | b |\n|---|---|\n| 1 | 2 |' })
    expect(out).toMatch(
      /<div role="region" aria-label="Таблиця" tabindex="0" class="[^"]*overflow-x-auto/
    )
    expect(out).toContain('<table>')
  })

  it('highlights code blocks, guesses an unlabelled one and offers to copy each', () => {
    const out = html(SafeMarkdown, {
      source: '```python\ndef add(a, b):\n    return a + b\n```\n\nInline `x`'
    })
    expect(out).toContain('hljs-keyword')
    expect(out).toContain('aria-label="Скопіювати"')
    expect(out).toContain('<code>x</code>')
    expect(
      highlight('SELECT id, name FROM users WHERE id = 1 ORDER BY name;', undefined)
    ).toContain('hljs-')
    expect(highlight('просто текст', undefined)).toBe('просто текст')
    expect(highlight('<b>', 'unknown-lang')).toBe('&lt;b&gt;')
  })

  it('draws the plain fields of Vault as plain text and the Markdown ones as Markdown', () => {
    const library = {
      id: 'l1',
      updatedAt: 1,
      tags: [],
      name: 'motion',
      purpose: 'Анімації **React**',
      notes: '## Нотатки',
      status: 'used',
      npmUrl: '',
      githubUrl: '',
      docsUrl: '',
      installCmd: ''
    }
    const blocks = blocksOf(snap({ libraries: [library] }), 'libraries')
    expect(blocks.find((b) => b.type === 'text')).toMatchObject({ label: 'Для чого', copy: false })
    expect(blocks.find((b) => b.type === 'markdown')).toMatchObject({ label: 'Нотатки' })
  })
})

describe('phone app: storage', () => {
  afterEach(() => vi.unstubAllGlobals())

  /** IndexedDB that fails the first opening, then opens a connection that answers every read with `value`. */
  function fakeIdb(value: unknown): { opens: () => number; close: () => void } {
    let opens = 0
    let db: { onclose: (() => void) | null; transaction: () => unknown } | null = null
    const request = <T>(result: T): Record<string, unknown> => {
      const r: Record<string, unknown> = { result }
      queueMicrotask(() => (r.onsuccess as () => void)())
      return r
    }
    vi.stubGlobal('indexedDB', {
      open: () => {
        opens++
        const r: Record<string, unknown> = { error: new Error('blocked') }
        queueMicrotask(() => {
          if (opens === 1) return (r.onerror as () => void)()
          db = {
            onclose: null,
            transaction: () => ({ objectStore: () => ({ get: () => request(value) }) })
          }
          r.result = db
          ;(r.onsuccess as () => void)()
        })
        return r
      }
    })
    return { opens: () => opens, close: () => db?.onclose?.() }
  }

  it('opens IndexedDB again after a failed opening and after the browser closed it', async () => {
    const idb = fakeIdb(['x'])
    const storage = new IdbStorage()
    await expect(storage.outbox()).rejects.toThrow('blocked')
    expect(await storage.outbox()).toEqual(['x'])
    expect(idb.opens()).toBe(2)
    await storage.outbox()
    expect(idb.opens()).toBe(2)
    idb.close()
    await storage.outbox()
    expect(idb.opens()).toBe(3)
  })
})
