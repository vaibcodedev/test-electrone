import { Field } from '@/components/common/form/field'
import type { ReactElement } from 'react'
import { CircleCheck } from 'lucide-react'
import type { Fix, FixPatch } from '@shared/domain/fixes'
import { useApiMutation } from '@/api/query'
import { Toggle } from '@/components/ui/toggle'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { DetailPane } from '@/components/common/record/detail-pane'
import { EntityAside } from '@/components/common/record/entity-aside'
import { EditHintText } from '@/components/common/record/detail-mode'
import { TextField } from '@/components/common/form/text-field'
import { ShowMore } from '@/components/common/data/show-more'
import { toastTrashed } from '@/components/common/feedback/trash-toast'
import { AutoCode, AutoMarkdown, AutoTitle, EditorStack } from '@/components/common/editor/autosave'
import { LIMITS } from '../../model/constants'

/**
 * Reading: a long stack trace folds, so «Причина» and the solution — what the record is opened for — stay in
 * view. A single long line with wraps counts too, hence the length check. Editing shows the whole field.
 * Not a file of its own while the editor kit lives in another domain (план.md §24, stage 4).
 */
function ErrorTextField({
  fix,
  save
}: {
  fix: Pick<Fix, 'errorText'>
  save: (patch: FixPatch) => void
}): ReactElement {
  const readOnly = useReadOnly()
  const long = fix.errorText.length > 800 || fix.errorText.split('\n').length > 10
  return (
    <Field label="Текст помилки">
      <ShowMore
        enabled={readOnly && long}
        // The text fades into the code block's own background: a mask faded the block itself into the page and took
        // its rounded bottom away.
        collapsedClass="relative max-h-56 overflow-hidden rounded-2xl after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-16 after:bg-linear-to-t after:from-(--code-bg) after:to-transparent"
        moreLabel="Показати весь текст"
      >
        <AutoCode
          value={fix.errorText}
          onSave={(errorText) => save({ errorText })}
          language="text"
          lineNumbers={false}
          minHeight="90px"
          placeholder="Вставте повідомлення або стек помилки"
          maxLength={LIMITS.errorText}
        />
      </ShowMore>
    </Field>
  )
}

export function FixDetail({ fix, onClose }: { fix: Fix; onClose: () => void }): ReactElement {
  const update = useApiMutation('fixes', 'update')
  // The toast's «Скасувати» brings a missed click on the trash straight back.
  const remove = useApiMutation('fixes', 'remove', {
    onSuccess: (_r, id) => toastTrashed('Помилку переміщено в кошик', { type: 'fix', id })
  })
  const save = (patch: FixPatch): void => update.mutate({ id: fix.id, patch })
  const entity = { type: 'fix' as const, id: fix.id }

  return (
    <DetailPane
      entity={entity}
      onClose={onClose}
      onDelete={() => remove.mutate(fix.id)}
      emptyHint={
        <>
          Тексту помилки й рішення ще немає. <EditHintText />
        </>
      }
      headerExtra={
        // Like «Працює» in Claude: an action while off, a success tint (not an ink inversion) once pressed.
        <Toggle
          size="sm"
          variant="status"
          pressed={fix.resolved}
          onPressedChange={(resolved) => save({ resolved })}
        >
          <CircleCheck />
          {fix.resolved ? 'Вирішено' : 'Позначити вирішеною'}
        </Toggle>
      }
      aside={
        <EntityAside
          entity={entity}
          tags={fix.tags}
          onTagsChange={(tagIds) => save({ tagIds })}
          createdAt={fix.createdAt}
          updatedAt={fix.updatedAt}
        >
          <TextField
            label="Де сталося"
            value={fix.context}
            onSave={(context) => save({ context })}
            maxLength={LIMITS.context}
            placeholder="Hydrogen, Vite, Electron…"
          />
        </EntityAside>
      }
    >
      <EditorStack>
        <AutoTitle
          value={fix.title}
          onSave={(title) => save({ title })}
          placeholder="Що зламалося"
          maxLength={LIMITS.title}
        />
        <ErrorTextField fix={fix} save={save} />
        <AutoMarkdown
          label="Причина"
          value={fix.cause}
          onSave={(cause) => save({ cause })}
          placeholder="Чому так сталося"
          maxLength={LIMITS.cause}
          minHeight="100px"
        />
        <AutoMarkdown
          label="Рішення"
          value={fix.solution}
          onSave={(solution) => save({ solution })}
          placeholder="Кроки, команди, код виправлення"
          maxLength={LIMITS.solution}
          minHeight="180px"
        />
      </EditorStack>
    </DetailPane>
  )
}
