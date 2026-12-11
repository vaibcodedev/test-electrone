/**
 * «Що нового» and «Завершіть оновлення»: what the dialog shows after an update of Vault. Main decides (it knows the
 * version seen last, the storage for the phone and the paired extension); the renderer only draws it.
 */

/** A step an update of Vault brings along, for a feature the person uses. */
export type AfterUpdateId = 'phone' | 'extension'

/**
 * - `done` — finished (Vault saw it: the storage answered, the extension reported the new version);
 * - `working` — Vault is doing it (or retries by itself, offline): nothing to do;
 * - `waiting` — it happens by itself on an ordinary step of the person (opening the extension);
 * - `action` — automation cannot do it: a human step with a button to the exact place.
 */
export type AfterUpdateState = 'done' | 'working' | 'waiting' | 'action'

export interface AfterUpdateAction {
  id: AfterUpdateId
  state: AfterUpdateState
  title: string
  text: string
  /** `action` only: where the step is done (an app route such as `/settings#phone`). */
  button?: { label: string; route: string }
  /** A line under the text that stays in every state (what to do on the phone). */
  note?: string
}

export interface WhatsNewState {
  /** This Vault's version. */
  version: string
  /** Open the dialog by itself: an update the person has not seen yet. */
  open: boolean
  /** Notes newer than this version; null — only the latest release (reopened without an update seen). */
  from: string | null
  actions: AfterUpdateAction[]
  /** What the sidebar plate counts: steps waiting for the person (`waiting` and `action`). */
  pending: number
}
