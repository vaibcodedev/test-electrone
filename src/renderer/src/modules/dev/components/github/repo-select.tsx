import type { ReactElement } from 'react'
import { useApi } from '@/api/query'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'

const ALL = '__all'

/** Repository filter of a GitHub tab: `undefined` = the tab's own «all» meaning (`allLabel`). */
export function RepoSelect({
  value,
  onChange,
  allLabel
}: {
  value: string | undefined
  onChange: (repo: string | undefined) => void
  allLabel: string
}): ReactElement {
  const { data: repos = [] } = useApi('github', 'repos', { force: false })
  return (
    <Select value={value ?? ALL} onValueChange={(v) => onChange(v === ALL ? undefined : v)}>
      <SelectTrigger size="sm" className="w-64" aria-label="Репозиторій">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{allLabel}</SelectItem>
        {repos.map((r) => (
          <SelectItem key={r.fullName} value={r.fullName}>
            {r.fullName}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
