import type { ReactElement } from 'react'
import { EyeOff } from 'lucide-react'
import type { EntityRef } from '@shared/domain/common'
import type { LinkSuggestion } from '@shared/domain/dev-hub'
import { refKey } from '@shared/wikilinks'
import { useFold } from '@/hooks/ui/use-fold'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { SectionLabel } from '@/components/common/data/section-label'
import { FoldButton } from '@/components/common/data/fold-button'
import { IconAction } from '@/components/common/actions/icon-action'
import { EntityRow } from '@/components/common/record/entity-link'

/**
 * «Згадують «назву»»: records whose title or text names the project and that are not tied to it. Each can be linked
 * on its own, all at once, or hidden (until a new mention appears). Nothing is linked without a click.
 */
export function MentionSuggestions({
  name,
  items,
  linking,
  onLink,
  onLinkAll,
  onHide
}: {
  name: string
  items: LinkSuggestion[]
  linking: boolean
  onLink: (ref: EntityRef) => void
  onLinkAll: () => void
  onHide: () => void
}): ReactElement | null {
  const fold = useFold(items)
  if (!items.length) return null
  return (
    <section className="flex flex-col gap-2" data-mention-suggestions>
      <SectionLabel
        action={
          <div className="flex items-center gap-1">
            <Button size="xs" variant="outline" disabled={linking} onClick={onLinkAll}>
              {linking && <Spinner />} Зв’язати всі
            </Button>
            <IconAction label="Сховати підказки" onClick={onHide}>
              <EyeOff />
            </IconAction>
          </div>
        }
      >
        Згадують «{name}»
      </SectionLabel>
      <div className="-mx-2.5 -mt-2 flex flex-col">
        {fold.shown.map((s) => (
          <EntityRow
            key={refKey(s)}
            item={s}
            trailing={
              <Button
                size="xs"
                variant="outline"
                disabled={linking}
                onClick={(e) => {
                  e.stopPropagation()
                  onLink({ type: s.type, id: s.id })
                }}
              >
                Зв’язати
              </Button>
            }
          />
        ))}
      </div>
      <FoldButton fold={fold} />
    </section>
  )
}
