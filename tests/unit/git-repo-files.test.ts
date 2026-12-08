import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { deflateSync } from 'zlib'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { GitClient } from '@main/services/git-client'
import { parseGitConfig, repoFilesOf, unsafeGitKeys } from '@main/services/git-repo-files'

const HASH = 'a'.repeat(40)
let dir: string

function repo(config: string): string {
  const git = join(dir, '.git')
  mkdirSync(join(git, 'refs', 'heads'), { recursive: true })
  mkdirSync(join(git, 'objects', 'aa'), { recursive: true })
  writeFileSync(join(git, 'config'), config)
  writeFileSync(join(git, 'HEAD'), 'ref: refs/heads/feature/x\n')
  writeFileSync(join(git, 'refs', 'heads', 'feature', 'x'), `${HASH}\n`, { flag: 'w' })
  const body = `tree ${'b'.repeat(40)}\nauthor Олена <o@x.y> 1700000000 +0200\ncommitter O <o@x.y> 1700000000 +0200\n\nПерший рядок\n\nдалі\n`
  const raw = Buffer.concat([Buffer.from(`commit ${Buffer.byteLength(body)}\0`), Buffer.from(body)])
  writeFileSync(join(git, 'objects', 'aa', HASH.slice(2)), deflateSync(raw))
  return dir
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'vault-git-'))
  mkdirSync(join(dir, '.git', 'refs', 'heads', 'feature'), { recursive: true })
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe('git config of a scanned folder', () => {
  it('parses sections, subsections and the old dotted syntax', () => {
    const keys = parseGitConfig(
      '[core]\n\tbare = false\n[filter "evil"]\n\tclean = calc.exe\n[diff.my]\ntextconv = x\n'
    ).map((k) => `${k.key}${k.sub ? '*' : ''}`)
    expect(keys).toEqual(['core.bare', 'filter.clean*', 'diff.textconv*'])
  })

  it('flags commands git would run by itself, not plain settings', () => {
    repo(
      '[core]\n\tfsmonitor = true\n\thooksPath = .husky/_\n[filter "lfs"]\n\tclean = git-lfs clean -- %f\n[remote "origin"]\n\turl = https://github.com/a/b.git\n'
    )
    expect(unsafeGitKeys(repoFilesOf(dir)!)).toEqual([])
    writeFileSync(
      join(dir, '.git', 'config'),
      '[filter "x"]\n\tclean = node evil.js\n[Core]\n\tPager = evil\n\tfsmonitor = ./hook.exe\n[includeIf "gitdir:/"]\n\tpath = ../c\n'
    )
    expect(unsafeGitKeys(repoFilesOf(dir)!).sort()).toEqual(
      ['core.fsmonitor', 'core.pager', 'filter.*.clean', 'includeif.*.path'].sort()
    )
  })

  it('reads branch, last commit and origin from the files without running git', async () => {
    repo('[filter "x"]\n\tsmudge = evil\n[remote "origin"]\n\turl = git@github.com:acme/site.git\n')
    const info = await new GitClient().info(dir)
    expect(info).toEqual({
      branch: 'feature/x',
      dirty: 0,
      ahead: 0,
      behind: 0,
      lastCommit: { hash: HASH, message: 'Перший рядок', author: 'Олена', at: 1700000000000 },
      remoteUrl: 'git@github.com:acme/site.git',
      unsafeConfig: ['filter.*.smudge']
    })
  })

  it('follows a .git file to a linked worktree and its common dir', () => {
    const common = join(dir, 'main.git')
    mkdirSync(join(common, 'worktrees', 'wt'), { recursive: true })
    writeFileSync(join(common, 'config'), '[diff]\n\texternal = evil\n')
    writeFileSync(join(common, 'worktrees', 'wt', 'commondir'), '../..\n')
    const wt = join(dir, 'wt')
    mkdirSync(wt)
    writeFileSync(join(wt, '.git'), `gitdir: ${join(common, 'worktrees', 'wt')}\n`)
    expect(unsafeGitKeys(repoFilesOf(wt)!)).toEqual(['diff.external'])
  })
})
