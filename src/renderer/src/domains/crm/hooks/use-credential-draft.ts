import { useState, type Dispatch, type SetStateAction } from 'react'
import {
  credentialSchemas,
  HOST_ERROR,
  isLikelyHost,
  type Credential,
  type CredentialKind
} from '@shared/domain/credentials'
import { isLikelyOtpSecret, OTP_ERROR } from '@shared/totp'
import {
  isLikelyUrl,
  limitsOf,
  rangesOf,
  requiredOf,
  URL_ERROR,
  type NumberRange
} from '@/lib/form/limits'
import { type FormField, type FormValues } from '../model/credential-kinds'
import { type OwnerChoice } from '../model/types'
import {
  WHOLE_CLIENT,
  startValues,
  startPairs,
  buildPayload,
  type PairRow
} from '../model/credential-form'

export interface CredentialDraft {
  target: string
  setTarget: (target: string) => void
  kind: CredentialKind | null
  setKind: (kind: CredentialKind) => void
  values: FormValues
  set: (key: string, value: unknown) => void
  secrets: Record<string, string>
  setSecrets: Dispatch<SetStateAction<Record<string, string>>>
  cleared: ReadonlySet<string>
  setCleared: Dispatch<SetStateAction<ReadonlySet<string>>>
  pairs: PairRow[]
  setPairs: (pairs: PairRow[]) => void
  REQ: Partial<Record<string, true>>
  L: Partial<Record<string, number>>
  R: Partial<Record<string, NumberRange>>
  payload: Record<string, unknown> | null
  ownerPatch: Record<string, string | null> | null
  unchanged: boolean
  stored: (key: string) => boolean
  fieldError: (f: FormField) => string | undefined
}

/** State of the access form: the kind, its values and secrets, and what «Зберегти» would send. */
export function useCredentialDraft(initial?: Credential, owners?: OwnerChoice): CredentialDraft {
  const startTarget = initial?.projectId ?? WHOLE_CLIENT
  const [target, setTarget] = useState(startTarget)
  const [kind, setKind] = useState<CredentialKind | null>(initial?.kind ?? null)
  const [values, setValues] = useState<FormValues>(() => startValues(initial))
  const [secrets, setSecrets] = useState<Record<string, string>>({})
  const [cleared, setCleared] = useState<ReadonlySet<string>>(new Set())
  const [pairs, setPairs] = useState<PairRow[]>(() => startPairs(initial))
  const [baseline] = useState(() =>
    initial
      ? JSON.stringify(
          buildPayload(initial.kind, startValues(initial), {}, new Set(), startPairs(initial))
        )
      : ''
  )

  const set = (key: string, value: unknown): void => setValues((v) => ({ ...v, [key]: value }))
  const schema = kind ? credentialSchemas[kind] : null
  const REQ = schema ? requiredOf(schema) : {}
  const L = schema ? limitsOf(schema) : {}
  const R = schema ? rangesOf(schema) : {}
  const payload = kind ? buildPayload(kind, values, secrets, cleared, pairs) : null
  // «Належить до»: a new access goes to the picked owner; an edited one moves only when the pick changed.
  const ownerPatch: Record<string, string | null> | null = !owners
    ? null
    : initial && target === startTarget
      ? null
      : target === WHOLE_CLIENT
        ? { clientId: owners.clientId, projectId: null }
        : { projectId: target, clientId: null }
  // Editing: «Зберегти» waits for a change (an empty secret keeps the stored one).
  const unchanged = !!initial && !!payload && !ownerPatch && JSON.stringify(payload) === baseline
  // The password column is shared by every kind; the extra secrets belong to the kind they were saved with.
  const stored = (key: string): boolean =>
    key === 'secret'
      ? !!initial?.hasSecret
      : (initial?.secretsSet as string[] | undefined)?.includes(key) === true &&
        initial?.kind === kind

  const fieldError = (f: FormField): string | undefined => {
    const v = String(values[f.key] ?? '')
    if (f.type === 'url') return isLikelyUrl(v) ? undefined : URL_ERROR
    if (f.type === 'host') return isLikelyHost(v.trim()) ? undefined : HOST_ERROR
    if (f.key === 'totp') return isLikelyOtpSecret(secrets.totp ?? '') ? undefined : OTP_ERROR
    return undefined
  }

  return {
    target,
    setTarget,
    kind,
    setKind,
    values,
    set,
    secrets,
    setSecrets,
    cleared,
    setCleared,
    pairs,
    setPairs,
    REQ,
    L,
    R,
    payload,
    ownerPatch,
    unchanged,
    stored,
    fieldError
  }
}
