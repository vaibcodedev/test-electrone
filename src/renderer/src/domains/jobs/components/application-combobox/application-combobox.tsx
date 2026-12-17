import { useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { Briefcase } from 'lucide-react'
import { useApi } from '@/api/query'
import { useDebounced } from '@/hooks/ui/use-debounced'
import { Combobox } from '@/components/common/form/combobox'
import { MissingRecord } from '../missing-record'
import { RecordLink } from '../record-link'

const GONE_APPLICATION = 'Вакансія в кошику або видалена'

const applicationLabel = (a: { title: string; company: string }): string =>
  a.company ? `${a.title} — ${a.company}` : a.title

/**
 * Vacancy combobox (server search, 30 at a time): links a record — e.g. an interview question — to a vacancy.
 * View mode shows a link to the vacancy, or nothing when none is set.
 */
export function ApplicationCombobox({
  value,
  onChange,
  chip
}: {
  value: string | null
  onChange: (id: string | null) => void
  /** The trigger as a chip («Вакансія  …», empty — «+ Вакансія») in a record's property row. */
  chip?: string
}): ReactElement {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const debounced = useDebounced(query.trim())
  const { data: list = [], isFetching } = useApi(
    'jobs',
    'list',
    { search: debounced || undefined, limit: 30, offset: 0 },
    { enabled: open }
  )
  const { data: selected, isLoading } = useApi('jobs', 'get', value ?? '', { enabled: !!value })
  const label = selected && selected.id === value ? applicationLabel(selected) : ''
  // The link points at a vacancy that is gone (trash or deleted): say so instead of looking unset.
  const gone = !!value && !isLoading && !label
  return (
    <Combobox
      chip={chip}
      value={value}
      options={list.map((a) => ({ value: a.id, label: applicationLabel(a) }))}
      onChange={onChange}
      icon={Briefcase}
      placeholder="Вакансія"
      searchPlaceholder="Посада або компанія…"
      emptyText="Вакансій не знайдено"
      clearable
      clearLabel="Без вакансії"
      maxLength={200}
      onOpenChange={setOpen}
      onSearchChange={setQuery}
      loading={isFetching || query.trim() !== debounced}
      // «…» while loading keeps the field's line, so it doesn't pop in and push the form down.
      selectedLabel={isLoading ? '…' : gone ? GONE_APPLICATION : label}
      renderView={(o) =>
        isLoading || gone ? (
          <MissingRecord>{o.label}</MissingRecord>
        ) : (
          <RecordLink
            label={o.label}
            onClick={() => navigate(`/jobs/applications?open=${o.value}`)}
          />
        )
      }
    />
  )
}
