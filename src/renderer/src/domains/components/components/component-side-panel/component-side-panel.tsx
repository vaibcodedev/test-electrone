import type { ReactElement } from 'react'
import type { ComponentPatch, UiComponent } from '@shared/domain/components'
import { useAutosave } from '@/hooks/form/use-autosave'
import { Field } from '@/components/common/form/field'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { EntityAside } from '@/components/common/record/entity-aside'
import { SectionLabel } from '@/components/common/data/section-label'
import { LinkInput } from '@/components/common/form/link-input'
import { Textarea } from '@/components/ui/textarea'
import { Card } from '@/components/ui/card'
import { ShowMore } from '@/components/common/data/show-more'
import { LIMITS } from '../../model/constants'
import { CoverField } from '../cover-field'

/** Description, source link, cover, tags and links. */
export function ComponentSidePanel({
  item,
  save
}: {
  item: UiComponent
  save: (patch: ComponentPatch) => void
}): ReactElement {
  const readOnly = useReadOnly()
  const [description, setDescription] = useAutosave(item.description, (description) =>
    save({ description })
  )
  return (
    <Card className="w-70 shrink-0 gap-6 overflow-y-auto px-4 py-4 @max-3xl:w-full @max-3xl:overflow-visible">
      {/* Reading: plain text — a read-only textarea kept its own scrollbar inside the scrolling column.
          A long one folds, so «Джерело», tags and links stay within reach. */}
      {readOnly ? (
        description.trim() ? (
          <section className="flex flex-col gap-2">
            <SectionLabel>Опис</SectionLabel>
            <ShowMore
              enabled={description.length > 600 || description.split('\n').length > 8}
              // The text starts at its capitals (trim-cap); the fold clips from 8px above it.
              collapsedClass="-mt-2 line-clamp-8 pt-2"
            >
              <p className="trim-cap text-body leading-relaxed whitespace-pre-wrap text-muted-foreground wrap-anywhere">
                {description}
              </p>
            </ShowMore>
          </section>
        ) : null
      ) : (
        <Field label="Опис" count={{ length: description.length, max: LIMITS.description }}>
          <Textarea
            value={description}
            maxLength={LIMITS.description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Де використовується, які пропси"
            className="min-h-20 bg-card"
          />
        </Field>
      )}
      <LinkInput
        label="Джерело"
        value={item.sourceUrl}
        onSave={(sourceUrl) => save({ sourceUrl })}
        maxLength={LIMITS.sourceUrl}
        openLabel="Відкрити джерело"
      />
      <CoverField item={item} />
      <EntityAside
        entity={{ type: 'component', id: item.id }}
        tags={item.tags}
        onTagsChange={(tagIds) => save({ tagIds })}
        createdAt={item.createdAt}
        updatedAt={item.updatedAt}
        files={false}
      />
    </Card>
  )
}
