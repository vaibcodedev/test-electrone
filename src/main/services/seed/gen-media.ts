/**
 * Generated sections for «Усі стани» and «Багато»: components, the gallery (pictures made in code) and moodboards.
 */
import { COMPONENT_LANGUAGES, PREVIEW_BACKGROUNDS } from '@shared/domain/components'
import { DESIGN_KINDS } from '@shared/domain/designs'
import type { SeedContext, SeedStep } from './types'
import { countOf, cycle, fillOf, phrase, textOf, titleOf } from './vary'
import { tagsFor } from './gen-workspace'

const TSX = (i: number): string => `export default function Demo() {
  return (
    <div className="flex items-center gap-3 rounded-2xl border p-4">
      <span className="size-8 rounded-full bg-lime-300" />
      <p className="font-medium">Компонент ${i + 1}</p>
    </div>
  )
}`

async function components(ctx: SeedContext): Promise<void> {
  const { api, add } = ctx
  const n = countOf(ctx, 'side', COMPONENT_LANGUAGES.length * 2)
  for (let i = 0; i < n; i++) {
    const bare = fillOf(ctx, i) === 'bare'
    const language = cycle(COMPONENT_LANGUAGES, i)
    const c = await add(
      api.components.create({
        title: titleOf(ctx, i, `Компонент: ${phrase(i)}`),
        ...(bare
          ? {}
          : {
              language,
              previewBg: cycle(PREVIEW_BACKGROUNDS, i),
              description: textOf(ctx, i, ctx.max.note),
              code: language === 'html' ? `<button class="btn">Кнопка ${i + 1}</button>` : TSX(i),
              // A component that fails to compile: the preview shows its error.
              ...(i === 4 ? { code: 'export default function Broken( {' } : {}),
              tagIds: tagsFor(ctx, i)
            })
      })
    )
    ctx.put('component', c)
  }
}

async function gallery(ctx: SeedContext): Promise<void> {
  const { api, add } = ctx
  const n = countOf(ctx, 'side', DESIGN_KINDS.length * 2)
  const designs: string[] = []
  for (let i = 0; i < n; i++) {
    const bare = fillOf(ctx, i) === 'bare'
    // Wide, tall (a long screenshot) and small pictures.
    const [w, h] = cycle(
      [
        [480, 320],
        [320, 900],
        [160, 120],
        [640, 360]
      ],
      i
    )
    const d = await add(
      api.designs.importImage({
        source: {
          kind: 'bytes',
          name: `mock-${i + 1}.png`,
          mime: 'image/png',
          data: ctx.png(i, w, h)
        },
        input: bare
          ? {}
          : {
              title: titleOf(ctx, i, `Макет: ${phrase(i)}`),
              kind: cycle(DESIGN_KINDS, i),
              sourceUrl: i % 2 ? `https://example.com/design/${i + 1}` : '',
              notes: textOf(ctx, i, ctx.max.note),
              colors: [cycle(ctx.palette, i), cycle(ctx.palette, i + 3)],
              tagIds: tagsFor(ctx, i)
            }
      })
    )
    designs.push(d.id)
    ctx.put('design', d)
    if (i % 8 === 1) await api.pins.toggle({ ref: { type: 'design', id: d.id }, kind: 'favorite' })
  }
  // Moodboards: empty, one design, a few, and one with every design.
  const nBoards = countOf(ctx, 'side', 4)
  for (let i = 0; i < nBoards; i++) {
    const mb = await add(
      api.moodboards.create({
        title: titleOf(ctx, i, `Добірка: ${phrase(i)}`),
        description: textOf(ctx, i, ctx.max.note)
      })
    )
    ctx.put('moodboard', mb)
    const picked =
      i === 0 ? designs : designs.slice(i % designs.length, (i % designs.length) + (i % 4))
    if (picked.length) await api.moodboards.addDesigns({ moodboardId: mb.id, designIds: picked })
    if (i < 2) await api.pins.toggle({ ref: { type: 'moodboard', id: mb.id }, kind: 'favorite' })
  }
}

export const MEDIA_STEPS: readonly SeedStep[] = [
  { label: 'Компоненти', run: components },
  { label: 'Галерея й добірки', run: gallery }
]
