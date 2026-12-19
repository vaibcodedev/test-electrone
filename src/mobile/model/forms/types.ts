/**
 * The phone's forms, described as data: one FormSpec per operation (what the form asks, in which order, what is
 * folded), drawn by one form component and turned into the operation by `buildOp` (index.ts). Limits, required
 * fields and ranges come from the operation's schema — the same as the desktop's.
 */
import type {
  OutboxApplied,
  OutboxEntry,
  PhoneOpInput,
  PhoneOpType,
  PhoneSnapshot,
  PhoneTimeOpType
} from '@shared/domain/phone'

export type DraftValue = string | number | boolean | null
/** The form's values by field name: text — string, number and date — number | null, choice — string | null. */
export type Draft = Record<string, DraftValue>

export interface FormContext {
  snapshot: PhoneSnapshot
  /** The record the form is for (a debt to repay, a plan, the record changed); undefined — a new record. */
  target?: string
  now: number
  /** What waits for Vault and what it has just applied: a change waiting there holds the next one back. */
  outbox?: { entries: readonly OutboxEntry[]; recent: readonly OutboxApplied[] }
}

export interface Option {
  value: string
  label: string
}

interface FieldBase {
  /** The operation's field. */
  name: string
  label: string
  /** Under «Ще поля»: everything not required, except the few a record is usually written with. */
  folded?: boolean
  /** A line under the field: what it does, when its name alone doesn't say it (may follow the form's values). */
  hint?: string | ((draft: Draft) => string | undefined)
  /** Shown only when this holds (a debt's fields of its kind); a hidden field is not sent — the default applies. */
  show?: (draft: Draft) => boolean
  /** Empty is sent as null (a nullable field); otherwise it is left out and the schema's default applies. */
  nullable?: boolean
  /** Required by Vault's own rule, not the schema (a plan's sum): when this holds. */
  required?: (draft: Draft) => boolean
}

export type FieldSpec = FieldBase &
  (
    | {
        kind: 'text'
        /** The keyboard: email, phone, a link. */
        type?: 'text' | 'email' | 'tel' | 'url'
        capitalize?: 'sentences' | 'none'
        autoComplete?: string
        placeholder?: string
        /** An English word or a command: no capital letter, no autocorrect, the right dictionary. */
        lang?: string
        /** The longest text, where the schema can't say it by the field's name (a checklist item). */
        max?: number
      }
    | { kind: 'area'; placeholder?: string; lang?: string }
    | {
        kind: 'number'
        integer?: boolean
        /** A unit inside the field: the currency of the sum, %. */
        unit?: (draft: Draft) => string
      }
    | {
        kind: 'date'
        /** A day and a time (an event, an interview); otherwise the day alone. */
        withTime?: (draft: Draft) => boolean
      }
    /** A day of the month (1–31) from a grid, as the desktop's: one tap, no keyboard. */
    | { kind: 'day' }
    /** Days of the week (a weekly repeat): ISO weekdays as «1,3,5», at least one, as the desktop's. */
    | { kind: 'weekdays' }
    | {
        kind: 'month'
        min: (ctx: FormContext) => string
        max: (ctx: FormContext) => string
      }
    | {
        kind: 'choice'
        options: Option[] | ((ctx: FormContext, draft: Draft) => Option[])
        /** An empty choice with this name (the value is then null / left out). */
        none?: string
        /** A few short options side by side instead of a list with search. */
        segment?: boolean
        /** The values are numbers (impact, difficulty). */
        numeric?: boolean
      }
    | { kind: 'switch' }
  )

/** Operations with a form: ticks and the timer's time are made by a tap, not filled in. */
export type OpFormType = Exclude<PhoneOpType, 'checklist.tick' | 'card.tick' | PhoneTimeOpType>

export interface FormSpec {
  op: OpFormType
  /** The screen's title: «Нова ідея», «Погашення боргу». */
  title: string
  /** The submit's label. */
  submit: string
  fields: (ctx: FormContext) => FieldSpec[]
  /** The form when it opens (today's date, the plan's currency, the run's name). */
  initial: (ctx: FormContext) => Draft
  /** Values that follow a change (a run's name after its template, a debt's kind after its direction). */
  derive?: (changed: string, draft: Draft, ctx: FormContext) => Draft
  /** Fields the form doesn't show (the debt or plan it is for). */
  fixed?: (ctx: FormContext) => Partial<Record<string, unknown>>
  /** A line under the title: what it is for («Приват картка · залишок 12 000 грн»). */
  subtitle?: (ctx: FormContext) => string | null
  /** The form can't be filled (no template to start, a closed debt): why. */
  unavailable?: (ctx: FormContext) => string | null
  /**
   * A change of a record (`initial` — its values now): only the fields that differ from them are sent, and nothing
   * changed is nothing to send.
   */
  edit?: boolean
  /** The operation from the fields sent (checklist items by id into one list); `draft` — the whole form. */
  toOp?: (out: Record<string, unknown>, draft: Draft) => Record<string, unknown>
}

export type BuiltOp = PhoneOpInput
