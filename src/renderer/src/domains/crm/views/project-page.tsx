import { useId, type ReactElement } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ArrowLeft, SearchX } from 'lucide-react'
import {
  PROJECT_STATUSES,
  projectInputSchema,
  type ProjectPatch,
  PROJECT_STATUS_LABEL
} from '@shared/domain/crm'
import { useApiMutation, useInPlaceApi } from '@/api/query'
import { LoadError } from '@/components/common/feedback/load-error'
import { RecordMode } from '@/components/common/record/record-mode'
import { EditableScope } from '@/components/common/record/editable-scope'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { EntityAside } from '@/components/common/record/entity-aside'
import { InlineTitle } from '@/components/common/record/inline-title'
import { RecordActions } from '@/components/common/record/record-actions'
import { useRecordMode } from '@/components/common/record/use-record-mode'
import { RECORD_PAGE } from '@/components/layouts/record-page-layout'
import { limitsOf } from '@/lib/form/limits'
import { useAutosave } from '@/hooks/form/use-autosave'
import { useStillCurrent } from '@/hooks/record/use-still-current'
import { PageSkeleton } from '@/components/common/feedback/page-skeleton'
import { Choice } from '@/components/common/form/choice'
import { MarkdownField } from '@/components/common/editor/markdown'
import { Separator } from '@/components/ui/separator'
import { Label } from '@/components/ui/label'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbSeparator
} from '@/components/ui/breadcrumb'
import { TimeSection } from '../components/time/time-section'
import { PaymentsSection } from '../components/project/payments-section'
import { CredentialsSection } from '../components/credentials/credentials-section'
import { ClientCombobox } from '../components/client/client-combobox'
import { MoneyHeader } from '../components/project/money-header'
import { ProjectLinks } from '../components/project/project-links'
import { Terms } from '../components/project/project-terms'
import { NetPaid } from '../components/platform/net-paid'
import { PlatformBadge } from '../components/platform/platform-badge'
import { ProjectBoardButton } from '../components/project/project-board-button'

const PROJECT_L = limitsOf(projectInputSchema)

export function ProjectPage(): ReactElement {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const record = useInPlaceApi('projects', 'details', id)
  const { data, isLoading } = record
  const update = useApiMutation('projects', 'update')
  // Back to the list after the request: not if the person has gone elsewhere meanwhile.
  const stillHere = useStillCurrent(id)
  const remove = useApiMutation('projects', 'remove', {
    successMessage: 'Проєкт переміщено в кошик',
    trashUndo: 'project',
    onSuccess: () => stillHere() && navigate('/clients?tab=projects')
  })
  const p = data?.project
  const patch = (patchValue: ProjectPatch): void => update.mutate({ id, patch: patchValue })
  const mode = useRecordMode(id, 'project')
  const clientFieldId = useId()
  const [title, setTitle] = useAutosave(
    p?.title ?? '',
    (t) => t.trim() && patch({ title: t.trim() })
  )
  const [description, setDescription] = useAutosave(p?.description ?? '', (d) =>
    patch({ description: d })
  )

  if (record.failed)
    return <LoadError title="Не вдалося завантажити проєкт" onRetry={record.retry} />
  if (isLoading) return <PageSkeleton kind="detail" />
  if (!data || !p) {
    return (
      <EmptyState
        icon={SearchX}
        title="Проєкт не знайдено"
        hint="Можливо, він у кошику."
        cta={{
          label: 'До проєктів',
          icon: ArrowLeft,
          onClick: () => navigate('/clients?tab=projects')
        }}
      />
    )
  }

  const hourly = p.billing === 'hourly'
  const time = (
    <TimeSection
      projectId={p.id}
      rate={p.rate}
      currency={p.currency}
      hourly={hourly}
      secondary={!hourly}
      unpaid={p.billing === 'none'}
    />
  )

  return (
    <RecordMode mode={mode}>
      <div className={RECORD_PAGE.container}>
        <div className={RECORD_PAGE.row}>
          <div className={RECORD_PAGE.body} key={p.id}>
            {/* Actions get their own row in the DS §8 order (RecordActions); the page has no ✕ — the breadcrumb leads back. */}
            <div className="mb-4 flex items-center gap-4">
              <Breadcrumb className="min-w-0">
                <BreadcrumbList className="flex-nowrap text-caption">
                  <BreadcrumbItem className="shrink-0">
                    <BreadcrumbLink asChild>
                      <Link to="/clients?tab=projects" className="flex items-center gap-1">
                        <ArrowLeft className="size-4" /> Проєкти
                      </Link>
                    </BreadcrumbLink>
                  </BreadcrumbItem>
                  {data.client && (
                    <>
                      <BreadcrumbSeparator />
                      {/* A long client name is cut with «…»: the actions keep their place on the right. */}
                      <BreadcrumbItem className="min-w-0">
                        <BreadcrumbLink asChild>
                          <Link
                            to={`/clients/${data.client.id}`}
                            className="truncate"
                            title={data.client.name}
                          >
                            {data.client.name}
                          </Link>
                        </BreadcrumbLink>
                      </BreadcrumbItem>
                    </>
                  )}
                </BreadcrumbList>
              </Breadcrumb>
              {/* The actions claim the room their words need first (28rem — narrower, «Скасувати» / «Зберегти» turn to
                  icons): a long client name in a breadcrumb capped at half the row took them to icons at 1440. On a
                  narrow page (the AI chat at 960) they leave «← Проєкти» its 7rem; the breadcrumb truncates. */}
              <RecordActions
                className="flex-[1_0_min(28rem,calc(100%-7rem))]"
                entity={{ type: 'project', id }}
                mode={mode}
                onDelete={() => remove.mutate(id)}
                deleteConfirm={{
                  title: 'Видалити проєкт?',
                  description: 'Проєкт піде в кошик на 30 днів разом із годинами й оплатами.'
                }}
              />
            </div>

            <InlineTitle value={title} onChange={setTitle} maxLength={PROJECT_L.title} />

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {/* Status is a quick action (docs/design-system.md §8): it changes in view mode too. */}
              <EditableScope>
                <Choice
                  aria-label="Статус проєкту"
                  className="w-40"
                  value={p.status}
                  onChange={(v) => v && patch({ status: v })}
                  options={PROJECT_STATUSES.map((s) => ({
                    value: s,
                    label: PROJECT_STATUS_LABEL[s]
                  }))}
                />
              </EditableScope>
              {/* Reading: the client is already in the breadcrumbs. */}
              {mode.editing && (
                <>
                  <Label htmlFor={clientFieldId} className="sr-only">
                    Клієнт
                  </Label>
                  <ClientCombobox
                    id={clientFieldId}
                    className="w-60"
                    value={p.clientId}
                    currentName={data.client?.name}
                    onChange={(c) => patch({ clientId: c?.id ?? null })}
                  />
                </>
              )}
              <PlatformBadge platformId={p.platformId} name={p.platformName} />
              <NetPaid project={p} />
              <ProjectBoardButton projectId={p.id} title={p.title} />
            </div>

            {p.billing !== 'none' && (
              <MoneyHeader p={p} overdue={data.payments.some((x) => x.overdue)} />
            )}

            <div className="mt-8 flex flex-col gap-10">
              {hourly && time}
              {p.billing !== 'none' && (
                <PaymentsSection
                  projectId={p.id}
                  currency={p.currency}
                  payments={data.payments}
                  billing={p.billing}
                  price={p.fixedPrice}
                />
              )}
              {!hourly && time}
              <CredentialsSection items={data.credentials} owner={{ projectId: p.id }} />
              <MarkdownField
                label="Опис"
                value={description}
                onChange={setDescription}
                placeholder="Завдання, домовленості, контакти з боку клієнта…"
                maxLength={PROJECT_L.description}
              />
            </div>
          </div>

          <aside className={RECORD_PAGE.aside} key={`aside-${p.id}`}>
            <div className="flex flex-col gap-6">
              <Terms project={p} patch={patch} />
              <Separator />
              <ProjectLinks project={p} patch={patch} />
              <EntityAside
                entity={{ type: 'project', id: p.id }}
                tags={p.tags}
                onTagsChange={(tagIds) => patch({ tagIds })}
                createdAt={p.createdAt}
                updatedAt={p.updatedAt}
              />
            </div>
          </aside>
        </div>
      </div>
    </RecordMode>
  )
}
