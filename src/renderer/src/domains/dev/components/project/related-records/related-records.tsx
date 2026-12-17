import type { ReactElement, ReactNode } from 'react'
import { Unlink } from 'lucide-react'
import { ENTITY_META } from '@shared/entity-types'
import type { ProjectRelated, RelatedRecord } from '@shared/domain/dev-hub'
import { refKey } from '@shared/wikilinks'
import { SectionLabel } from '@/components/common/data/section-label'
import { IconAction } from '@/components/common/actions/icon-action'
import { EntityRow } from '@/components/common/record/entity-link'
import { groupRelated } from '../../../model/hub'

/**
 * What is tied to the project, grouped: «Дошки», «Нотатки», «Сніпети», «Проблеми», «Закладки», «Інше». A linked
 * record can be unlinked here; one tied only by the project's tag says so under its title (the tag is taken off in
 * the record or from its menu).
 */
export function RelatedRecords({
  related,
  picker,
  onUnlink
}: {
  related: ProjectRelated
  /** «Зв’язати» in the title row. */
  picker: ReactNode
  onUnlink: (linkId: string) => void
}): ReactElement {
  const groups = groupRelated(related.items)
  const tag = related.tag
  return (
    <section className="flex flex-col gap-4" data-related-records>
      <SectionLabel action={picker}>Пов’язані записи</SectionLabel>
      {groups.length === 0 ? (
        <p className="-mt-2 text-caption leading-relaxed text-muted-foreground">
          Зв’яжіть із проєктом його дошку, нотатки, сніпети, помилки й закладки — кнопкою «Зв’язати»
          {tag ? ` або міткою «${tag.name}»` : ' або міткою з назвою проєкту'}.
        </p>
      ) : (
        groups.map((g) => (
          <div key={g.label} className="flex flex-col gap-2">
            <h4 className="text-meta font-semibold text-muted-foreground">
              {g.label} · {g.items.length}
            </h4>
            <div className="-mx-2.5 -mt-2 flex flex-col">
              {g.items.map((item) => (
                <RelatedRow key={refKey(item)} item={item} tag={tag} onUnlink={onUnlink} />
              ))}
            </div>
          </div>
        ))
      )}
    </section>
  )
}

function RelatedRow({
  item,
  tag,
  onUnlink
}: {
  item: RelatedRecord
  tag: ProjectRelated['tag']
  onUnlink: (linkId: string) => void
}): ReactElement {
  const { linkId } = item
  const kind =
    item.viaTag && tag ? `${ENTITY_META[item.type].label} · мітка «${tag.name}»` : undefined
  return (
    <EntityRow
      item={item}
      kind={kind}
      menu={{
        ...(linkId ? { linkId } : {}),
        ...(item.viaTag && tag ? { tag } : {})
      }}
      trailing={
        linkId ? (
          <IconAction
            label="Прибрати зв’язок"
            className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 hover:text-destructive"
            onClick={(e) => {
              e.stopPropagation()
              onUnlink(linkId)
            }}
          >
            <Unlink />
          </IconAction>
        ) : undefined
      }
    />
  )
}
