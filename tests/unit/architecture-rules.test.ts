// move.mjs: keep-paths (the 'src/…' strings below are fixtures, not references)
import { describe, expect, it } from 'vitest'
import { classify, extraComponents, familyOf, resolveSpecifier } from '../../eslint/plugin.mjs'

describe('architecture rules: layers', () => {
  it('resolves relative and alias specifiers to repo paths', () => {
    const from = 'src/renderer/src/domains/crm/views/clients-page.tsx'
    expect(resolveSpecifier('../../claude/chips', from)).toBe(
      'src/renderer/src/domains/claude/chips'
    )
    expect(resolveSpecifier('@/domains/finance', from)).toBe('src/renderer/src/domains/finance')
    expect(resolveSpecifier('./options.worker?worker', from)).toBe(
      'src/renderer/src/domains/crm/views/options.worker'
    )
    expect(resolveSpecifier('react', from)).toBeNull()
  })

  it('tells domains, their entry, core and shared apart', () => {
    expect(classify('src/renderer/src/domains/crm/views/clients-page.tsx')).toMatchObject({
      kind: 'domain',
      domain: 'crm',
      entry: false
    })
    expect(classify('src/renderer/src/domains/finance')).toMatchObject({
      kind: 'domain',
      domain: 'finance',
      entry: true
    })
    expect(classify('src/renderer/src/domains/finance/index')).toMatchObject({ entry: true })
    expect(classify('src/renderer/src/domains/finance/views/index')).toMatchObject({
      domain: 'finance',
      entry: false
    })
    expect(classify('src/renderer/src/domains/quick-add/views/quick-add-window.tsx')).toMatchObject(
      {
        domain: 'quick-add',
        entry: false
      }
    )
    expect(classify('src/renderer/src/domains/settings/views/settings-page.tsx')).toMatchObject({
      domain: 'settings',
      entry: false
    })
    expect(classify('src/renderer/src/registry/index.ts')).toMatchObject({ kind: 'core' })
    expect(classify('src/renderer/src/features/quick-add.tsx')).toMatchObject({ kind: 'other' })
    expect(classify('src/renderer/src/components/common/record-menu/model.ts')).toMatchObject({
      kind: 'core'
    })
    expect(classify('src/renderer/src/components/layouts/page.tsx')).toMatchObject({ kind: 'core' })
    expect(classify('src/renderer/src/app/router.tsx')).toMatchObject({ kind: 'other' })
    expect(classify('src/main/domains/card-repeat.ts')).toMatchObject({
      side: 'main',
      domain: 'boards'
    })
    expect(classify('src/main/domains/context.ts')).toMatchObject({ side: 'main', kind: 'core' })
    expect(classify('src/shared/domain/finance.ts')).toEqual({ kind: 'shared' })
  })
})

describe('architecture rules: one component per file', () => {
  type Exported = { name: string; node: object; isDefault: boolean }
  const c = (name: string, isDefault = false): Exported => ({ name, node: {}, isDefault })

  it('groups compound families by the first word', () => {
    expect(familyOf('DialogContent')).toBe('Dialog')
    expect(familyOf('AlertDialogTitle')).toBe('Alert')
    expect(familyOf('AIChatPanel')).toBe('AI')
    expect(extraComponents([c('Card'), c('CardHeader'), c('CardTitle')])).toEqual([])
  })

  it('reports components outside the main family', () => {
    const extra = extraComponents([c('PageHeader'), c('EmptyState'), c('PageBody')])
    expect(extra.map((x) => x.name)).toEqual(['EmptyState'])
    const withDefault = extraComponents([c('Helper'), c('Screen', true)])
    expect(withDefault.map((x) => x.name)).toEqual(['Helper'])
  })
})
