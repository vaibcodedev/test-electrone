import type { ReactElement } from 'react'
import { ThumbsUp } from 'lucide-react'
import {
  CLAUDE_KIND_LABEL,
  CLAUDE_KINDS,
  type ClaudeItem,
  type ClaudePatch
} from '@shared/domain/claude'
import { useApiMutation } from '@/api/query'
import { fmtTimes } from '@/lib/format/format'
import { Badge } from '@/components/ui/badge'
import { Toggle } from '@/components/ui/toggle'
import { LinkInput } from '@/components/common/form/link-input'
import { DetailPane } from '@/components/common/record/detail-pane'
import { EntityAside } from '@/components/common/record/entity-aside'
import { ChoiceChip } from '@/components/common/record/choice-chip'
import { OptionalFields } from '@/components/common/record/optional-fields'
import { PropertyRow } from '@/components/common/record/property-row'
import { CopyButton } from '@/components/common/actions/copy-button'
import { toastTrashed } from '@/components/common/feedback/trash-toast'
import { TRASHED } from '../../model/menu'
import { KIND_HINT, LIMITS } from '../../model/constants'
import { AutoMarkdown } from '../../../../components/common/editor/autosave/auto-markdown'
import { AutoTitle } from '../../../../components/common/editor/autosave/auto-title'
import { EditorStack } from '../../../../components/common/editor/autosave/editor-stack'
import { TextareaBlock } from '../../../../components/common/editor/autosave/textarea-block'

export function ClaudeDetail({
  item,
  onClose
}: {
  item: ClaudeItem
  onClose: () => void
}): ReactElement {
  const update = useApiMutation('claude', 'update')
  // The toast's «Скасувати» brings a missed click on the trash straight back.
  const remove = useApiMutation('claude', 'remove', {
    onSuccess: (_r, id) =>
      toastTrashed(`${TRASHED[item.kind]} переміщено в кошик`, { type: 'claude', id })
  })
  const markCopied = useApiMutation('claude', 'markCopied', { silent: true })
  const save = (patch: ClaudePatch): void => update.mutate({ id: item.id, patch })
  const entity = { type: 'claude' as const, id: item.id }
  const isPrompt = item.kind === 'prompt'
  // A prompt without text has nothing to copy: its title in the clipboard would pass for the prompt.
  const hasText = !!item.content.trim()

  return (
    <DetailPane
      entity={entity}
      onClose={onClose}
      onDelete={() => remove.mutate(item.id)}
      // Always editable (saveModel 'auto'): the fields themselves say what is empty.
      emptyHint={false}
      headerExtra={
        // A fragment, not a wrapper: RecordActions' extra slot wraps the buttons one by one in a narrow pane.
        isPrompt && (
          <>
            {/* soft: the page header already has the screen's lime button (docs/design-system.md → один акцент). */}
            {hasText && (
              <CopyButton
                text={item.content}
                label="Скопіювати промт"
                message="Промт скопійовано"
                variant="soft"
                onCopied={() => markCopied.mutate(item.id)}
              />
            )}
            {/* Pressed = a success tint, not the outline variant's ink inversion (docs/design-system.md → Бейджи). */}
            <Toggle
              size="sm"
              variant="status"
              pressed={item.works}
              onPressedChange={(works) => save({ works })}
            >
              <ThumbsUp />
              {item.works ? 'Працює' : 'Позначити «працює»'}
            </Toggle>
            {item.copyCount > 0 && (
              <Badge variant="soft" className="font-normal text-muted-foreground">
                скопійовано {fmtTimes(item.copyCount)}
              </Badge>
            )}
          </>
        )
      }
      aside={
        <EntityAside
          entity={entity}
          tags={item.tags}
          onTagsChange={(tagIds) => save({ tagIds })}
          createdAt={item.createdAt}
          updatedAt={item.updatedAt}
        />
      }
    >
      <EditorStack>
        <AutoTitle
          value={item.title}
          onSave={(title) => save({ title })}
          maxLength={LIMITS.title}
        />
        {/* Layout B: the type as a chip under the title, the text at full width, the empty extras folded. */}
        <PropertyRow>
          <ChoiceChip
            label="Тип"
            value={item.kind}
            options={CLAUDE_KINDS.map((k) => ({ value: k, label: CLAUDE_KIND_LABEL[k] }))}
            onChange={(kind) => save({ kind })}
          />
        </PropertyRow>
        {/* Helps to choose the type; the whole point is that it stays in view. */}
        <p data-edit-only className="-mt-3 text-caption text-muted-foreground">
          {KIND_HINT[item.kind]}
        </p>
        <AutoMarkdown
          label={isPrompt ? 'Текст промту' : 'Текст'}
          value={item.content}
          onSave={(content) => save({ content })}
          placeholder={
            isPrompt
              ? 'Вставте промт, який спрацював…'
              : 'Пишіть у Markdown: заголовки, списки, блоки коду'
          }
          minHeight="280px"
          maxLength={LIMITS.content}
          // The prompt is the record itself: it is never folded.
          fold={false}
        />
        <OptionalFields
          fields={[
            {
              id: 'summary',
              label: 'Про що це',
              filled: !!item.summary,
              content: (
                <TextareaBlock
                  label="Про що це"
                  value={item.summary}
                  onSave={(summary) => save({ summary })}
                  maxLength={LIMITS.summary}
                  placeholder="Одним реченням: про що це й коли знадобиться"
                />
              )
            },
            {
              id: 'url',
              label: 'Посилання',
              filled: !!item.url,
              content: (
                <LinkInput
                  label="Посилання"
                  value={item.url}
                  onSave={(url) => save({ url })}
                  maxLength={LIMITS.url}
                />
              )
            }
          ]}
        />
      </EditorStack>
    </DetailPane>
  )
}
