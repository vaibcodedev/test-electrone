import { useId, type ReactElement } from 'react'
import { ExternalLink } from 'lucide-react'
import {
  BOOKMARK_KINDS,
  BOOKMARK_STATUSES,
  type Bookmark,
  type BookmarkKind,
  type BookmarkPatch,
  type BookmarkStatus
} from '@shared/domain/bookmarks'
import { openUrl } from '@/lib/platform/open-url'
import { useApiMutation } from '@/api/query'
import { fmtDate } from '@/lib/format/format'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Field } from '@/components/common/form/field'
import { Segmented } from '@/components/common/form/segmented'
import { LinkInput } from '@/components/common/form/link-input'
import { DetailPane } from '@/components/common/record/detail-pane'
import { EntityAside } from '@/components/common/record/entity-aside'
import { EditHintText } from '@/components/common/record/detail-mode'
import { AutoMarkdown, AutoTitle, EditorStack } from '@/components/common/editor/autosave'
import { KIND_ICON, KIND_LABEL, STATUS_LABEL } from '../model/labels'
import { isUrl, LIMITS } from '../model/constants'
import { NextStepButton } from './next-step-button'
import { ProgressAndRating } from './progress-and-rating'

export function BookmarkDetail({
  item,
  onClose
}: {
  item: Bookmark
  onClose: () => void
}): ReactElement {
  const update = useApiMutation('bookmarks', 'update')
  const remove = useApiMutation('bookmarks', 'remove', {
    successMessage: 'Закладку переміщено в кошик'
  })
  const save = (patch: BookmarkPatch): void => update.mutate({ id: item.id, patch })
  const entity = { type: 'bookmark' as const, id: item.id }
  const kindId = useId()

  return (
    <DetailPane
      entity={entity}
      onClose={onClose}
      onDelete={() => remove.mutate(item.id)}
      headerExtra={
        <>
          {isUrl(item.url) && (
            <Button variant="soft" size="sm" onClick={() => openUrl(item.url)}>
              <ExternalLink /> Відкрити
            </Button>
          )}
          <NextStepButton item={item} onSave={save} />
        </>
      }
      emptyHint={
        <>
          Посилання й нотаток поки немає. <EditHintText />
        </>
      }
      aside={
        <EntityAside
          entity={entity}
          tags={item.tags}
          onTagsChange={(tagIds) => save({ tagIds })}
          createdAt={item.createdAt}
          updatedAt={item.updatedAt}
        >
          {/* Six kinds don't fit a segment in the narrow column: a select. */}
          <Field label="Тип" htmlFor={kindId}>
            <Select
              value={item.kind}
              onValueChange={(kind) => save({ kind: kind as BookmarkKind })}
            >
              <SelectTrigger id={kindId} size="sm" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {BOOKMARK_KINDS.map((k) => {
                  const Icon = KIND_ICON[k]
                  return (
                    <SelectItem key={k} value={k}>
                      <Icon /> {KIND_LABEL[k]}
                    </SelectItem>
                  )
                })}
              </SelectContent>
            </Select>
          </Field>
          {item.finishedAt && (
            <p className="text-caption text-muted-foreground">
              Завершено {fmtDate(item.finishedAt)}
            </p>
          )}
        </EntityAside>
      }
    >
      <EditorStack>
        <AutoTitle
          value={item.title}
          onSave={(title) => save({ title })}
          maxLength={LIMITS.title}
        />
        <LinkInput
          label="Посилання"
          value={item.url}
          onSave={(url) => save({ url })}
          maxLength={LIMITS.url}
        />
        <Field label="Статус">
          <Segmented<BookmarkStatus>
            options={BOOKMARK_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))}
            value={item.status}
            onChange={(status) => save({ status })}
          />
        </Field>
        <ProgressAndRating item={item} onSave={save} />
        <AutoMarkdown
          label="Нотатки"
          value={item.notes}
          onSave={(notes) => save({ notes })}
          placeholder="Головні думки, цитати, що застосувати"
          maxLength={LIMITS.notes}
        />
      </EditorStack>
    </DetailPane>
  )
}
