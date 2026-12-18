import type { ReactElement, RefObject } from 'react'
import { toast } from 'sonner'
import {
  DESIGN_KINDS,
  type Design,
  type DesignKind,
  type DesignPatch
} from '@shared/domain/designs'
import { useApiMutation } from '@/api/query'
import { api } from '@/api/client'
import { reportError } from '@/api/errors'
import { useAutosave } from '@/hooks/form/use-autosave'
import { DetailPane } from '@/components/common/record/detail-pane'
import { EntityAside } from '@/components/common/record/entity-aside'
import { Field } from '@/components/common/form/field'
import { ChoiceChip } from '@/components/common/record/choice-chip'
import { OptionalFields } from '@/components/common/record/optional-fields'
import { PropertyRow } from '@/components/common/record/property-row'
import { LinkInput } from '@/components/common/form/link-input'
import type { DetailMode } from '@/components/common/record/detail-mode-model'
import { toastTrashed } from '@/components/common/feedback/trash-toast'
import { Textarea } from '@/components/ui/textarea'
import { AddToMoodboard } from '../../add-to-moodboard'
import { KIND_LABEL, designFileMeta } from '../../../model/labels'
import { isVideoPath } from '@/lib/platform/files'
import { DESIGN_LIMITS as LIMITS } from '../../../model/limits'
import type { DesignNav } from '../../../model/types'
import { usePaletteRecalc } from '../../../hooks/use-palette-recalc'
import { Swatches } from '../swatches'
import { DesignTitle } from '../design-title'
import { DesignNavButtons } from '../design-nav-buttons'
import { DesignPreview } from '../design-preview'

/**
 * The open design: picture, title, the kind as a chip, notes and the original link (folded while empty); the aside
 * holds tags and the palette. Saves itself (saveModel 'auto'); a new file is an explicit action («Замінити»).
 */
export function DesignEditor({
  design,
  onClose,
  modeRef,
  nav
}: {
  design: Design
  onClose: () => void
  modeRef?: RefObject<DetailMode | null>
  nav?: DesignNav
}): ReactElement {
  const [palette, recalc] = usePaletteRecalc(design)
  const update = useApiMutation('designs', 'update')
  const remove = useApiMutation('designs', 'remove', {
    onSuccess: (_r, id) => toastTrashed('Дизайн переміщено в кошик', { type: 'design', id })
  })
  const replace = useApiMutation('designs', 'replaceImage', {
    successMessage: 'Картинку замінено',
    // A new image starts without a palette (the server clears it): extract it right away, through the same
    // state as the button (no second extraction, «Не вдалося…» on failure). `d`, not `design`: the closure
    // still holds the old image path.
    onSuccess: (d) => void recalc(d)
  })
  const save = (patch: DesignPatch): void => update.mutate({ id: design.id, patch })
  const [title, setTitle] = useAutosave(design.title, (title) => save({ title }))
  const [notes, setNotes] = useAutosave(design.notes, (notes) => save({ notes }))
  const video = !!design.imagePath && isVideoPath(design.imagePath)

  const openImage = (): void => {
    if (!design.imagePath) return
    api.files.openPath(design.imagePath).catch((e) => {
      reportError(e, 'designs:open')
      toast.error(video ? 'Не вдалося відкрити відео' : 'Не вдалося відкрити картинку')
    })
  }

  return (
    <DetailPane
      entity={{ type: 'design', id: design.id }}
      modeRef={modeRef}
      // The dialog is the frame: no second border, shadow or slide-in of a side pane.
      className="animate-none rounded-none border-0 shadow-none"
      onClose={onClose}
      onDelete={() => remove.mutate(design.id)}
      // Always editable (saveModel 'auto'): the fields themselves say what is empty.
      emptyHint={false}
      headerExtra={
        <>
          {nav && <DesignNavButtons nav={nav} />}
          <AddToMoodboard designId={design.id} />
        </>
      }
      aside={
        <EntityAside
          entity={{ type: 'design', id: design.id }}
          tags={design.tags}
          onTagsChange={(tagIds) => save({ tagIds })}
          createdAt={design.createdAt}
          updatedAt={design.updatedAt}
          files={false}
        >
          {/* A video has no palette to extract. */}
          {!video && design.imagePath && (
            <Swatches colors={design.colors} state={palette} onRecalc={() => void recalc()} />
          )}
        </EntityAside>
      }
    >
      <div className="flex flex-col gap-5">
        <DesignPreview
          design={design}
          video={video}
          onOpenImage={openImage}
          onReplace={(source) => replace.mutate({ id: design.id, source })}
        />
        <div className="flex flex-col gap-1">
          <DesignTitle design={design} value={title} onChange={setTitle} />
          {designFileMeta(design) && (
            <span className="text-caption text-muted-foreground tabular-nums">
              {designFileMeta(design)}
            </span>
          )}
        </div>
        {/* Layout B: the kind as a chip under the title, the notes at full width, an empty link folded. */}
        <PropertyRow>
          <ChoiceChip<DesignKind>
            label="Тип"
            value={design.kind}
            options={DESIGN_KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] }))}
            onChange={(kind) => save({ kind })}
          />
        </PropertyRow>
        <Field label="Нотатки" count={{ length: notes.length, max: LIMITS.notes }}>
          <Textarea
            value={notes}
            maxLength={LIMITS.notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Що сподобалося, що взяти"
            className="min-h-24"
          />
        </Field>
        <OptionalFields
          fields={[
            {
              id: 'source',
              label: 'Оригінал',
              filled: !!design.sourceUrl,
              content: (
                <LinkInput
                  label="Оригінал"
                  value={design.sourceUrl}
                  onSave={(sourceUrl) => save({ sourceUrl })}
                  maxLength={LIMITS.sourceUrl}
                  openLabel="Відкрити оригінал"
                />
              )
            }
          ]}
        />
      </div>
    </DetailPane>
  )
}
