import { existsSync, readdirSync } from 'fs'
import { basename, join } from 'path'

/** A folder «Імпорт із папки» found. */
export interface ScanCandidate {
  name: string
  path: string
  hasGit: boolean
  hasPackage: boolean
}

/** Folders under `root` (and root itself) that look like projects and whose path is not in `known` (lower case). */
export function scanFolder(root: string, known: Set<string>): ScanCandidate[] {
  const candidates = [
    root,
    ...readdirSync(root, { withFileTypes: true })
      .filter((d) => d.isDirectory() && !d.name.startsWith('.') && d.name !== 'node_modules')
      .map((d) => join(root, d.name))
  ]
  return candidates
    .map((path) => ({
      name: basename(path),
      path,
      hasGit: existsSync(join(path, '.git')),
      hasPackage: existsSync(join(path, 'package.json'))
    }))
    .filter((c) => (c.hasGit || c.hasPackage) && !known.has(c.path.toLowerCase()))
}
