/**
 * The filter row of every section that has one, on Vault's own snapshot (records in every section, three of each):
 * a chip or a list item with a count shows exactly that many records; nothing chosen shows the whole section; a
 * search that matches nothing shows nothing, one record's own title finds it; a reset brings everything back.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { PHONE_SECTIONS, type PhoneSnapshot } from '@shared/domain/phone/snapshot'
import {
  filterSection,
  NO_FILTERS,
  resetFilters,
  setFilter,
  type Choice,
  type FilterState
} from '../../src/mobile/model/filters'
import { sectionView } from '../../src/mobile/model/sections'
import type { SectionView } from '../../src/mobile/model/types'
import { inboxSetup, type InboxSetup } from './support/phone-inbox'
import { fullSnapshot } from './support/phone-full-snapshot'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

let s: InboxSetup
let snap: PhoneSnapshot
beforeAll(async () => {
  s = await inboxSetup()
  snap = await fullSnapshot(s, 3)
})
afterAll(() => s.close())

type Section = (typeof PHONE_SECTIONS)[number]

const full = (id: Section): SectionView => sectionView(id, snap.sections)!
const filtered = (id: Section, state: FilterState): ReturnType<typeof filterSection> =>
  filterSection(id, full(id), snap.sections, state)
const titles = (v: SectionView): string[] => v.groups.flatMap((g) => g.entries.map((e) => e.title))

/** Sections with a filter row on the phone (as on their pages in Vault); the others have none. */
const FILTERED = PHONE_SECTIONS
/** Counted choices checked, by section: the walk is not empty. */
const checked = new Map<Section, number>()

describe('every section’s filter row', () => {
  it.each(FILTERED)('%s: what a counted choice says is what it shows', (id) => {
    const at = filtered(id, NO_FILTERS)
    if (!at) return
    expect(at.filtered).toBe(false)
    for (const c of at.controls) {
      const options: Choice[] =
        c.kind === 'chips' || c.kind === 'segment'
          ? c.options
          : c.kind === 'pick'
            ? c.groups.flatMap((g) => g.options)
            : []
      for (const o of options) {
        if (o.count === undefined) continue
        const state = setFilter(id, snap.sections, NO_FILTERS, c.id, o.value)
        const shown = filtered(id, state)!
        expect(shown.view.count, `${c.id}=${o.value}`).toBe(o.count)
        checked.set(id, (checked.get(id) ?? 0) + 1)
        expect(shown.view.count).toBeLessThanOrEqual(full(id).count)
        // «Скинути фільтри» drops a narrowing choice (a tab, a month and an order stay).
        if (!['tab', 'month', 'sort'].includes(c.id))
          expect(filtered(id, resetFilters(state))!.view.count).toBe(at.view.count)
      }
    }
  })

  it.each(FILTERED)(
    '%s: a search finds one record by its title, and nothing for nonsense',
    (id) => {
      const at = filtered(id, NO_FILTERS)
      if (!at?.search) return
      expect(filtered(id, { search: 'жодного-такого-слова', values: {} })!.view.count).toBe(0)
      const [first] = titles(at.view)
      if (!first) return
      const found = filtered(id, { search: first, values: {} })!
      expect(titles(found.view)).toContain(first)
      expect(found.view.count).toBeLessThanOrEqual(at.view.count)
    }
  )

  it('the walk checked counted choices in most sections', () => {
    expect(checked.size).toBeGreaterThanOrEqual(8)
  })
})
