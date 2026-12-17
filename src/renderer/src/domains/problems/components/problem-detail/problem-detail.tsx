import type { ReactElement } from 'react'
import { CircleCheck } from 'lucide-react'
import type { Problem, ProblemPatch } from '@shared/domain/problems'
import { useApiMutation } from '@/api/query'
import { Field } from '@/components/common/form/field'
import { Toggle } from '@/components/ui/toggle'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { DetailPane } from '@/components/common/record/detail-pane'
import { EntityAside } from '@/components/common/record/entity-aside'
import { OptionalFields } from '@/components/common/record/optional-fields'
import { PropChip } from '@/components/common/record/prop-chip'
import { PropertyRow } from '@/components/common/record/property-row'
import { ShowMore } from '@/components/common/data/show-more'
import { toastTrashed } from '@/components/common/feedback/trash-toast'
import { AutoCode, AutoMarkdown, AutoTitle, EditorStack } from '@/components/common/editor/autosave'
import { LIMITS } from '../../model/constants'

/**
 * Reading: a long stack trace folds, so the solution — what the record is opened for — stays in view. A single long
 * line with wraps counts too, hence the length check. Editing shows the whole field, short while it is empty.
 * Not a file of its own while the editor kit lives in another domain (план.md §24, stage 4).
 */
function ErrorTextField({
  problem,
  save
}: {
  problem: Pick<Problem, 'errorText'>
  save: (patch: ProblemPatch) => void
}): ReactElement {
  const readOnly = useReadOnly()
  const long = problem.errorText.length > 800 || problem.errorText.split('\n').length > 10
  return (
    <Field label="Текст помилки" optional>
      <ShowMore
        enabled={readOnly && long}
        // The text fades into the code block's own background: a mask faded the block itself into the page and took
        // its rounded bottom away.
        collapsedClass="relative max-h-56 overflow-hidden rounded-2xl after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-16 after:bg-linear-to-t after:from-(--code-bg) after:to-transparent"
        moreLabel="Показати весь текст"
      >
        <AutoCode
          value={problem.errorText}
          onSave={(errorText) => save({ errorText })}
          language="text"
          lineNumbers={false}
          minHeight={problem.errorText ? '90px' : '48px'}
          placeholder="Вставте повідомлення або стек помилки"
          maxLength={LIMITS.errorText}
        />
      </ShowMore>
    </Field>
  )
}

export function ProblemDetail({
  problem,
  onClose
}: {
  problem: Problem
  onClose: () => void
}): ReactElement {
  const update = useApiMutation('problems', 'update')
  // The toast's «Скасувати» brings a missed click on the trash straight back.
  const remove = useApiMutation('problems', 'remove', {
    onSuccess: (_r, id) => toastTrashed('Проблему переміщено в кошик', { type: 'problem', id })
  })
  const save = (patch: ProblemPatch): void => update.mutate({ id: problem.id, patch })
  const entity = { type: 'problem' as const, id: problem.id }

  return (
    <DetailPane
      entity={entity}
      onClose={onClose}
      onDelete={() => remove.mutate(problem.id)}
      // Always editable (saveModel 'auto'): the fields themselves say what is empty.
      emptyHint={false}
      aside={
        <EntityAside
          entity={entity}
          tags={problem.tags}
          onTagsChange={(tagIds) => save({ tagIds })}
          createdAt={problem.createdAt}
          updatedAt={problem.updatedAt}
        />
      }
    >
      <EditorStack>
        <AutoTitle
          value={problem.title}
          onSave={(title) => save({ title })}
          placeholder="Як прибрати hover на телефоні"
          maxLength={LIMITS.title}
        />
        {/* Layout B: the properties as chips under the title, the solution at full width under them. */}
        <PropertyRow>
          {/* Like «Працює» in Claude: an action while off, a success tint (not an ink inversion) once pressed. */}
          <Toggle
            size="sm"
            variant="status"
            pressed={problem.resolved}
            onPressedChange={(resolved) => save({ resolved })}
          >
            <CircleCheck />
            {problem.resolved ? 'Вирішено' : 'Шукаю рішення'}
          </Toggle>
          <PropChip
            label="Де"
            value={problem.context}
            onSave={(context) => save({ context })}
            maxLength={LIMITS.context}
            placeholder="Electron, Tailwind, iOS Safari"
          />
        </PropertyRow>
        <AutoMarkdown
          label="Рішення"
          value={problem.solution}
          onSave={(solution) => save({ solution })}
          placeholder="Що допомогло: кроки, команди, код"
          maxLength={LIMITS.solution}
          minHeight="220px"
        />
        {/* Empty optional fields fold into «+ Чому так» / «+ Текст помилки». */}
        <OptionalFields
          fields={[
            {
              id: 'cause',
              label: 'Чому так',
              filled: !!problem.cause,
              content: (
                <AutoMarkdown
                  label="Чому так"
                  optional
                  value={problem.cause}
                  onSave={(cause) => save({ cause })}
                  placeholder="Чому так сталося"
                  maxLength={LIMITS.cause}
                  minHeight="72px"
                />
              )
            },
            {
              id: 'error',
              label: 'Текст помилки',
              filled: !!problem.errorText,
              content: <ErrorTextField problem={problem} save={save} />
            }
          ]}
        />
      </EditorStack>
    </DetailPane>
  )
}
