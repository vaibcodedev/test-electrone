import type { ReactElement } from 'react'
import { cn } from '@/lib/utils'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { CopyButton } from '@/components/common/actions/copy-button'

/**
 * Install command as a read-only shadcn InputGroup with copy. Nothing when empty: a dashed «not set» box read as
 * an input, and the row of cards keeps one height anyway (VirtualGrid + the footer's mt-auto).
 */
export function InstallCommand({
  cmd,
  onInk,
  className
}: {
  cmd: string
  onInk?: boolean
  className?: string
}): ReactElement | null {
  if (!cmd.trim()) return null
  return (
    <InputGroup
      onClick={(e) => e.stopPropagation()}
      className={cn(
        'h-8 font-mono',
        onInk ? 'bg-ink-foreground/8 text-ink-foreground' : 'bg-card',
        className
      )}
    >
      <InputGroupAddon
        className={cn('font-mono', onInk ? 'text-ink-accent' : 'text-muted-foreground')}
      >
        $
      </InputGroupAddon>
      <InputGroupInput
        readOnly
        value={cmd}
        aria-label="Команда встановлення"
        className="font-mono text-caption"
      />
      <InputGroupAddon align="inline-end">
        <CopyButton text={cmd} variant="ghost" size="xs" className="text-inherit" />
      </InputGroupAddon>
    </InputGroup>
  )
}
