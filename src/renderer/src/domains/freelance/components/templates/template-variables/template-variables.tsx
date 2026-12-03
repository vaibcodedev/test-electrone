import { type ReactElement } from 'react'
import { Badge } from '@/components/ui/badge'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { templateVariables, variableLabel } from '@shared/domain/freelance'

/** The template's own {variables} while reading: what the copy dialog will ask for. */
export function TemplateVariables({ body }: { body: string }): ReactElement | null {
  const readOnly = useReadOnly()
  const vars = templateVariables(body)
  if (!readOnly || !vars.length) return null
  return (
    <div className="-mt-2 flex min-w-0 flex-wrap items-center gap-1.5">
      <span className="text-caption text-muted-foreground">Змінні:</span>
      {vars.map((v) => (
        // Name and {key} are cut together, so not Badge `truncate`: it takes a single string child.
        <Badge
          key={v}
          variant="soft"
          className="min-w-0 shrink justify-start"
          title={`${variableLabel(v)} {${v}}`}
        >
          <span className="min-w-0 truncate">
            {variableLabel(v)} <span className="font-mono text-muted-foreground">{`{${v}}`}</span>
          </span>
        </Badge>
      ))}
    </div>
  )
}
