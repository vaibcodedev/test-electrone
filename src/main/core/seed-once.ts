import type { ConfigStore } from './config-store'

/** Remembers which seed sets were created (ConfigStore implements it). */
export type SeedLedger = Pick<ConfigStore, 'isSeeded' | 'markSeeded'>

/**
 * Seeds a set once per installation. A non-empty table counts as seeded (databases from before the
 * ledger), so templates the user deleted aren't re-created on a later start once the trash is emptied.
 */
export function seedOnce(
  ledger: SeedLedger,
  key: string,
  hasRows: () => boolean,
  seed: () => void
): void {
  if (ledger.isSeeded(key)) return
  if (!hasRows()) seed()
  ledger.markSeeded(key)
}
