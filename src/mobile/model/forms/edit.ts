/**
 * «Редагувати» on the phone: the form that adds such a record, opened with the record's values from the snapshot (and
 * the change still waiting on the phone, if any). Only what differs from them is sent, with the version the phone saw;
 * Vault refuses the change when the record changed on the computer since (ops-edit.ts).
 */
import type { PhoneEditOpType, PhoneOp } from '@shared/domain/phone'
import type { Draft, DraftValue, FieldSpec, FormContext, FormSpec } from './types'

export const EDIT_GONE = 'Цього запису вже немає в копії з комп’ютера.'
export const EDIT_WAITS =
  'Попередня зміна цього запису ще не потрапила в копію з комп’ютера. Змінити ще раз можна, щойно вона там з’явиться.'
export const EDIT_SUBMIT = 'Зберегти зміни'

/** What changes a card's version besides its edit: a sub-task ticked or added here. */
const CARD_TOUCHES: ReadonlySet<string> = new Set(['card.tick', 'card.subtask'])

/**
 * A change of this record already with Vault (sent, or applied and not in the copy yet): the next one waits. A card's
 * sub-task ticked or added here (even not sent yet) changes its version too: an edit made over it would be refused.
 */
export function editWaits(ctx: FormContext, op: PhoneEditOpType): boolean {
  const same = (o: PhoneOp): boolean => o.type === op && 'id' in o && o.id === ctx.target
  const touches = (o: PhoneOp): boolean =>
    op === 'card.update' && CARD_TOUCHES.has(o.type) && 'id' in o && o.id === ctx.target
  const box = ctx.outbox
  return (
    !!box &&
    (box.entries.some(
      (e) => (e.state === 'sent' && same(e.op)) || (e.state !== 'rejected' && touches(e.op))
    ) ||
      box.recent.some((a) => same(a.entry.op) || touches(a.entry.op)))
  )
}

/** A record's field as the form holds it: numbers of a choice as text, nothing as null. */
function draftValue(f: FieldSpec, v: unknown): DraftValue {
  if (v === undefined || v === null) return f.kind === 'text' || f.kind === 'area' ? '' : null
  if (f.kind === 'choice' && f.numeric) return String(v)
  return typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' ? v : null
}

/** The form's values from a record: every field the form has, by its name. */
export function draftOf(record: object, fields: FieldSpec[]): Draft {
  const r = record as Record<string, unknown>
  return Object.fromEntries(fields.map((f) => [f.name, draftValue(f, r[f.name])]))
}

export interface EditOptions<R extends { id: string }> {
  op: PhoneEditOpType
  title: string
  /** The form that adds such a record: its fields, unless `fields`. */
  from: FormSpec
  find: (ctx: FormContext) => R | undefined
  /** What the phone saw: the record's version (`baseUpdatedAt`) or its shown fields (`base`). */
  seen: (r: R) => Record<string, unknown>
  fields?: FormSpec['fields']
  /** Values besides the record's own fields by name (a project's amount, a template's text). */
  values?: (r: R, ctx: FormContext) => Draft
  /** Why this record can't be changed on the phone (a debt's interest row, an older Vault's copy). */
  cannot?: (r: R) => string | null
  subtitle?: FormSpec['subtitle']
  toOp?: FormSpec['toOp']
}

const findIn = <R extends { id: string }>(
  list: readonly R[] | undefined,
  ctx: FormContext
): R | undefined => list?.find((r) => r.id === ctx.target)

/** A record of a plain list section. */
export const inList =
  <R extends { id: string }>(of: (ctx: FormContext) => readonly R[] | undefined) =>
  (ctx: FormContext): R | undefined =>
    findIn(of(ctx), ctx)

export const byVersion = (r: { updatedAt: number }): Record<string, unknown> => ({
  baseUpdatedAt: r.updatedAt
})

export function editOf<R extends { id: string }>(o: EditOptions<R>): FormSpec {
  const fields = o.fields ?? o.from.fields
  return {
    op: o.op,
    title: o.title,
    submit: EDIT_SUBMIT,
    edit: true,
    fields,
    derive: o.from.derive,
    initial: (ctx) => {
      const r = o.find(ctx)
      return r ? { ...draftOf(r, fields(ctx)), ...o.values?.(r, ctx) } : {}
    },
    fixed: (ctx) => {
      const r = o.find(ctx)
      return { id: ctx.target, ...(r ? o.seen(r) : {}) }
    },
    unavailable: (ctx) => {
      const r = o.find(ctx)
      if (!r) return EDIT_GONE
      return o.cannot?.(r) ?? (editWaits(ctx, o.op) ? EDIT_WAITS : null)
    },
    subtitle: o.subtitle,
    toOp: o.toOp
  }
}
