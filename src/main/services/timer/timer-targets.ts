import { ENTITY_META } from '@shared/entity-types'
import type { TimerTarget, TimerType } from '@shared/domain/time'
import type { EntityRegistry } from '../../core/registry'

/**
 * What a module tells the timer about its own records where the registry can't: a local project is no registry
 * entity (liveness and title), a checklist template takes no timer (`refuse`). Unset — the registry answers.
 */
export interface TimerOwner {
  /** Which of the ids exist (and are not in the trash). */
  liveIds?(ids: string[]): Set<string>
  /** Titles of the ids (records in the trash too): pill, tray, «Підсумки тижня». */
  titles?(ids: string[]): Map<string, string>
  /** Why the timer can't start on this record (a checklist template), or null. */
  refuse?(id: string): string | null
}

/** Owners by type; a getter, so a module built after the timer (local projects) can still be one. */
export type TimerOwners = Partial<Record<TimerType, () => TimerOwner>>

/** The owners of time records: registry entities by default, a module's own answers where it gives them. */
export class TimerTargets {
  constructor(
    private readonly registry: EntityRegistry,
    private readonly owners: TimerOwners = {}
  ) {}

  private owner(type: TimerType): TimerOwner {
    return this.owners[type]?.() ?? {}
  }

  liveIds(type: TimerType, ids: string[]): Set<string> {
    const own = this.owner(type)
    if (own.liveIds) return own.liveIds(ids)
    return type === 'devProject' ? new Set() : this.registry.liveIds(type, ids)
  }

  isLive(t: TimerTarget): boolean {
    return this.liveIds(t.type, [t.id]).has(t.id)
  }

  refusal(t: TimerTarget): string | null {
    return this.owner(t.type).refuse?.(t.id) ?? null
  }

  /** `type:id` → title, every ref (a missing record gets its type's name). */
  titles(refs: TimerTarget[]): Map<string, string> {
    const out = new Map<string, string>()
    const byType = new Map<TimerType, string[]>()
    for (const r of refs) byType.set(r.type, [...(byType.get(r.type) ?? []), r.id])
    for (const [type, ids] of byType) {
      const own = this.owner(type)
      const found = own.titles
        ? own.titles(ids)
        : type === 'devProject'
          ? new Map<string, string>()
          : new Map(
              this.registry
                .summarize(
                  ids.map((id) => ({ type, id })),
                  { withDeleted: true }
                )
                .map((s) => [s.id, s.title])
            )
      for (const id of ids) out.set(`${type}:${id}`, found.get(id) || typeLabel(type))
    }
    return out
  }

  title(t: TimerTarget): string {
    return this.titles([t]).get(`${t.type}:${t.id}`) ?? typeLabel(t.type)
  }

  /** When the owner went to the trash (its running timer ends there), or null. */
  deletedAt(t: TimerTarget): number | null {
    if (t.type === 'devProject') return null
    return (
      this.registry.findRow({ type: t.type, id: t.id }, { withDeleted: true })?.deletedAt ?? null
    )
  }
}

const typeLabel = (type: TimerType): string =>
  type === 'devProject' ? 'Локальний проєкт' : ENTITY_META[type].label
