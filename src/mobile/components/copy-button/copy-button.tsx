import { useState, type ReactElement } from 'react'
import { Check, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

/**
 * «Скопіювати» with a tick for a moment after it. `code` — a round icon button on a code block (ink in both themes),
 * named for screen readers; a 44px target either way.
 */
export function CopyButton({
  text,
  variant = 'soft'
}: {
  text: string
  variant?: 'soft' | 'code'
}): ReactElement {
  const [copied, setCopied] = useState(false)
  const copy = async (): Promise<void> => {
    await navigator.clipboard.writeText(text)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }
  if (variant === 'code')
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="code"
            size="icon-lg"
            aria-label={copied ? 'Скопійовано' : 'Скопіювати'}
            onClick={() => void copy()}
          >
            {copied ? <Check /> : <Copy />}
          </Button>
        </TooltipTrigger>
        <TooltipContent>Скопіювати</TooltipContent>
      </Tooltip>
    )
  return (
    <Button size="lg" variant="soft" className="self-start" onClick={() => void copy()}>
      {copied ? <Check /> : <Copy />}
      {copied ? 'Скопійовано' : 'Скопіювати'}
    </Button>
  )
}
