/**
 * Generated sections for «Усі стани» and «Багато», across the record types: links, mentions, attachments,
 * «Обране», the trash and «Локальні проєкти». Runs last: it uses what the other sections made.
 */
import { mkdirSync, rmSync, writeFileSync } from 'fs'
import { join } from 'path'
import type { EntityType } from '@shared/entity-types'
import type { SeedContext, SeedStep } from './types'
import { countOf, cycle, phrase } from './vary'

/** Types the other sections remember (ctx.put) that can be linked, pinned and trashed. */
const TYPES: EntityType[] = [
  'idea',
  'note',
  'snippet',
  'bookmark',
  'library',
  'problem',
  'claude',
  'word',
  'event',
  'client',
  'project',
  'proposal',
  'application',
  'company',
  'question',
  'component',
  'design',
  'case',
  'template',
  'redflag'
]

const refsOf = (ctx: SeedContext): { type: EntityType; id: string }[] =>
  TYPES.flatMap((type) => ctx.ids(type).map((id) => ({ type, id })))

async function connections(ctx: SeedContext): Promise<void> {
  const { api, add } = ctx
  const [idea] = ctx.ids('idea')
  if (!idea) return
  const refs = refsOf(ctx).filter((r) => r.id !== idea)
  const k = countOf(ctx, 'nested', 6)
  // One idea linked to many records of different types (the «Зв’язки» column folds them).
  for (let i = 0; i < Math.min(k, refs.length); i++) {
    const to = refs[(i * 7) % refs.length]
    await add(api.links.create({ fromType: 'idea', fromId: idea, toType: to.type, toId: to.id }))
  }
  // Mentions: notes that link to the idea in their text («Згадки»).
  const title = (await api.ideas.get(idea))?.title ?? 'Ідея'
  for (let i = 0; i < Math.min(k, 40); i++)
    await add(
      api.notes.create({
        title: `Згадка ${i + 1}: ${phrase(i)}`,
        body: `Див. [${title.slice(0, 60)}](vault:idea/${idea}) — ${phrase(i + 1)}.`
      })
    )
  // Attachments on one note: pictures of different sizes.
  const [note] = ctx.ids('note')
  if (note)
    for (let i = 0; i < k; i++)
      await add(
        api.files.add({
          ref: { type: 'note', id: note },
          source: {
            kind: 'bytes',
            name:
              i % 5 === 4
                ? `${'дуже-довга-назва-файлу-'.repeat(4)}${i}.png`
                : `вкладення-${i + 1}.png`,
            mime: 'image/png',
            data: ctx.png(i + 7, 200 + (i % 3) * 200, 140 + (i % 2) * 300)
          }
        })
      )
}

async function pinsAndTrash(ctx: SeedContext): Promise<void> {
  const { api } = ctx
  const refs = refsOf(ctx)
  // «Обране» on the home page: a few in `states`, a long list in `many`.
  const nFav = ctx.scale.kind === 'many' ? 40 : 6
  for (let i = 0; i < Math.min(nFav, refs.length); i++) {
    const ref = refs[(i * 11 + 3) % refs.length]
    const state = await api.pins.state(ref)
    if (!state.favorite) await api.pins.toggle({ ref, kind: 'favorite' })
  }
  // The trash: records of every type, the last ones of each list (the first ones are used by links above).
  const nTrash = countOf(ctx, 'side', TYPES.length)
  let done = 0
  for (let round = 1; done < nTrash && round < 6; round++)
    for (const type of TYPES) {
      const ids = ctx.ids(type)
      // From the middle of the generated ones: the first are linked above, the last are the long-history ones.
      const id = ids[Math.floor(ids.length / 2) + round]
      if (!id || ids.length < 4 || done >= nTrash) continue
      const ns = trashApi(ctx, type)
      if (!ns) continue
      await ns(id)
      done++
    }
}

/** The remove call of a type (each module has its own namespace). */
function trashApi(ctx: SeedContext, type: EntityType): ((id: string) => Promise<void>) | null {
  const a = ctx.api
  const map: Partial<Record<EntityType, (id: string) => Promise<void>>> = {
    idea: (id) => a.ideas.remove(id),
    note: (id) => a.notes.remove(id),
    snippet: (id) => a.snippets.remove(id),
    bookmark: (id) => a.bookmarks.remove(id),
    library: (id) => a.libraries.remove(id),
    problem: (id) => a.problems.remove(id),
    claude: (id) => a.claude.remove(id),
    word: (id) => a.english.remove(id),
    event: (id) => a.events.remove(id),
    client: (id) => a.clients.remove(id),
    project: (id) => a.projects.remove(id),
    proposal: (id) => a.proposals.remove(id),
    application: (id) => a.jobs.remove(id),
    company: (id) => a.jobs.removeCompany(id),
    question: (id) => a.jobs.removeQuestion(id),
    component: (id) => a.components.remove(id),
    design: (id) => a.designs.remove(id),
    case: (id) => a.cases.remove(id),
    template: (id) => a.templates.remove(id),
    redflag: (id) => a.redflags.remove(id)
  }
  return map[type] ?? null
}

/** «Пов’язане» of a project: notes, snippets, problems, bookmarks linked; notes that name it offered for linking. */
async function projectHub(ctx: SeedContext, id: string, name: string): Promise<void> {
  const { api, add } = ctx
  const k = countOf(ctx, 'nested', 3)
  const refs = (['note', 'snippet', 'problem', 'bookmark'] as const).flatMap((type) =>
    ctx
      .ids(type)
      .slice(0, k)
      .map((rid) => ({ type, id: rid }))
  )
  if (refs.length) await add(api.devProjects.linkMany({ projectId: id, refs: refs.slice(0, 100) }))
  for (let n = 0; n < Math.min(k, 5); n++)
    await add(
      api.notes.create({ title: `${name}: ${phrase(n)}`, body: `Про ${name} — ${phrase(n + 2)}.` })
    )
}

/** «Локальні проєкти»: small folders inside the test data (a package.json with harmless scripts), one missing. */
async function devProjects(ctx: SeedContext): Promise<void> {
  const { api, add } = ctx
  const n = countOf(ctx, 'side', 3)
  for (let i = 0; i < n; i++) {
    const name = `demo-project-${i + 1}`
    const dir = join(ctx.workDir, name)
    {
      mkdirSync(dir, { recursive: true })
      const scripts =
        i % 3 === 2
          ? {}
          : { dev: 'node -e "console.log(\'dev\')"', build: 'node -e "console.log(\'build\')"' }
      writeFileSync(
        join(dir, 'package.json'),
        JSON.stringify({ name, private: true, scripts }, null, 2)
      )
    }
    const project = await add(
      api.devProjects.create({
        name: cycle(['Сайт клієнта', 'Бот', 'Пет-проєкт', 'Бібліотека'], i) + ` ${i + 1}`,
        path: dir,
        notes: i % 2 ? 'Демо-папка в тестових даних' : '',
        favorite: i % 4 === 0
      })
    )
    // The first project is the centre of its work: records of each kind linked, a few more only name it.
    if (i === 0) await projectHub(ctx, project.id, project.name)
    // A project whose folder was moved away: «Папку не знайдено» on its row.
    if (i === 1) rmSync(dir, { recursive: true, force: true })
  }
}

export const RECORD_STEPS: readonly SeedStep[] = [
  { label: 'Зв’язки, згадки, вкладення', run: connections },
  { label: 'Обране й кошик', run: pinsAndTrash },
  { label: 'Локальні проєкти', run: devProjects }
]
