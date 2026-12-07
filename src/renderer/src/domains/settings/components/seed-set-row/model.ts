import { SEED_SET_META, type SandboxInfo, type SeedSet } from '@shared/domain/sandbox'

/** What the test database holds now and what the picked set is. */
export function seedHint(info: Pick<SandboxInfo, 'seeded' | 'filling'>, set: SeedSet): string {
  if (info.filling) return `Заповнюємо набір «${SEED_SET_META[info.filling.set].label}»…`
  const now = info.seeded.length
    ? `Зараз: ${info.seeded.map((s) => `«${SEED_SET_META[s].label}»`).join(' + ')}.`
    : 'Зараз: набір не додано.'
  return `${now} ${SEED_SET_META[set].hint}`
}

/** The command that does «Заповнити заново» under `npm run dev` (no relaunch there). */
export function devSeedCommand(set: SeedSet): string {
  const seed = set === 'empty' ? '' : ` --vault-sandbox-seed=${set}`
  return `npm run dev -- -- --vault-sandbox --vault-sandbox-reset${seed}`
}
