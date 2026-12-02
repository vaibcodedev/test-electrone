// move.mjs: keep-paths (the 'src/…' strings below are folders to scan, not references)
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { resolveSpecifier } from '../../eslint/plugin.mjs'
import { hubTabs, hubTabsLabel } from '@/components/layouts/hub-tabs/model'

const FINANCE = 'src/renderer/src/domains/finance'
const DEBTS = `${FINANCE}/debts`
const PLANS = `${FINANCE}/plans`

const under = (p: string, root: string): boolean => p === root || p.startsWith(root + '/')

function filesOf(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = `${dir}/${name}`
    if (statSync(p).isDirectory()) return filesOf(p)
    return /\.(ts|tsx)$/.test(name) && !/\.stories\.tsx$/.test(name) ? [p] : []
  })
}

/** Every `from '…'`, `import('…')` and bare `import '…'` of a file, resolved to a repo path. */
function importsOf(file: string): string[] {
  const src = readFileSync(path.resolve(file), 'utf8')
  const specs = [...src.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)'([^']+)'/g)].map((m) => m[1])
  return specs.map((s) => resolveSpecifier(s, file)).filter((t): t is string => t !== null)
}

/** Imports of `dir` that land in `forbidden` (repo paths) and outside every `allowed` subtree. */
function violations(dir: string, forbidden: string, allowed: string[]): string[] {
  return filesOf(dir).flatMap((f) =>
    importsOf(f)
      .filter((t) => under(t, forbidden) && !allowed.some((a) => under(t, a)))
      .map((t) => `${f} -> ${t}`)
  )
}

describe('finance layers: root -> plans -> debts, never back', () => {
  it('scans real files', () => {
    expect(filesOf(DEBTS).length).toBeGreaterThan(5)
    expect(filesOf(PLANS).length).toBeGreaterThan(5)
  })

  it('debts import nothing from the finance root or plans', () => {
    expect(violations(DEBTS, FINANCE, [DEBTS])).toEqual([])
  })

  it('plans import nothing from the finance root (debts one way is fine)', () => {
    expect(violations(PLANS, FINANCE, [PLANS, DEBTS])).toEqual([])
  })

  it('catches a forbidden import', () => {
    const from = `${PLANS}/components/x.tsx`
    expect(resolveSpecifier('../../model/constants', from)).toBe(`${FINANCE}/model/constants`)
  })
})

describe('finance tabs', () => {
  it('come from the menu: overview first, then the items in order', () => {
    expect(hubTabs('finance')).toEqual([
      { to: '/finance', label: 'Огляд' },
      { to: '/finance/income', label: 'Доходи' },
      { to: '/finance/expenses', label: 'Витрати' },
      { to: '/finance/withdrawals', label: 'Виплати з платформ' },
      { to: '/finance/debts', label: 'Борги' },
      { to: '/finance/plans', label: 'Фінплани' }
    ])
    expect(hubTabsLabel('finance')).toBe('Розділи фінансів')
  })
})
