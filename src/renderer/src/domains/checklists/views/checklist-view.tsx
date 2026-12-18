import { useState, type ReactElement } from 'react'
import { Link, useNavigate } from 'react-router'
import { ArrowUpRight, SearchX } from 'lucide-react'
import { checklistInputSchema, type ChecklistPatch } from '@shared/domain/checklists'
import { limitsOf } from '@/lib/form/limits'
import { useApiMutation, useInPlaceApi } from '@/api/query'
import { LoadError } from '@/components/common/feedback/load-error'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { EntityAside } from '@/components/common/record/entity-aside'
import { InlineTitle } from '@/components/common/record/inline-title'
import { RecordActions } from '@/components/common/record/record-actions'
import { BackLink } from '@/components/common/record/back-link'
import { SectionLabel } from '@/components/common/data/section-label'
import { RecordMode } from '@/components/common/record/record-mode'
import { OptionalFields } from '@/components/common/record/optional-fields'
import { useAutosave } from '@/hooks/form/use-autosave'
import { useStillCurrent } from '@/hooks/record/use-still-current'
import { PageSkeleton } from '@/components/common/feedback/page-skeleton'
import { useRecordMode } from '@/components/common/record/use-record-mode'
import { RECORD_PAGE } from '@/components/layouts/record-page-layout'
import { MarkdownField } from '@/components/common/editor/markdown'
import { TimeSection } from '@/components/common/record/time-section'
import { Button } from '@/components/ui/button'
import { LaunchDialog } from '../components/launch-dialog'
import { RunProgress } from '../components/run-progress'
import { ChecklistActions } from '../components/checklist/checklist-actions'
import { ItemSections } from '../components/checklist/item-sections'
import { EmptyChecklist } from '../components/checklist/empty-checklist'
import { DraftSection } from '../components/checklist/draft-section'
import { AddSectionForm } from '../components/checklist/add-section-form'
import { useChecklistOrder } from '../hooks/use-checklist-order'
import { useDraftSections } from '../hooks/use-draft-sections'
import { useAddItems } from '../hooks/use-add-items'
import { checklistJson } from '../model/checklist'
import { useDelayedSkeleton } from '@/hooks/ui/use-skeleton'

const LIMITS = limitsOf(checklistInputSchema)

/** A template or a run: title, description, items by section; the aside links a run to its template. */
export function ChecklistView({ id }: { id: string }): ReactElement {
  const navigate = useNavigate()
  const record = useInPlaceApi('checklists', 'get', id)
  const { data, isLoading } = record
  const skeleton = useDelayedSkeleton(isLoading)
  const update = useApiMutation('checklists', 'update')
  const reset = useApiMutation('checklists', 'reset', { successMessage: 'Позначки знято' })
  const listPath = data?.kind === 'run' ? '/checklists?tab=runs' : '/checklists'
  // Closing is async (Esc on a fresh draft reverts and deletes it first): if the person has gone elsewhere
  // meanwhile (sidebar, Ctrl+K), don't pull them back to the list. The same after «У кошик».
  const stillHere = useStillCurrent(id)
  const toList = (): void => {
    if (stillHere()) void navigate(listPath)
  }
  const remove = useApiMutation('checklists', 'remove', {
    successMessage: 'Чек-лист переміщено в кошик',
    trashUndo: 'checklist',
    onSuccess: toList
  })
  const [launchOpen, setLaunchOpen] = useState(false)
  const patch = (p: ChecklistPatch): void => update.mutate({ id, patch: p })
  const [title, setTitle] = useAutosave(
    data?.title ?? '',
    (t) => t.trim() && patch({ title: t.trim() })
  )
  const [description, setDescription] = useAutosave(data?.description ?? '', (d) =>
    patch({ description: d })
  )
  const mode = useRecordMode(id, 'checklist')
  const order = useChecklistOrder(id, data?.items)
  const { items, groups } = order
  const drafts = useDraftSections(groups)
  const { firstItem } = useAddItems(!!data)

  if (record.failed)
    return <LoadError title="Не вдалося завантажити чек-лист" onRetry={record.retry} />
  if (skeleton) return <PageSkeleton kind="detail" />
  if (!data) {
    return (
      <EmptyState
        icon={SearchX}
        title="Чек-лист не знайдено"
        hint="Можливо, він у кошику."
        cta={{ label: 'До чек-листів', onClick: () => navigate('/checklists') }}
      />
    )
  }

  const isRun = data.kind === 'run'
  const empty = items.length === 0

  return (
    <RecordMode mode={mode}>
      <div className={RECORD_PAGE.container}>
        <div className={RECORD_PAGE.row}>
          <div className={RECORD_PAGE.body}>
            {/* Actions get their own row in the DS §8 order (RecordActions), the way back first in it; the title
                below takes the whole column. */}
            <RecordActions
              className="mb-4"
              entity={{ type: 'checklist', id }}
              mode={mode}
              back={<BackLink to={listPath} label={isRun ? 'Запуски' : 'Чек-листи'} />}
              extra={
                <ChecklistActions
                  isRun={isRun}
                  timer={isRun ? { type: 'checklist', id } : undefined}
                  empty={empty}
                  onReset={() => reset.mutate(id)}
                  onLaunch={() => setLaunchOpen(true)}
                  getJson={() => checklistJson(data, items)}
                />
              }
              onDelete={() => remove.mutate(id)}
              onClose={toList}
            />

            <InlineTitle value={title} onChange={setTitle} maxLength={LIMITS.title} />

            {isRun && <RunProgress items={items} />}

            {/* A readable line length; an empty description folds into «+ Опис» (layout B), the steps stay the
                main part of the page. */}
            <div className="mt-5 flex max-w-[72ch] flex-col gap-4">
              <OptionalFields
                fields={[
                  {
                    id: 'description',
                    label: isRun ? 'Нотатки' : 'Опис',
                    filled: !!data.description.trim(),
                    content: (
                      <MarkdownField
                        label={isRun ? 'Нотатки' : 'Опис'}
                        value={description}
                        onChange={setDescription}
                        placeholder={
                          isRun
                            ? 'Що важливо саме цього разу: версія, середовище, хто перевіряє'
                            : 'Коли й навіщо використовувати цей чек-лист'
                        }
                        maxLength={LIMITS.description}
                        minHeight="100px"
                      />
                    )
                  }
                ]}
              />
            </div>

            <ItemSections checklistId={id} order={order} isRun={isRun} />

            {groups.length === 0 && drafts.drafts.length === 0 && (
              <EmptyChecklist checklistId={id} isRun={isRun} inputRef={firstItem} />
            )}
            {drafts.shown.map((name) => (
              <DraftSection
                key={`draft-${name}`}
                checklistId={id}
                name={name}
                onRename={(next) => drafts.rename(name, next)}
                onRemove={() => drafts.remove(name)}
              />
            ))}
            <AddSectionForm onAdd={drafts.add} />

            {isRun && (
              <div className="mt-8 max-w-[72ch]">
                <TimeSection
                  target={{ type: 'checklist', id }}
                  showBillable={false}
                  withStart={false}
                  emptyText="Часу на цьому запуску ще немає: натисніть «Таймер» угорі або Ctrl+Shift+T."
                />
              </div>
            )}
          </div>

          <aside className={RECORD_PAGE.aside}>
            <EntityAside
              entity={{ type: 'checklist', id: data.id }}
              tags={data.tags}
              onTagsChange={(tagIds) => patch({ tagIds })}
              createdAt={data.createdAt}
              updatedAt={data.updatedAt}
            >
              {isRun && data.templateId && (
                <SectionLabel
                  action={
                    <Button variant="outline" size="xs" asChild>
                      <Link to={`/checklists/${data.templateId}`}>
                        <ArrowUpRight /> Відкрити вихідний шаблон
                      </Link>
                    </Button>
                  }
                >
                  Шаблон
                </SectionLabel>
              )}
            </EntityAside>
          </aside>
          <LaunchDialog
            template={isRun ? null : { id: data.id, title: data.title }}
            open={launchOpen}
            onOpenChange={setLaunchOpen}
          />
        </div>
      </div>
    </RecordMode>
  )
}
