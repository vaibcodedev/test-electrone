import { useState, type ReactElement } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ArrowLeft, Plus, SearchX } from 'lucide-react'
import { clientInputSchema, type ClientPatch } from '@shared/domain/crm'
import { useApiMutation, useInPlaceApi } from '@/api/query'
import { LoadError } from '@/components/common/feedback/load-error'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { EntityAside } from '@/components/common/record/entity-aside'
import { RecordActions } from '@/components/common/record/record-actions'
import { RecordMode } from '@/components/common/record/record-mode'
import { limitsOf } from '@/lib/form/limits'
import { useAutosave } from '@/hooks/form/use-autosave'
import { useStillCurrent } from '@/hooks/record/use-still-current'
import { useNewParam } from '@/hooks/nav/use-new-param'
import { PageSkeleton } from '@/components/common/feedback/page-skeleton'
import { MarkdownField } from '@/components/common/editor/markdown'
import { useRecordMode } from '@/components/common/record/use-record-mode'
import { RECORD_PAGE } from '@/components/layouts/record-page-layout'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList
} from '@/components/ui/breadcrumb'
import { Section } from '@/components/common/record/section'
import { ProjectRow } from '../components/project/project-row'
import { ProjectDialog } from '../components/dialogs/project-dialog'
import { CredentialsSection } from '../components/credentials/credentials-section'
import { ClientHeader, ClientStats } from '../components/client/client-header'
import { AsideGroup } from '../components/client/aside-group'
import { BillingEdit } from '../components/client/billing-edit'
import { BillingView } from '../components/client/billing-view'
import { ContactsEdit } from '../components/client/contacts-edit'
import { ContactsView } from '../components/client/contacts-view'
import { SourceEdit } from '../components/client/source-edit'
import { SourceView } from '../components/client/source-view'

const CLIENT_L = limitsOf(clientInputSchema)

export function ClientPage(): ReactElement {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const record = useInPlaceApi('clients', 'details', id)
  const { data, isLoading } = record
  const update = useApiMutation('clients', 'update')
  // Back to the list after the request: not if the person has gone elsewhere meanwhile.
  const stillHere = useStillCurrent(id)
  const remove = useApiMutation('clients', 'remove', {
    successMessage: 'Клієнта переміщено в кошик',
    trashUndo: 'client',
    onSuccess: () => stillHere() && navigate('/clients')
  })
  const [projectOpen, setProjectOpen] = useState(false)
  // «Новий проєкт» of the client's record menu.
  useNewParam(() => setProjectOpen(true))
  const c = data?.client
  const patch = (p: ClientPatch): void => update.mutate({ id, patch: p })
  const [name, setName] = useAutosave(c?.name ?? '', (v) => v.trim() && patch({ name: v.trim() }))
  const [notes, setNotes] = useAutosave(c?.notes ?? '', (v) => patch({ notes: v }))
  const [howTo, setHowTo] = useAutosave(c?.howToCommunicate ?? '', (v) =>
    patch({ howToCommunicate: v })
  )
  const mode = useRecordMode(id, 'client')

  if (record.failed)
    return <LoadError title="Не вдалося завантажити клієнта" onRetry={record.retry} />
  if (isLoading) return <PageSkeleton kind="detail" />
  if (!data || !c) {
    return (
      <EmptyState
        icon={SearchX}
        title="Клієнта не знайдено"
        hint="Можливо, він у кошику."
        cta={{ label: 'До клієнтів', icon: ArrowLeft, onClick: () => navigate('/clients') }}
      />
    )
  }

  return (
    <RecordMode mode={mode}>
      <div className={RECORD_PAGE.container}>
        <div className={RECORD_PAGE.row}>
          <div className={RECORD_PAGE.body} key={c.id}>
            {/* Actions get their own row in the DS §8 order (RecordActions); the page has no ✕ — the breadcrumb leads back. */}
            <div className="mb-4 flex items-center gap-4">
              <Breadcrumb className="shrink-0">
                <BreadcrumbList className="text-caption">
                  <BreadcrumbItem>
                    <BreadcrumbLink asChild>
                      <Link to="/clients" className="flex items-center gap-1">
                        <ArrowLeft className="size-4" /> Клієнти
                      </Link>
                    </BreadcrumbLink>
                  </BreadcrumbItem>
                </BreadcrumbList>
              </Breadcrumb>
              <RecordActions
                className="flex-1"
                entity={{ type: 'client', id: c.id }}
                mode={mode}
                onDelete={() => remove.mutate(id)}
                deleteConfirm={{
                  title: 'Видалити клієнта?',
                  description: 'Клієнт піде в кошик на 30 днів. Проєкти залишаться без клієнта.'
                }}
              />
            </div>
            <ClientHeader c={c} name={name} onNameChange={setName} patch={patch} />
            <ClientStats c={c} editing={mode.editing} />

            <div className="mt-8 flex flex-col gap-10">
              <Section
                title="Проєкти"
                action={
                  <Button variant="soft" size="sm" onClick={() => setProjectOpen(true)}>
                    <Plus /> Проєкт
                  </Button>
                }
              >
                {data.projects.length ? (
                  <div className="flex flex-col gap-2">
                    {data.projects.map((p) => (
                      <ProjectRow key={p.id} project={p} showClient={false} />
                    ))}
                  </div>
                ) : (
                  <p className="text-body text-muted-foreground">У клієнта поки немає проєктів.</p>
                )}
              </Section>
              <MarkdownField
                label="Як спілкуватися"
                value={howTo}
                onChange={setHowTo}
                placeholder="Тон, часовий пояс, коли відповідає, що дратує, як краще здавати роботу…"
                maxLength={CLIENT_L.howToCommunicate}
              />
              <CredentialsSection
                items={data.credentials}
                owner={{ clientId: c.id }}
                projects={data.projects}
              />
              <MarkdownField
                label="Нотатки"
                value={notes}
                onChange={setNotes}
                placeholder="Реквізити для рахунків, історія, домовленості…"
                maxLength={CLIENT_L.notes}
              />
            </div>
          </div>

          <aside className={RECORD_PAGE.aside} key={`aside-${c.id}`}>
            <div className="flex flex-col gap-6">
              <AsideGroup title="Контакти">
                {mode.editing ? <ContactsEdit c={c} patch={patch} /> : <ContactsView c={c} />}
              </AsideGroup>
              <Separator />
              <AsideGroup title="Платформа">
                {mode.editing ? <SourceEdit c={c} patch={patch} /> : <SourceView c={c} />}
              </AsideGroup>
              <Separator />
              <AsideGroup title="Оплата за замовчуванням">
                {mode.editing ? <BillingEdit c={c} patch={patch} /> : <BillingView c={c} />}
              </AsideGroup>
              <Separator />
              <EntityAside
                entity={{ type: 'client', id: c.id }}
                tags={c.tags}
                onTagsChange={(tagIds) => patch({ tagIds })}
                createdAt={c.createdAt}
                updatedAt={c.updatedAt}
              />
            </div>
          </aside>
          <ProjectDialog open={projectOpen} onOpenChange={setProjectOpen} clientId={c.id} />
        </div>
      </div>
    </RecordMode>
  )
}
