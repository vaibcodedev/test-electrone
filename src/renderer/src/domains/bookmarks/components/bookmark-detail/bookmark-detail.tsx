import { useId, type ReactElement } from 'react'
import { ExternalLink } from 'lucide-react'
import {
  BOOKMARK_DESCRIPTION_MAX,
  BOOKMARK_KINDS,
  type Bookmark,
  type BookmarkKind,
  type BookmarkPatch
} from '@shared/domain/bookmarks'
import { useApiMutation } from '@/api/query'
import { fmtDate, fmtRelative } from '@/lib/format/format'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Field } from '@/components/common/form/field'
import { LinkInput } from '@/components/common/form/link-input'
import { DetailPane } from '@/components/common/record/detail-pane'
import { EntityAside } from '@/components/common/record/entity-aside'
import { EditHintText } from '@/components/common/record/detail-mode'
import {
  AutoMarkdown,
  AutoTitle,
  EditorStack,
  TextareaBlock
} from '@/components/common/editor/autosave'
import { KIND_ICON, KIND_LABEL } from '../../model/labels'
import { isUrl, LIMITS } from '../../model/constants'
import { siteLabel } from '../../model/site'
import { useOpenSite } from '../../hooks/use-open-site'
import { LinkPreview } from '../link-preview'
import { NextStepButton } from '../next-step-button'
import { ImageActions } from '../image-actions'
import { ReadingFields } from '../reading-fields'
import { RefreshSiteButton } from '../refresh-site-button'
import { SiteIcon } from '../site-icon'

/**
 * A bookmark beside the list: the site's picture (or its icon and name), title, what the site says, the link,
 * «У читанні» with status / progress / rating only when on, notes. The aside: kind, «Оновити дані сайту», dates.
 */
export function BookmarkDetail({
  item,
  onClose
}: {
  item: Bookmark
  onClose: () => void
}): ReactElement {
  const update = useApiMutation('bookmarks', 'update')
  const remove = useApiMutation('bookmarks', 'remove', {
    successMessage: 'Закладку переміщено в кошик',
    trashUndo: 'bookmark'
  })
  const openSite = useOpenSite()
  const save = (patch: BookmarkPatch): void => update.mutate({ id: item.id, patch })
  const entity = { type: 'bookmark' as const, id: item.id }
  const kindId = useId()
  const web = /^https?:\/\//i.test(item.url)

  return (
    <DetailPane
      entity={entity}
      onClose={onClose}
      onDelete={() => remove.mutate(item.id)}
      headerExtra={
        <>
          {isUrl(item.url) && (
            <Button variant="soft" size="sm" onClick={() => openSite(item)}>
              <ExternalLink /> Відкрити сайт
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
                <SelectGroup>
                  {BOOKMARK_KINDS.map((k) => {
                    const Icon = KIND_ICON[k]
                    return (
                      <SelectItem key={k} value={k}>
                        <Icon /> {KIND_LABEL[k]}
                      </SelectItem>
                    )
                  })}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          {web && <RefreshSiteButton id={item.id} />}
          {(item.lastOpenedAt || (item.reading && item.finishedAt)) && (
            <div className="flex flex-col gap-1 text-caption text-muted-foreground">
              {item.lastOpenedAt && <p>Відкривали {fmtRelative(item.lastOpenedAt)}</p>}
              {item.reading && item.finishedAt && <p>Завершено {fmtDate(item.finishedAt)}</p>}
            </div>
          )}
        </EntityAside>
      }
    >
      <EditorStack>
        {item.imagePath ? (
          <LinkPreview bookmark={item} className="rounded-2xl" />
        ) : (
          // The site's name above the title — unless the title is that name already (nothing came from the site).
          web &&
          (item.siteName || item.title !== siteLabel(item.url)) && (
            <div className="flex min-w-0 items-center gap-3">
              <SiteIcon bookmark={item} />
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-body font-medium">
                  {item.siteName || siteLabel(item.url)}
                </span>
                {item.siteName && (
                  <span className="truncate text-caption text-muted-foreground">
                    {siteLabel(item.url)}
                  </span>
                )}
              </div>
            </div>
          )
        )}
        <ImageActions item={item} />
        <AutoTitle
          value={item.title}
          onSave={(title) => save({ title })}
          maxLength={LIMITS.title}
        />
        <TextareaBlock
          label="Про сайт"
          value={item.description}
          onSave={(description) => save({ description })}
          maxLength={BOOKMARK_DESCRIPTION_MAX}
          placeholder="Що це за сайт і чим корисний"
        />
        <LinkInput
          label="Посилання"
          value={item.url}
          onSave={(url) => save({ url })}
          maxLength={LIMITS.url}
        />
        <ReadingFields item={item} onSave={save} />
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
