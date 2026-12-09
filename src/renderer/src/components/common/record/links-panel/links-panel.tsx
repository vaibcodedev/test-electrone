import type { ReactElement } from 'react'
import { Unlink } from 'lucide-react'
import type { EntityRef } from '@shared/domain/common'
import type { LinkedEntity } from '@shared/domain/system'
import { useApi, useApiMutation } from '@/api/query'
import { LinkPicker } from '../link-picker'
import { EntityRow } from '../entity-link'
import { useOpenEntity } from '../use-open-entity'
import { IconAction } from '@/components/common/actions/icon-action'
import { SectionLabel } from '@/components/common/data/section-label'
import { useFold } from '@/hooks/ui/use-fold'
import { FoldButton } from '@/components/common/data/fold-button'
import { useDetailMode, useReadOnly } from '../detail-mode-model'

/** One empty list for every render while loading: usePresenceList compares the array itself. */
const NO_LINKS: LinkedEntity[] = []

/** Links between any objects: idea → project → board → snippets → designs. */
export function LinksPanel({ entity }: { entity: EntityRef }): ReactElement {
  const viewMode = useReadOnly()
  const mode = useDetailMode()
  const openEntity = useOpenEntity()
  const { data: links = NO_LINKS } = useApi('links', 'list', entity)
  const remove = useApiMutation('links', 'remove')
  // Folded to five, as «Згадки» and «Файли»: a dozen links pushed a board's designs a screen down.
  const fold = useFold(links)
  return (
    <section className="flex flex-col gap-2">
      <SectionLabel action={<LinkPicker entity={entity} linked={links} />}>Зв’язки</SectionLabel>
      {/* No links: reading needs only the title and «Зв’язати» (the full hint is on its tooltip). No link to the
          guide here: leaving the page mid-edit would skip «Зберегти зміни?» (a linked row asks it first). */}
      {links.length === 0 ? (
        !viewMode && (
          <p className="text-caption text-muted-foreground">Зв’язок видно з обох записів.</p>
        )
      ) : (
        <div className="-mx-2.5 -mt-2 flex flex-col">
          {fold.shown.map((l) => (
            <div key={l.linkId}>
              <EntityRow
                item={l}
                menu={{ linkId: l.linkId }}
                onOpen={() =>
                  mode.editing && mode.confirmClose
                    ? mode.confirmClose(() => openEntity(l))
                    : openEntity(l)
                }
                trailing={
                  <IconAction
                    label="Прибрати зв’язок"
                    className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 hover:text-destructive"
                    onClick={(e) => {
                      e.stopPropagation()
                      remove.mutate(l.linkId)
                    }}
                  >
                    <Unlink />
                  </IconAction>
                }
              />
            </div>
          ))}
        </div>
      )}
      <FoldButton fold={fold} />
    </section>
  )
}
