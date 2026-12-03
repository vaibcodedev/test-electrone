import type { ReactElement } from 'react'
import { Info } from 'lucide-react'
import { IconAction } from '@/components/common/actions/icon-action'
import { Badge } from '@/components/ui/badge'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { PREVIEW_IMPORTS } from '../../model/starter'

/** What the sandboxed preview can import: next to «Живе прев’ю», where it is needed while writing the code. */
export function PreviewImportsInfo(): ReactElement {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <IconAction label="Що доступно в прев’ю">
          <Info />
        </IconAction>
      </PopoverTrigger>
      <PopoverContent align="start" className="flex w-80 flex-col gap-3">
        <div className="flex flex-wrap gap-1">
          {PREVIEW_IMPORTS.map((m) => (
            <Badge key={m} variant="outline" className="font-mono text-meta font-normal">
              {m}
            </Badge>
          ))}
        </div>
        <p className="text-caption leading-relaxed text-muted-foreground">
          Tailwind-класи працюють. Покажеться <code className="font-mono">export default</code> або
          компонент з іменем App / Demo / Preview чи виклик{' '}
          <code className="font-mono">render(&lt;X /&gt;)</code>.
        </p>
      </PopoverContent>
    </Popover>
  )
}
