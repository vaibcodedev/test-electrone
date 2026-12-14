/**
 * What deleting a record takes along or leaves behind (`trash.impact`): counts only — never a title, a sum or a
 * secret. The order here is the order of the confirmation's words: what is hardest to get back first.
 */
export const IMPACT_KINDS = [
  'credential',
  'payment',
  'debtEntry',
  'contribution',
  'card',
  'stage',
  'event',
  'time',
  'file',
  'project',
  'board',
  'application',
  'question',
  'plan'
] as const

export type ImpactKind = (typeof IMPACT_KINDS)[number]

/**
 * `detach` — the rows stay, only without this record (a client's projects, a project's boards); otherwise they go
 * with it: into the trash (and back with «Відновити»), then for good when it leaves the trash.
 */
export interface ImpactItem {
  kind: ImpactKind
  count: number
  detach?: true
}

/** Kinds whose rows hold secrets (passwords, keys): gone for good, they can't be typed back from anywhere. */
export const SECRET_KINDS: readonly ImpactKind[] = ['credential']
