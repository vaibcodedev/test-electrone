/** Constants, the manifest and helpers the backup parts share. */

import { existsSync, readdirSync, readFileSync, statSync } from 'fs'
import { join, relative, sep } from 'path'
import type { AsyncZippable } from 'fflate'
import { BACKUP_EXT } from './backup-folder'

/** A regular backup in Vault's own folder (not «pre-restore»): the one «Папка для копій» receives. */
export const REGULAR = new RegExp(
  `^vault-(\\d{4}-\\d{2}-\\d{2}_\\d{2}-\\d{2}-\\d{2})\\.${BACKUP_EXT}$`
)

/** In the name of a backup whose read-back check could not run (or the safety copy that failed it). */
export const UNCHECKED = 'unchecked-'

export const UNCHECKED_REGULAR = new RegExp(
  `^vault-${UNCHECKED}\\d{4}-\\d{2}-\\d{2}_\\d{2}-\\d{2}-\\d{2}\\.${BACKUP_EXT}$`
)

export const UNCHECKED_NOT_COPIED =
  'Найновіший бекап не вдалося перевірити (найчастіше — файл більший за 2 ГБ), тому в папку його не скопійовано. У папці лишаються попередні перевірені копії.'

/** Reading Vault's own backup failed (not the folder): `code` of the cause, ENOENT when it was removed meanwhile. */
export class LocalSourceError extends Error {
  readonly code: string
  constructor(readonly cause: unknown) {
    super(`reading the local backup failed: ${(cause as Error)?.message ?? String(cause)}`)
    this.code = (cause as NodeJS.ErrnoException | undefined)?.code ?? ''
  }
}

/** Safety copies made right before a restore («vault-pre-restore-…»): the newest few are enough. */
export const PRE_RESTORE_KEEP = 3

/** «Сховище → Видалити старі» keeps only the newest safety copy: they are the largest files (with all files). */
export const MANUAL_PRE_RESTORE_KEEP = 1

/** A «.part» older than this was left by a quit mid-write: no backup is written for so long. */
export const STALE_PART_MS = 60 * 60_000

/** Where to find the error log, in the words of the settings page. */
export const LOG_HINT = 'Налаштування → Дані → «Відкрити журнал»'

const STORE_ONLY = /\.(png|jpe?g|gif|webp|avif|mp4|webm|mov|zip)$/i

export interface Manifest {
  format: 'vault-backup'
  version: 1
  appVersion: string
  createdAt: number
}

/** Recursively collects files under root as { 'prefix/rel/path': [bytes, opts] }. */
export function collectFiles(
  root: string,
  prefix: string,
  out: AsyncZippable = {},
  dir = root
): AsyncZippable {
  if (!existsSync(dir)) return out
  for (const name of readdirSync(dir)) {
    const abs = join(dir, name)
    if (statSync(abs).isDirectory()) collectFiles(root, prefix, out, abs)
    else {
      out[`${prefix}/${relative(root, abs).split(sep).join('/')}`] = [
        readFileSync(abs),
        { level: STORE_ONLY.test(name) ? 0 : 6 }
      ]
    }
  }
  return out
}

/** Why the swap failed, in words the user can act on; the technical cause goes to the log. */
export function restoreFailMessage(e: unknown): string {
  const code = (e as NodeJS.ErrnoException | undefined)?.code
  if (code === 'EPERM' || code === 'EBUSY' || code === 'EACCES')
    return 'Папку з файлами або базу зараз використовує інша програма (Провідник, переглядач) — закрийте її й спробуйте ще раз. Поточні дані залишилися як були.'
  return 'Не вдалося відновити бекап — подробиці в журналі. Поточні дані залишилися як були.'
}

/** -1 / 0 / 1 for versions like «0.1.0-beta.6»: prerelease < release, beta.10 > beta.9. */
export function compareVersions(a: string, b: string): number {
  const parse = (v: string): [number[], string] => {
    const [core, pre = ''] = v.split('-')
    return [core.split('.').map((n) => Number(n) || 0), pre]
  }
  const [ac, ap] = parse(a)
  const [bc, bp] = parse(b)
  for (let i = 0; i < 3; i++)
    if ((ac[i] ?? 0) !== (bc[i] ?? 0)) return (ac[i] ?? 0) > (bc[i] ?? 0) ? 1 : -1
  if (ap === bp) return 0
  if (!ap) return 1
  if (!bp) return -1
  const an = Number(ap.split('.').pop())
  const bn = Number(bp.split('.').pop())
  if (Number.isNaN(an) || Number.isNaN(bn)) return ap > bp ? 1 : -1
  return an === bn ? 0 : an > bn ? 1 : -1
}
