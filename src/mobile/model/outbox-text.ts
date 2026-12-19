/**
 * An operation as text a person can copy: its label, then «Поле: значення» for what was filled — for entries that
 * never reached Vault (the phone was disconnected) and for refused ones.
 */
import { fmtDateTime, fmtDayFull, fmtMinutes } from '@/lib/format/format'
import {
  isTimeOp,
  PHONE_OP_LABEL,
  type OutboxEntry,
  type PhoneOp,
  type PhoneSnapshot
} from '@shared/domain/phone'
import { FORMS, optionList } from './forms'

/** No snapshot at hand (the phone is disconnected): choice lists from the snapshot show their raw values. */
const BARE = {
  snapshot: { sections: {} } as PhoneSnapshot,
  now: 0
}

function valueText(op: PhoneOp, name: string, value: unknown): string | null {
  if (value === null || value === undefined || value === '' || value === false) return null
  if (op.type === 'checklist.tick' || op.type === 'card.tick' || isTimeOp(op.type)) return null
  const field = FORMS[op.type].fields(BARE).find((f) => f.name === name)
  if (!field) return null
  if (value === true) return 'так'
  if (field.kind === 'date' && typeof value === 'number') return fmtDayFull(value)
  if (field.kind === 'choice') {
    const option = optionList(field, BARE, {}).find((o) => o.value === String(value))
    return option?.label ?? String(value)
  }
  return String(value)
}

/** An operation this app does not know (made by another version of it): its plain fields. */
function rawText(op: PhoneOp): string {
  const lines = ['Запис']
  for (const [name, value] of Object.entries(op))
    if (name !== 'type' && (typeof value === 'string' || typeof value === 'number') && value !== '')
      lines.push(`${name}: ${value}`)
  return lines.join('\n')
}

export function opText(op: PhoneOp): string {
  if (!Object.hasOwn(PHONE_OP_LABEL, op.type)) return rawText(op)
  const lines = [PHONE_OP_LABEL[op.type]]
  if (op.type === 'project.time' || op.type === 'checklist.time')
    lines.push(
      `Початок: ${fmtDateTime(op.startedAt)}`,
      `Тривалість: ${fmtMinutes(Math.round((op.endedAt - op.startedAt) / 60_000))}`
    )
  else if (op.type !== 'checklist.tick' && op.type !== 'card.tick')
    for (const f of FORMS[op.type].fields(BARE)) {
      const text = valueText(op, f.name, (op as Record<string, unknown>)[f.name])
      if (text !== null) lines.push(`${f.label}: ${text}`)
    }
  if (op.type === 'checklist.update') for (const i of op.items ?? []) lines.push(`Пункт: ${i.text}`)
  return lines.join('\n')
}

/** Several entries, one block each. */
export const entriesText = (entries: readonly OutboxEntry[]): string =>
  entries.map((e) => opText(e.op)).join('\n\n')
