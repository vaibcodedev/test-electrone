import { useState, type ReactElement } from 'react'
import { Check, Copy } from 'lucide-react'
import { copyText } from '../copy-text'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

const ICON_SIZE = { xs: 'icon-xs', sm: 'icon-sm', default: 'icon' } as const

/** Copies text via the main process clipboard. `onCopied` (only after a successful copy) lets modules count usage. */
export function CopyButton({
  text,
  label,
  message,
  onCopied,
  className,
  variant = 'soft',
  size = 'sm'
}: {
  text: string
  label?: string
  /** Toast after copying («Промт скопійовано»); «Скопійовано» by default. */
  message?: string
  onCopied?: () => void
  className?: string
  variant?: 'soft' | 'subtle' | 'lime' | 'default' | 'ghost' | 'code'
  size?: 'sm' | 'icon-sm' | 'xs' | 'default'
}): ReactElement {
  const [done, setDone] = useState(false)
  const button = (
    <Button
      type="button"
      variant={variant}
      // Without a label the button is a square icon button of the same height.
      size={label || size === 'icon-sm' ? size : ICON_SIZE[size]}
      className={className}
      aria-label={label ? undefined : 'Скопіювати'}
      onClick={async (e) => {
        e.stopPropagation()
        if (!(await copyText(text, message))) return
        onCopied?.()
        setDone(true)
        setTimeout(() => setDone(false), 1400)
      }}
    >
      {done ? <Check /> : <Copy />}
      {label}
    </Button>
  )
  if (label) return button
  // Icon only: the name is spoken (aria-label) and shown (Tooltip), like every icon button.
  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent>Скопіювати</TooltipContent>
    </Tooltip>
  )
}
