import { useMemo, useState, type ReactElement } from 'react'
import { Plus } from 'lucide-react'
import type { Credential } from '@shared/domain/credentials'
import { useDetailMode } from '@/components/common/record/detail-mode-model'
import { Button } from '@/components/ui/button'
import { Section } from '@/components/common/record/section'
import { EditableScope } from '@/components/common/record/editable-scope'
import { SearchInput } from '@/components/common/data/search-input'
import { TitleCount } from '@/components/common/data/title-count'
import { NoResults } from '@/components/common/feedback/no-results'
import { useInlineForm } from '@/hooks/form/use-inline-form'
import { countLabel } from '@/lib/format/format'
import { CredentialForm } from '../credential-form'
import { type CredentialOwner, type OwnerChoice } from '../../../model/types'
import { CREDENTIAL_FORMS, SEARCH_FROM, matchesCredential } from '../../../model/credential-view'
import { CredentialGroup } from '../credential-group'
import { CredentialList } from '../credential-list'

interface Group {
  key: string
  /** null — the client's own («Загальні»). */
  project: { id: string; title: string } | null
  items: Credential[]
}

/** «Загальні» first, then a group per project in the order of the client's project list; empty groups dropped. */
function groupByOwner(items: Credential[], projects: OwnerChoice['projects']): Group[] {
  const own = items.filter((c) => !c.projectId)
  const groups: Group[] = own.length ? [{ key: 'client', project: null, items: own }] : []
  for (const p of projects) {
    const list = items.filter((c) => c.projectId === p.id)
    if (list.length) groups.push({ key: p.id, project: p, items: list })
  }
  return groups
}

/**
 * Accesses of a client or project, by kind (сервер, база, API-ключ…): compact cards that open to every field.
 * The header counts them; from five on there is a search (name, kind, host, login, service, notes — never a
 * secret). Secrets are revealed on demand and never cached; «+ Доступ» asks for the kind first, then that kind's
 * fields. On the client page (`projects`) the list also holds the accesses of its projects — each stored once, with
 * its owner — in folding groups «Загальні», then per project, and «Для» picks or changes the owner.
 */
export function CredentialsSection({
  items,
  owner,
  projects
}: {
  items: Credential[]
  owner: CredentialOwner
  /** The client page: the client's live projects. */
  projects?: { id: string; title: string }[]
}): ReactElement {
  const mode = useDetailMode()
  const [adding, setAdding] = useInlineForm('доступ')
  const [query, setQuery] = useState('')
  const owners = useMemo<OwnerChoice | undefined>(
    () => ('clientId' in owner && projects ? { clientId: owner.clientId, projects } : undefined),
    [owner, projects]
  )
  const searching = items.length >= SEARCH_FROM && !!query.trim()
  const shown = useMemo(
    () => (searching ? items.filter((c) => matchesCredential(c, query)) : items),
    [items, query, searching]
  )
  const groups = useMemo(
    () => (owners ? groupByOwner(shown, owners.projects) : null),
    [owners, shown]
  )
  // One group (only the client's own, or only one project's) needs no heading… unless it is a project's.
  const headed = !!groups && (groups.length > 1 || groups.some((g) => g.project))
  return (
    <Section
      title={
        <>
          Доступи
          {items.length > 0 && <TitleCount n={items.length} forms={CREDENTIAL_FORMS} />}
        </>
      }
      action={
        <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
          {items.length >= SEARCH_FROM && (
            // A search changes what is shown, not the record: it works while reading too.
            <EditableScope>
              <SearchInput
                value={query}
                onChange={setQuery}
                placeholder="Пошук доступу"
                className="w-56 min-w-28"
              />
            </EditableScope>
          )}
          {!adding && (
            <Button variant="soft" size="sm" data-edit-only onClick={() => setAdding(true)}>
              <Plus /> Доступ
            </Button>
          )}
        </div>
      }
    >
      {adding && <CredentialForm owner={owner} owners={owners} onDone={() => setAdding(false)} />}
      {/* Mounted with the search, so the count is read out as it changes. */}
      {items.length >= SEARCH_FROM && (
        <p role="status" className="sr-only">
          {searching ? `Знайдено ${countLabel(shown.length, false, CREDENTIAL_FORMS)}` : ''}
        </p>
      )}
      {shown.length > 0 &&
        (groups && headed ? (
          <div className="flex flex-col gap-3">
            {groups.map((g) => (
              <CredentialGroup
                key={g.key}
                project={g.project}
                items={g.items}
                owner={owner}
                owners={owners}
                forceOpen={searching}
              />
            ))}
          </div>
        ) : (
          <CredentialList items={shown} owner={owner} owners={owners} />
        ))}
      {searching && !shown.length && (
        <NoResults
          hint={`За запитом «${query.trim()}» доступів немає. Пошук не дивиться в паролі й ключі.`}
          onReset={() => setQuery('')}
        />
      )}
      {!items.length && !adding && (
        <div className="flex flex-col items-start gap-3">
          <p className="trim-cap text-body leading-relaxed text-muted-foreground">
            Доступів ще немає. Сервери, бази, API-ключі, адмінки й пошта — паролі й ключі шифруються
            ключем Windows.
          </p>
          {!mode.editing && (
            <Button
              variant="soft"
              size="sm"
              onClick={() => {
                mode.setEditing(true)
                setAdding(true)
              }}
            >
              <Plus /> Додати доступ
            </Button>
          )}
        </div>
      )}
    </Section>
  )
}
