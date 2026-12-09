/** Reading the model's reply: the actions block, citations, the chat title. */

import { aiActionSchema, type AiAction } from '@shared/domain/ai-actions'
import type { AiSource } from '@shared/domain/ai-chat'
import { wikiLink } from '@shared/wikilinks'

export const ACTIONS_MAX = 5

/* ───────────── Reading the answer ───────────── */

const FENCE = /```vault-actions[^\n]*\n([\s\S]*?)(?:```|$)/i

const JSON_FENCE =
  /```(?:json)?[^\n]*\n(\s*[{[][\s\S]*?"type"\s*:\s*"(?:create_|append_text|add_tags)[\s\S]*?)```\s*$/i

function actionList(json: string): unknown[] | null {
  try {
    const data = JSON.parse(json.trim()) as unknown
    if (Array.isArray(data)) return data
    if (data && typeof data === 'object') {
      const list = (data as { actions?: unknown }).actions
      if (Array.isArray(list)) return list
      if ('type' in data) return [data]
    }
  } catch {
    /* not JSON: no actions */
  }
  return null
}

/**
 * The answer → text to show + valid actions + how many were dropped. Reasoning in <think> goes, the action
 * block is cut out of the text (a plain ```json block at the very end counts too: some models ignore the name).
 * An image the model put in (`![](https://…)`) becomes a link named «Зображення «…»»: loading it would tell a stranger's
 * server that the answer was read — and a record text in the context could have asked for exactly that. The chat shows
 * it as any web link of a model (`Markdown untrusted`): it opens only after a confirmation with the whole address.
 */
export function parseChatReply(reply: string): {
  text: string
  actions: AiAction[]
  skipped: number
} {
  let text = reply
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(
      /!\[([^\]\n]*)\]\(([^)\s]+)[^)]*\)/g,
      (_, alt: string, url: string) =>
        `[${alt.trim() ? `Зображення «${alt.trim()}»` : 'Зображення'}](${url})`
    )
    .trim()
  let raw: unknown[] = []
  const m = FENCE.exec(text) ?? JSON_FENCE.exec(text)
  if (m) {
    const list = actionList(m[1])
    if (list) {
      raw = list
      text = (text.slice(0, m.index) + text.slice(m.index + m[0].length)).trim()
    }
  }
  const actions: AiAction[] = []
  let skipped = 0
  for (const item of raw) {
    const parsed = aiActionSchema.safeParse(item)
    if (parsed.success && actions.length < ACTIONS_MAX) actions.push(parsed.data)
    else skipped++
  }
  return { text, actions, skipped }
}

/**
 * [1], [1, 2] and [1][2] in the answer → links to the records (`vault:` links: they open the record and show its
 * current title). Numbers that aren't sources and anything inside code stay as written.
 */
export function linkCitations(
  text: string,
  sources: AiSource[]
): { text: string; sources: AiSource[] } {
  if (!sources.length) return { text, sources }
  const byN = new Map(sources.map((s) => [s.n, s]))
  const cited = new Set<number>()
  const link = (group: string, whole: string): string => {
    const ns = group.split(/\s*,\s*/).map(Number)
    if (!ns.every((n) => byN.has(n))) return whole
    return ns
      .map((n) => {
        cited.add(n)
        const s = byN.get(n)!
        return wikiLink(s.ref, s.title)
      })
      .join(', ')
  }
  // Odd parts are code (``` blocks and `inline`): left alone.
  const parts = text.split(/(```[\s\S]*?```|`[^`\n]*`)/g)
  const out = parts
    .map((part, i) =>
      i % 2
        ? part
        : part.replace(/\[(\d{1,2}(?:\s*,\s*\d{1,2})*)\](?!\()/g, (whole, group: string) =>
            link(group, whole)
          )
    )
    .join('')
  return { text: out, sources: sources.map((s) => ({ ...s, cited: cited.has(s.n) })) }
}

export const CHAT_TITLE_MAX = 48

/**
 * Chat title from its first question: its first sentence on one line, without the trailing «:», «?» or «…»,
 * cut at a word to at most CHAT_TITLE_MAX characters («Додай ідею: кешувати запити» → «Додай ідею»).
 */
export function chatTitle(question: string): string {
  const firstLine = question.split('\n').find((l) => l.trim()) ?? ''
  const sentence = (firstLine.match(/^.*?[.!?:](?=\s|$)/)?.[0] ?? firstLine).replace(/\s+/g, ' ')
  const clean = (s: string): string => s.replace(/[\s.,:;!?…—-]+$/u, '').trim()
  let title = clean(sentence)
  if (title.length > CHAT_TITLE_MAX) {
    const cut = title.slice(0, CHAT_TITLE_MAX)
    const space = cut.lastIndexOf(' ')
    title = `${clean(space > CHAT_TITLE_MAX / 2 ? cut.slice(0, space) : cut)}…`
  }
  return title || 'Новий чат'
}
