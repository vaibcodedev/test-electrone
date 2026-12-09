/**
 * «Перевірити залежності»: the only npm commands Vault runs on its own in a project folder, both read-only. The
 * container builds one implementation (system/npm-probe.ts): the real npm, or canned answers in automated runs.
 */
export const NPM_COMMANDS = ['outdated', 'audit'] as const
export type NpmCommand = (typeof NPM_COMMANDS)[number]

/** Why there is no output to read: npm was not found, ran too long, or said too much. */
export type NpmFailure = 'missing' | 'timeout' | 'too-big'

export interface NpmRun {
  stdout: string
  /** Exit code; `npm outdated` exits 1 when something is outdated and `npm audit` when something is vulnerable. */
  code: number | null
  failure: NpmFailure | null
}

export interface NpmProbe {
  /** `npm <command> --json` in `cwd` (an existing folder from the database), nothing else. */
  run(cwd: string, command: NpmCommand): Promise<NpmRun>
}
