/**
 * A chat message → what to create. Pure: no Electron, no Api, so every rule is unit-tested.
 *
 * - «н:» / «n:» → note, «ід:» / «idea:» → idea, «код:» / «code:» → snippet (any case, a space after the colon or not);
 * - otherwise a message with a web link → bookmark (the rest of the text is its note);
 * - anything else → idea.
 * Long texts are clipped at the field's limit (the tail goes), never refused.
 */
import { fieldMax, MAX } from '@shared/domain/limits'
import { bookmarkInputSchema } from '@shared/domain/bookmarks'
import { ideaInputSchema } from '@shared/domain/ideas'
import { noteInputSchema } from '@shared/domain/notes'
import {
  snippetInputSchema,
  SNIPPET_LANGUAGES,
  type SnippetLanguage
} from '@shared/domain/snippets'
import { normalizeLinkUrl } from '@shared/url'

export type TelegramIntent =
  | { kind: 'bookmark'; url: string; notes: string }
  | { kind: 'idea'; title: string; body: string }
  | { kind: 'note'; title: string; body: string }
  | { kind: 'snippet'; title: string; code: string; language: SnippetLanguage }
  | { kind: 'empty'; prefix: string }

export const TEXT_LIMITS = {
  title: MAX.title,
  bookmarkNotes: fieldMax(bookmarkInputSchema.shape.notes),
  ideaBody: fieldMax(ideaInputSchema.shape.body),
  noteBody: fieldMax(noteInputSchema.shape.body),
  code: fieldMax(snippetInputSchema.shape.code)
}

const PREFIX = /^(н|n|ід|idea|код|code)\s*:\s*/iu
const PREFIX_KIND: Record<string, 'note' | 'idea' | 'snippet'> = {
  н: 'note',
  n: 'note',
  ід: 'idea',
  idea: 'idea',
  код: 'snippet',
  code: 'snippet'
}

const clip = (text: string, max: number): string => (text.length > max ? text.slice(0, max) : text)

/**
 * Title = the first line, the rest — the body. A first line longer than a title is clipped there, and the body
 * keeps the whole text: nothing the person wrote is lost.
 */
export function splitTitle(text: string, bodyMax: number): { title: string; body: string } {
  const lines = text.trim().split(/\r?\n/)
  const first = lines[0].trim()
  const rest = lines.slice(1).join('\n').trim()
  if (first.length <= TEXT_LIMITS.title) return { title: first, body: clip(rest, bodyMax) }
  return {
    title: `${first.slice(0, TEXT_LIMITS.title - 1).trimEnd()}…`,
    body: clip(text.trim(), bodyMax)
  }
}

/** «```ts … ```» around the code: the fence goes, a language Vault knows is kept. */
function unfence(code: string): { code: string; language: SnippetLanguage } {
  const m = /^```([\w+-]*)[ \t]*\r?\n([\s\S]*?)\r?\n?```\s*$/.exec(code.trim())
  if (!m) return { code, language: 'text' }
  const alias: Record<string, string> = {
    ts: 'typescript',
    js: 'javascript',
    sh: 'bash',
    md: 'markdown'
  }
  const lang = (alias[m[1].toLowerCase()] ?? m[1].toLowerCase()) as SnippetLanguage
  return { code: m[2], language: SNIPPET_LANGUAGES.includes(lang) ? lang : 'text' }
}

function snippetOf(text: string): TelegramIntent {
  const lines = text.trim().split(/\r?\n/)
  const first = lines[0].trim()
  const rest = lines.slice(1).join('\n')
  // One line is both the name and the code; a first line that opens a fence is code, not a name.
  const fenced = first.startsWith('```')
  const { code, language } = unfence(fenced || !rest.trim() ? text.trim() : rest)
  const titleSource = fenced ? code.trim().split(/\r?\n/)[0] || 'Код з Telegram' : first
  return {
    kind: 'snippet',
    title: clip(titleSource.trim(), TEXT_LIMITS.title) || 'Код з Telegram',
    code: clip(code.replace(/^(?:[ \t]*\r?\n)+/, '').trimEnd(), TEXT_LIMITS.code),
    language
  }
}

/** Characters that end a sentence, not a link: «див. https://x.dev/a.» keeps «https://x.dev/a». */
const TRAILING = /[)\].,!?;:»"'…]+$/

/** The first web link of the text and where it stood; a message of one bare «github.com/x» counts too. */
export function findLink(text: string): { url: string; raw: string } | null {
  const scheme = /https?:\/\/[^\s<>]+/i.exec(text)
  if (scheme) {
    let raw = scheme[0]
    // «(https://x.dev/a)»: a closing bracket without its pair is punctuation.
    while (TRAILING.test(raw) && !(raw.endsWith(')') && raw.includes('(')))
      raw = raw.replace(/.$/, '')
    const url = normalizeLinkUrl(raw)
    return url ? { url, raw } : null
  }
  const whole = text.trim()
  if (
    /\s/.test(whole) ||
    !/^[\p{L}\p{N}_-]+(\.[\p{L}\p{N}_-]+)*\.\p{L}{2,}(?:[/?#]\S*)?$/u.test(whole)
  )
    return null
  const url = normalizeLinkUrl(whole)
  return url ? { url, raw: whole } : null
}

export function parseText(input: string): TelegramIntent {
  const text = input.trim()
  const prefix = PREFIX.exec(text)
  if (prefix) {
    const kind = PREFIX_KIND[prefix[1].toLowerCase()]
    const rest = text.slice(prefix[0].length).trim()
    if (!rest) return { kind: 'empty', prefix: prefix[1].toLowerCase() }
    if (kind === 'snippet') return snippetOf(rest)
    const { title, body } = splitTitle(
      rest,
      kind === 'note' ? TEXT_LIMITS.noteBody : TEXT_LIMITS.ideaBody
    )
    return { kind, title, body }
  }
  const link = findLink(text)
  if (link) {
    const notes = text
      .replace(link.raw, '')
      .replace(/[ \t]+\n/g, '\n')
      .trim()
    return { kind: 'bookmark', url: link.url, notes: clip(notes, TEXT_LIMITS.bookmarkNotes) }
  }
  return { kind: 'idea', ...splitTitle(text, TEXT_LIMITS.ideaBody) }
}
