/** What the popup sends, turned into record inputs: snippets, notes, problems, bookmarks, libraries. */

import { log } from '../core/logger'
import { ZodError, type z } from 'zod'
import { fieldMax, MAX } from '@shared/domain/limits'
import { libraryInputSchema } from '@shared/domain/libraries'
import { bookmarkInputSchema } from '@shared/domain/bookmarks'
import { componentInputSchema } from '@shared/domain/components'
import { applicationInputSchema } from '@shared/domain/jobs'
import { snippetInputSchema, type SnippetInput } from '@shared/domain/snippets'
import { noteInputSchema, type NoteInput } from '@shared/domain/notes'
import { problemInputSchema, type ProblemInput } from '@shared/domain/problems'
import { UserError } from '../core/util'
import { formatError } from '../ipc/rpc-utils'
import { net } from 'electron'
import { captureSchema } from '@shared/domain/dev'
import { designInputSchema } from '@shared/domain/designs'
import { hostOf, linkKey } from '@shared/url'

/** Popup field names: «Мітки: …» lands under the tags field; no «Запис 4 →» from the array index. */
const CAPTURE_LABEL: Record<string, string> = {
  title: 'Назва',
  tags: 'Мітки',
  note: 'Нотатка',
  selection: 'Виділений текст',
  company: 'Компанія',
  url: 'Посилання',
  screenshot: 'Скриншот',
  kind: 'Вид закладки',
  pageDescription: 'Опис сторінки',
  siteName: 'Назва сайту',
  pageImage: 'Картинка сторінки',
  language: 'Мова',
  solution: 'Рішення'
}

export function captureIssue(e: ZodError): string {
  const issue = e.issues[0]
  const label = CAPTURE_LABEL[String(issue?.path[0])]
  return label ? `${label}: ${issue.message}` : formatError(e).error
}

export const clip = (text: string, max: number): string =>
  text.length > max ? text.slice(0, max) : text

const PURPOSE_MAX = fieldMax(libraryInputSchema.shape.purpose)

export const BOOKMARK_NOTES_MAX = fieldMax(bookmarkInputSchema.shape.notes)

export const COMPONENT_DESC_MAX = fieldMax(componentInputSchema.shape.description)

export const JOB_DESC_MAX = fieldMax(applicationInputSchema.shape.description)

const SNIPPET_CODE_MAX = fieldMax(snippetInputSchema.shape.code)

const SNIPPET_DESC_MAX = fieldMax(snippetInputSchema.shape.description)

const NOTE_BODY_MAX = fieldMax(noteInputSchema.shape.body)

const FIX_ERROR_MAX = fieldMax(problemInputSchema.shape.errorText)

const FIX_CAUSE_MAX = fieldMax(problemInputSchema.shape.cause)

const FIX_SOLUTION_MAX = fieldMax(problemInputSchema.shape.solution)

// The popup's «Нотатка» may be longer than a section's notes (older popups: 10 000): clipped, never refused.
export const DESIGN_NOTES_MAX = fieldMax(designInputSchema.shape.notes)

export const LIBRARY_NOTES_MAX = fieldMax(libraryInputSchema.shape.notes)

export const JOB_NOTES_MAX = fieldMax(applicationInputSchema.shape.notes)

export type Capture = z.output<typeof captureSchema>

/** The record title: a title of spaces is empty (it would fail every section's min(1)), a long one is clipped. */
export const captureTitle = (input: Capture): string =>
  clip(input.title.trim() || hostOf(input.url) || 'Без назви', MAX.title)

/** Characters that would end a markdown link destination early. */
const LINK_UNSAFE: Record<string, string> = {
  '(': '%28',
  ')': '%29',
  '<': '%3C',
  '>': '%3E',
  ' ': '%20'
}

/**
 * «Джерело: [stackoverflow.com](https://…)» — snippets, notes and problems have no link field, so the page goes
 * into their markdown. Only http(s) becomes a link; anything else stays plain text. '' without an address.
 */
export function sourceLine(url: string): string {
  const raw = url.trim()
  if (!raw) return ''
  const host = /^https?:\/\//i.test(raw) ? hostOf(raw) : null
  if (!host) return `Джерело: ${raw}`
  return `Джерело: [${host}](${raw.replace(/[()<> ]/g, (c) => LINK_UNSAFE[c])})`
}

/** Text + blank line + source line within `max`: the text is clipped, never the link. */
function withSource(text: string, url: string, max: number): string {
  const line = sourceLine(url)
  if (!line) return clip(text, max)
  if (!text) return line
  return `${clip(text, Math.max(0, max - line.length - 2))}\n\n${line}`
}

/** Selected code: blank lines around it go, the first line's indentation stays. */
const trimCode = (code: string): string => code.replace(/^(?:[ \t]*\r?\n)+/, '').trimEnd()

/** «Сніпет»: the selection is the code, «Опис» + the page link the description. */
export function snippetFrom(input: Capture, tagIds: string[]): SnippetInput {
  const code = clip(trimCode(input.selection), SNIPPET_CODE_MAX)
  // «Код: …» lands under the code field in the popup.
  if (!code) throw new UserError('Код: виділіть код на сторінці або вставте його сюди')
  return {
    title: captureTitle(input),
    code,
    // Old servers' popups never send «snippet»; a current one always sends the language it showed.
    language: input.language ?? 'text',
    description: withSource(input.note.trim(), input.url, SNIPPET_DESC_MAX),
    tagIds
  }
}

/** «Нотатка»: the selected text (and an extra comment, if any) with the page link at the end. */
export function noteFrom(input: Capture, tagIds: string[]): NoteInput {
  const text = [input.selection.trim(), input.note.trim()].filter(Boolean).join('\n\n')
  return {
    title: captureTitle(input),
    body: withSource(text, input.url, NOTE_BODY_MAX),
    tagIds
  }
}

/**
 * «Проблема»: the selection is the error text, «Рішення» is optional — without it the problem stays open.
 * The page link goes where the answer is: under the solution, or under the cause while there is none.
 */
export function problemFrom(input: Capture, tagIds: string[]): ProblemInput {
  const solution = input.solution.trim()
  const cause = input.note.trim()
  return {
    title: captureTitle(input),
    errorText: clip(trimCode(input.selection), FIX_ERROR_MAX),
    cause: solution ? clip(cause, FIX_CAUSE_MAX) : withSource(cause, input.url, FIX_CAUSE_MAX),
    solution: solution ? withSource(solution, input.url, FIX_SOLUTION_MAX) : '',
    resolved: !!solution,
    tagIds
  }
}

export { guessBookmarkKind } from '@shared/domain/bookmarks'

export interface LibraryPage {
  /** Typed (or page) title without the « - npm» / «| Docs» tail; empty when nothing is left. */
  name: string
  npmName: string | null
  repo: { owner: string; name: string } | null
  npmUrl: string
  githubUrl: string
}

/** GitHub sections that look like «owner/repo» but are not repositories. Same list as GITHUB_SERVICE in extension/popup.js. */
const GITHUB_SERVICE = new Set(['orgs', 'features', 'settings', 'topics', 'marketplace'])

/** Splits a page into what its URL says for sure (npm package, GitHub repo) and the cleaned title. */
export function parseLibraryPage(url: string, title: string): LibraryPage {
  // Old popups send the raw tab title. Only known site tails go: «Day.js — дати» typed by hand stays as is.
  const name = title
    .replace(/^GitHub\s+-\s+[^/\s]+\/([^:\s]+).*$/i, '$1')
    .replace(/^[^/\s]+\/([^:\s]+):\s.*\s·\s*GitHub$/i, '$1')
    .replace(/\s+[-–—|·]\s+(?:npm|GitHub|Docs|Documentation|Документація)$/i, '')
    .trim()
  const none: LibraryPage = { name, npmName: null, repo: null, npmUrl: '', githubUrl: '' }
  let u: URL
  try {
    u = new URL(url)
  } catch {
    return none
  }
  const host = u.hostname.replace(/^www\./, '')
  if (host === 'npmjs.com' || host.endsWith('.npmjs.com')) {
    const m = u.pathname.match(/^\/package\/((?:@[^/]+\/)?[^/]+)/)
    if (m)
      return {
        ...none,
        npmName: decodeURIComponent(m[1]),
        npmUrl: `https://www.npmjs.com/package/${m[1]}`
      }
  } else if (host === 'github.com') {
    const m = u.pathname.match(/^\/([^/]+)\/([^/]+)/)
    if (m && !GITHUB_SERVICE.has(m[1]))
      return {
        ...none,
        repo: { owner: m[1], name: m[2] },
        githubUrl: `https://github.com/${m[1]}/${m[2]}`
      }
  }
  return none
}

/**
 * The library already saved for this page: the same npm package or GitHub repository, or — a documentation page —
 * the same address (linkKey: http/https, «www.», a trailing slash are the same page).
 */
export function savedLibrary<T extends { npmUrl: string; githubUrl: string; docsUrl: string }>(
  saved: T[],
  url: string,
  title: string
): T | null {
  const page = parseLibraryPage(url, title)
  const [field, address] = page.npmUrl
    ? (['npmUrl', page.npmUrl] as const)
    : page.githubUrl
      ? (['githubUrl', page.githubUrl] as const)
      : (['docsUrl', url] as const)
  const key = linkKey(address)
  return key ? (saved.find((l) => l[field] && linkKey(l[field]) === key) ?? null) : null
}

/** «owner/repo» (lower case) from any package.json `repository` form: git+https, git@, github:, shorthand. */
function repoSlug(repository: unknown): string | null {
  const raw =
    typeof repository === 'string' ? repository : (repository as { url?: unknown } | null)?.url
  if (typeof raw !== 'string') return null
  const m = raw.match(/(?:github\.com[/:]|github:|^)([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[/#?]|$)/i)
  return m ? `${m[1]}/${m[2]}`.toLowerCase() : null
}

type LibraryFields = {
  name: string
  npmUrl: string
  githubUrl: string
  docsUrl: string
  installCmd: string
  purpose: string
}

/**
 * npm / GitHub page → library fields, with the description from the npm registry.
 * A GitHub repo only takes an npm package whose `repository` points back to it: «shadcn-ui/ui» is not the «ui» package.
 * Other sites are documentation pages: their address becomes `docsUrl` and npm is not asked.
 */
export async function libraryFrom(
  url: string,
  title: string,
  fetchFn: (url: string, init: RequestInit) => Promise<Response> = net.fetch
): Promise<LibraryFields> {
  const page = parseLibraryPage(url, title)
  const lookup = page.npmName ?? page.repo?.name ?? null
  const result: LibraryFields = {
    name: clip(page.name || lookup || hostOf(url) || 'Без назви', MAX.name),
    npmUrl: page.npmUrl,
    githubUrl: page.githubUrl,
    docsUrl: lookup ? '' : url,
    installCmd: page.npmName ? `npm i ${page.npmName}` : '',
    purpose: ''
  }
  if (!lookup) return result
  try {
    // /latest is the newest package.json; the abbreviated document has no description.
    const r = await fetchFn(
      `https://registry.npmjs.org/${encodeURIComponent(lookup).replace(/^%40/, '@')}/latest`,
      { signal: AbortSignal.timeout(4000) }
    )
    if (!r.ok) return result
    const j = (await r.json()) as { description?: unknown; repository?: unknown }
    const slug = repoSlug(j.repository)
    if (page.repo && slug !== `${page.repo.owner}/${page.repo.name}`.toLowerCase()) return result
    // npm descriptions have no length limit; the library field does.
    result.purpose = clip(
      typeof j.description === 'string' ? j.description.trim() : '',
      PURPOSE_MAX
    )
    result.npmUrl ||= `https://www.npmjs.com/package/${lookup}`
    result.installCmd ||= `npm i ${lookup}`
    if (!result.githubUrl && slug) result.githubUrl = `https://github.com/${slug}`
  } catch (e) {
    // Offline, slow registry or not a package: the library is saved without a description.
    log.warn('[capture] npm registry', e)
  }
  return result
}
