import type { TimeByEntry, TimerTarget } from '@shared/domain/time'

/** An owner's minutes in the week (TimeReads.minutesByOwner). */
export interface OwnerTime extends TimerTarget {
  minutes: number
}

/** Names the groups are built from: the board of each card, titles of projects and local projects (`type:id`). */
export interface TimeNames {
  boardOf: Map<string, { id: string; title: string }>
  titles: Map<string, string>
}

const CHECKLISTS = { key: 'checklists', label: 'Чек-листи' }
const OTHER = { key: 'other', label: 'Інше' }

/**
 * «Час за дошками й проєктами»: a card counts for its board, a CRM project and a local project for themselves,
 * every run of a checklist goes to «Чек-листи», anything else (or a card whose board is unknown) — to «Інше».
 * Most minutes first; groups with nothing are left out.
 */
export function groupTimeBy(owners: OwnerTime[], names: TimeNames): TimeByEntry[] {
  const groups = new Map<string, TimeByEntry>()
  for (const o of owners) {
    const g = groupOf(o, names)
    const cur = groups.get(g.key) ?? { ...g, minutes: 0 }
    cur.minutes += o.minutes
    groups.set(g.key, cur)
  }
  return [...groups.values()]
    .filter((g) => g.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes || a.label.localeCompare(b.label, 'uk'))
}

function groupOf(o: OwnerTime, names: TimeNames): { key: string; label: string } {
  switch (o.type) {
    case 'card': {
      const board = names.boardOf.get(o.id)
      return board ? { key: `board:${board.id}`, label: board.title } : OTHER
    }
    case 'project':
    case 'devProject': {
      const title = names.titles.get(`${o.type}:${o.id}`)
      return title ? { key: `${o.type}:${o.id}`, label: title } : OTHER
    }
    case 'checklist':
      return CHECKLISTS
    default:
      return OTHER
  }
}
