import type { ReactElement } from 'react'
import { Button } from '@/components/ui/button'
import type { RecordAction } from '../../model/record-actions'

/** Under a record's heading: what can be done with it on the phone («Запустити прогін», «Погашення», «Редагувати»). */
export function RecordActions({ actions }: { actions: RecordAction[] }): ReactElement | null {
  if (!actions.length) return null
  return (
    <div className="flex flex-wrap gap-2">
      {actions.map((a) => (
        <Button key={a.href} asChild variant={a.quiet ? 'soft' : 'lime'} size="lg">
          <a href={a.href}>
            <a.icon /> {a.label}
          </a>
        </Button>
      ))}
    </div>
  )
}
