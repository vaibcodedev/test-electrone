/**
 * Generated sections for «Усі стани» and «Багато»: ШІ-база, сніпети, бібліотеки, проблеми, закладки, англійська.
 * Every kind / language / status in turn; links point at example.com (reserved, and site reading is off while
 * the set is written).
 */
import { BOOKMARK_KINDS, BOOKMARK_STATUSES } from '@shared/domain/bookmarks'
import { CLAUDE_KINDS } from '@shared/domain/claude'
import { ENTRY_KINDS } from '@shared/domain/english'
import { LIBRARY_STATUSES } from '@shared/domain/libraries'
import { SNIPPET_LANGUAGES } from '@shared/domain/snippets'
import { tagsFor } from './gen-workspace'
import type { SeedContext, SeedStep } from './types'
import { countOf, cycle, fillOf, phrase, plainOf, textOf, titleOf } from './vary'

const url = (path: string, i: number): string => `https://example.com/${path}/${i + 1}`

async function code(ctx: SeedContext): Promise<void> {
  const { api, add } = ctx
  const n = countOf(ctx, 'list', SNIPPET_LANGUAGES.length)
  for (let i = 0; i < n; i++) {
    const bare = fillOf(ctx, i) === 'bare'
    const s = await add(
      api.snippets.create({
        title: titleOf(ctx, i, `Сніпет: ${phrase(i)}`),
        ...(bare
          ? {}
          : {
              language: cycle(SNIPPET_LANGUAGES, i),
              description: plainOf(ctx, i + 1, ctx.max.short),
              code: `// ${phrase(i)}\nexport const value${i} = ${i}\n`.repeat(1 + (i % 6)),
              tagIds: tagsFor(ctx, i)
            })
      })
    )
    ctx.put('snippet', s)
    if (i % 10 === 2) await api.pins.toggle({ ref: { type: 'snippet', id: s.id }, kind: 'pin' })
  }
  const nClaude = countOf(ctx, 'list', CLAUDE_KINDS.length * 2)
  for (let i = 0; i < nClaude; i++)
    ctx.put(
      'claude',
      await add(
        api.claude.create({
          kind: cycle(CLAUDE_KINDS, i),
          title: titleOf(ctx, i, `ШІ: ${phrase(i)}`),
          summary: fillOf(ctx, i) === 'bare' ? '' : `Коротко: ${phrase(i + 2)}`,
          content: textOf(ctx, i, ctx.max.document),
          ...(i % 3 === 0 ? { url: url('ai', i) } : {}),
          works: i % 2 === 0
        })
      )
    )
  const nProblems = countOf(ctx, 'list', 6)
  for (let i = 0; i < nProblems; i++)
    ctx.put(
      'problem',
      await add(
        api.problems.create({
          title: titleOf(ctx, i, `Проблема: ${phrase(i)}`),
          errorText:
            fillOf(ctx, i) === 'bare' ? '' : `TypeError: cannot read 'x' of undefined (${i})`,
          cause: textOf(ctx, i + 1, ctx.max.short),
          solution: textOf(ctx, i, ctx.max.article),
          context: cycle(['', 'Electron', 'React', 'SQLite'], i),
          resolved: i % 3 !== 0
        })
      )
    )
}

async function libraries(ctx: SeedContext): Promise<void> {
  const { api, add } = ctx
  const n = countOf(ctx, 'list', LIBRARY_STATUSES.length * 2)
  for (let i = 0; i < n; i++) {
    const bare = fillOf(ctx, i) === 'bare'
    const name = `${cycle(['react', 'zod', 'motion', 'drizzle', 'vite', 'tanstack'], i)}-lib-${i + 1}`
    ctx.put(
      'library',
      await add(
        api.libraries.create({
          name: fillOf(ctx, i) === 'long' ? titleOf(ctx, i, name, ctx.max.name) : name,
          ...(bare
            ? {}
            : {
                purpose: `Для чого: ${phrase(i)}`,
                notes: textOf(ctx, i, ctx.max.note),
                npmUrl: url('npm', i),
                githubUrl: i % 2 ? url('github', i) : '',
                installCmd: `npm i ${name}`,
                status: cycle(LIBRARY_STATUSES, i),
                tagIds: tagsFor(ctx, i)
              })
        })
      )
    )
  }
}

async function bookmarks(ctx: SeedContext): Promise<void> {
  const { api, add } = ctx
  const n = countOf(ctx, 'list', BOOKMARK_KINDS.length * 2)
  for (let i = 0; i < n; i++) {
    const bare = fillOf(ctx, i) === 'bare'
    const reading = i % 2 === 0
    const status = cycle(BOOKMARK_STATUSES, i >> 1)
    const b = await add(
      api.bookmarks.create({
        title: titleOf(ctx, i, `Закладка: ${phrase(i)}`),
        ...(bare
          ? {}
          : {
              url: url('read', i),
              kind: cycle(BOOKMARK_KINDS, i),
              description: plainOf(ctx, i + 1, ctx.max.short),
              reading,
              status,
              progress:
                status === 'done' ? 100 : status === 'in_progress' ? 10 + ((i * 17) % 80) : 0,
              rating: reading ? i % 6 : 0,
              notes: textOf(ctx, i, ctx.max.note),
              tagIds: tagsFor(ctx, i)
            })
      })
    )
    ctx.put('bookmark', b)
    // Tiles with a preview picture and without.
    if (!bare && i % 3 === 0)
      await api.bookmarks.setImage({
        id: b.id,
        source: {
          kind: 'bytes',
          name: `preview-${i}.png`,
          mime: 'image/png',
          data: ctx.png(i, 320, 180)
        }
      })
  }
}

async function english(ctx: SeedContext): Promise<void> {
  const { api, add } = ctx
  const n = countOf(ctx, 'list', ENTRY_KINDS.length * 3)
  const terms = [
    'deploy',
    'rollback',
    'edge case',
    'to ship',
    'bottleneck',
    'tradeoff',
    'flaky',
    'legacy'
  ]
  for (let i = 0; i < n; i++) {
    const bare = fillOf(ctx, i) === 'bare'
    const word = await add(
      api.english.create({
        term:
          fillOf(ctx, i) === 'long'
            ? titleOf(ctx, i, cycle(terms, i), 290)
            : `${cycle(terms, i)} ${i + 1}`,
        ...(bare
          ? {}
          : {
              kind: cycle(ENTRY_KINDS, i),
              translation: `переклад ${i + 1}`,
              transcription: i % 2 ? '[dɪˈplɔɪ]' : '',
              example: i % 3 ? `We had to ${cycle(terms, i)} it again.` : '',
              exampleTranslation: i % 3 ? 'Довелося зробити це знову.' : '',
              notes: textOf(ctx, i, ctx.max.short)
            })
      })
    )
    ctx.put('word', word)
    // Stages: new (no reviews), learning, review, mastered — by answering a few times.
    const reviews = i % 4
    for (let r = 0; r < reviews; r++)
      await api.english.review({ id: word.id, grade: r === 0 && i % 8 === 1 ? 0 : 3 })
    // Studied on the 12 days before today (every day: a streak), a few today: «Сьогодні» shows a part of the daily goal.
    if (reviews && i % 16 !== 3)
      ctx.backdate?.('wordReviewed', word.id, ctx.at(-1 - (Math.floor(i / 4) % 12), 10))
    // Half of the reviewed ones are due again: «Повторити» has a queue.
    if (reviews && i % 2 === 0) ctx.backdate?.('wordDue', word.id, ctx.at(-1 - (i % 5), 9))
  }
}

export const KNOWLEDGE_STEPS: readonly SeedStep[] = [
  { label: 'Сніпети, ШІ-база, проблеми', run: code },
  { label: 'Бібліотеки', run: libraries },
  { label: 'Закладки', run: bookmarks },
  { label: 'Англійська', run: english }
]
