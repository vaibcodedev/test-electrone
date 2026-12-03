import { Field } from '@/components/common/form/field'
import type { ReactElement } from 'react'
import { SNIPPET_LANGUAGES, type Snippet, type SnippetPatch } from '@shared/domain/snippets'
import { useApiMutation } from '@/api/query'
import { plural } from '@/lib/format/format'
import { LANGUAGE_LABEL } from '@/lib/format/code-language'
import { Badge } from '@/components/ui/badge'
import { CopyButton } from '@/components/common/actions/copy-button'
import { EditHintText } from '@/components/common/record/detail-mode'
import { toastTrashed } from '@/components/common/feedback/trash-toast'
import { DetailPane } from '@/components/common/record/detail-pane'
import { EntityAside } from '@/components/common/record/entity-aside'
import {
  AutoCode,
  AutoTitle,
  EditorStack,
  EnumSelect,
  LanguageSuggestion,
  TextareaBlock
} from '@/components/common/editor/autosave'
import { LIMITS, TIMES } from '../../model/constants'

export function SnippetDetail({
  item,
  onClose
}: {
  item: Snippet
  onClose: () => void
}): ReactElement {
  const update = useApiMutation('snippets', 'update')
  // The toast's «Скасувати» brings a missed click on the trash straight back.
  const remove = useApiMutation('snippets', 'remove', {
    onSuccess: (_r, id) => toastTrashed('Сніпет переміщено в кошик', { type: 'snippet', id })
  })
  const markCopied = useApiMutation('snippets', 'markCopied', { silent: true })
  const save = (patch: SnippetPatch): void => update.mutate({ id: item.id, patch })
  const entity = { type: 'snippet' as const, id: item.id }

  return (
    <DetailPane
      entity={entity}
      onClose={onClose}
      onDelete={() => remove.mutate(item.id)}
      emptyHint={
        <>
          Коду ще немає. <EditHintText action="вставити його" />
        </>
      }
      headerExtra={
        // A fragment, not a wrapper: RecordActions' extra slot wraps the buttons one by one in a narrow pane.
        <>
          {/* soft: the page header already has the screen's lime button (docs/design-system.md → один акцент). */}
          {item.code.trim() && (
            <CopyButton
              text={item.code}
              label="Скопіювати код"
              message="Код скопійовано"
              variant="soft"
              onCopied={() => markCopied.mutate(item.id)}
            />
          )}
          {item.copyCount > 0 && (
            <Badge variant="soft" className="font-normal text-muted-foreground">
              скопійовано {item.copyCount} {plural(item.copyCount, TIMES)}
            </Badge>
          )}
        </>
      }
      aside={
        <EntityAside
          entity={entity}
          tags={item.tags}
          onTagsChange={(tagIds) => save({ tagIds })}
          createdAt={item.createdAt}
          updatedAt={item.updatedAt}
          files={false}
        >
          <Field label="Мова">
            <EnumSelect
              size="sm"
              ariaLabel="Мова"
              options={SNIPPET_LANGUAGES.map((l) => ({ value: l, label: LANGUAGE_LABEL[l] }))}
              value={item.language}
              onChange={(language) => save({ language })}
            />
          </Field>
        </EntityAside>
      }
    >
      <EditorStack>
        <AutoTitle
          value={item.title}
          onSave={(title) => save({ title })}
          maxLength={LIMITS.title}
        />
        <TextareaBlock
          label="Опис"
          value={item.description}
          onSave={(description) => save({ description })}
          maxLength={LIMITS.description}
          placeholder="Де застосовується, на що звернути увагу"
        />
        <Field label="Код">
          <AutoCode
            value={item.code}
            onSave={(code) => save({ code })}
            language={item.language}
            minHeight="320px"
            placeholder="Вставте код…"
            maxLength={LIMITS.code}
          />
          <LanguageSuggestion
            code={item.code}
            language={item.language}
            languages={SNIPPET_LANGUAGES}
            onSwitch={(language) => save({ language })}
          />
        </Field>
      </EditorStack>
    </DetailPane>
  )
}
