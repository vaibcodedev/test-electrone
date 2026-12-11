/**
 * The phone's own timer: one at a time, on a CRM project or a checklist run (what the computer's timer runs on that
 * the phone shows). It is only a start moment kept on the phone — the counter is now minus that moment, so closing
 * the app or losing the network changes nothing. «Стоп» turns it into a `project.time` / `checklist.time` entry.
 */
import {
  PHONE_TIME_MAX_MS,
  PHONE_TIME_MIN_MS,
  type ComputerTimer,
  type PhoneOp,
  type PhoneSection,
  type PhoneSnapshot,
  type PhoneTimeOpType
} from '@shared/domain/phone'

export interface PhoneTimer {
  op: PhoneTimeOpType
  /** The project's or the run's id. */
  id: string
  /** Where the record opens on the phone. */
  section: PhoneSection
  key: string
  title: string
  startedAt: number
}

export type TimerTarget = Omit<PhoneTimer, 'startedAt'>

/** A timer running this long is most likely forgotten (the computer's tray says so at the same mark). */
export const FORGOTTEN_MS = 12 * 3600_000

/** What the timer can run on: a CRM project (`p-<id>` on the phone) or a checklist run that Vault already has. */
export function timerTarget(
  section: PhoneSection,
  key: string,
  snapshot: PhoneSnapshot
): TimerTarget | null {
  if (section === 'clients' && key.startsWith('p-')) {
    const p = snapshot.sections.clients?.projects.find((x) => `p-${x.id}` === key)
    return p ? { op: 'project.time', id: p.id, section, key, title: p.title } : null
  }
  if (section === 'checklists') {
    const c = snapshot.sections.checklists?.find((x) => x.id === key)
    return c?.kind === 'run'
      ? { op: 'checklist.time', id: c.id, section, key, title: c.title }
      : null
  }
  return null
}

/** The computer's running timer as the phone addresses it: its record's section and key. */
export function computerTimerKey(t: ComputerTimer): { section: PhoneSection; key: string } | null {
  if (t.type === 'project') return { section: 'clients', key: `p-${t.id}` }
  if (t.type === 'checklist') return { section: 'checklists', key: t.id }
  return null
}

/**
 * The entry «Стоп» sends: from the start to now (a day at most — a longer one was forgotten, and the computer can
 * correct it); null — under a minute, kept nowhere, as on the computer.
 */
export function timerOp(
  t: PhoneTimer,
  now: number
): Extract<PhoneOp, { type: PhoneTimeOpType }> | null {
  const endedAt = Math.min(now, t.startedAt + PHONE_TIME_MAX_MS)
  if (endedAt - t.startedAt < PHONE_TIME_MIN_MS) return null
  return { type: t.op, id: t.id, startedAt: t.startedAt, endedAt }
}

const two = (n: number): string => String(n).padStart(2, '0')

/** «0:04:09», «12:30:00»: the running counter. */
export function elapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`
}
