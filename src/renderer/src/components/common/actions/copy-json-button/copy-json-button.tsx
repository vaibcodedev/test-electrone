import { memo, useState, type ReactElement } from 'react'
import { Braces } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { copyLoadedJson } from './copy-json'

/**
 * Small header action: copy records as import-compatible JSON. `getData` may be async — a paged list should
 * fetch everything, not copy only the 100 rows loaded so far.
 */
export const CopyJsonButton = memo(function CopyJsonButton({
  getData,
  what,
  disabled
}: {
  getData: () => unknown | Promise<unknown>
  what: string
  disabled?: boolean
}): ReactElement | null {
  // A full list is fetched first: while it loads a second click must not start a second request and toast.
  const [busy, setBusy] = useState(false)
  // Nothing to copy: no button rather than a disabled icon whose tooltip can't open.
  if (disabled) return null
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Скопіювати як JSON"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            try {
              await copyLoadedJson(getData, what)
            } finally {
              setBusy(false)
            }
          }}
        >
          <Braces />
        </Button>
      </TooltipTrigger>
      <TooltipContent>Скопіювати як JSON — той самий формат, що й імпорт</TooltipContent>
    </Tooltip>
  )
})
