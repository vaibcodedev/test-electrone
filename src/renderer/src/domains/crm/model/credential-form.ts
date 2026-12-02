import {
  credentialSchemas,
  isSecretKey,
  type Credential,
  type CredentialKind
} from '@shared/domain/credentials'
import { normalizeUrl } from '@/lib/platform/open-url'
import { KIND_START, type FormValues } from './credential-kinds'

export const WHOLE_CLIENT = 'client'

/** An editable «Інше» pair; `hasValue` — a secret one already stored (left empty, it stays). */
export interface PairRow {
  key: number
  name: string
  value: string
  secret: boolean
  hasValue: boolean
}

export function startValues(initial?: Credential): FormValues {
  if (!initial) return { ...KIND_START, label: '', url: '', login: '', notes: '' }
  // Pairs have their own state (rows with keys).
  const fields: FormValues = { ...initial.fields }
  delete fields.pairs
  return {
    ...KIND_START,
    ...fields,
    label: initial.label,
    url: initial.url,
    login: initial.login,
    notes: initial.notes
  }
}

let pairKey = 0
/** A fresh key for an «Інше» row (unique for the session). */
export const nextPairKey = (): number => ++pairKey

export const startPairs = (initial?: Credential): PairRow[] =>
  (initial?.fields.pairs ?? []).map((p) => ({ ...p, key: nextPairKey() }))

/**
 * What the form sends for `kind`: the schema's keys only (a kind switched from another keeps no foreign field). A
 * secret goes only when typed; '' when «Видалити» was pressed; left out otherwise (the stored one stays).
 */
export function buildPayload(
  kind: CredentialKind,
  values: FormValues,
  secrets: Record<string, string>,
  cleared: ReadonlySet<string>,
  pairs: PairRow[]
): Record<string, unknown> {
  const out: Record<string, unknown> = { kind }
  for (const key of Object.keys(credentialSchemas[kind].shape)) {
    if (key === 'kind' || key === 'projectId' || key === 'clientId') continue
    if (key === 'secret' || isSecretKey(key)) {
      if (secrets[key]) out[key] = secrets[key]
      else if (cleared.has(key)) out[key] = ''
    } else if (key === 'pairs') {
      out.pairs = pairs.map((p) => ({ name: p.name.trim(), value: p.value, secret: p.secret }))
    } else if (key === 'url') {
      const url = String(values.url ?? '').trim()
      out.url = url ? normalizeUrl(url) : ''
    } else if (values[key] !== undefined) {
      out[key] = typeof values[key] === 'string' ? (values[key] as string).trim() : values[key]
    }
  }
  return out
}
