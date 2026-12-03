import type { ReactElement } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import type { Faq } from '../../model/types'

/** One question: shadcn Collapsible with a full-width trigger; open state is controlled for deep links. */
export function FaqItem({
  faq,
  open,
  onOpenChange
}: {
  faq: Faq
  open: boolean
  onOpenChange: (open: boolean) => void
}): ReactElement {
  return (
    <Collapsible
      open={open}
      onOpenChange={onOpenChange}
      id={`faq-${faq.id}`}
      className="scroll-mt-4 rounded-2xl bg-card"
    >
      <CollapsibleTrigger asChild>
        <Button
          variant="ghost"
          className="h-auto w-full justify-between gap-4 rounded-2xl px-4 py-3 text-left text-body font-medium whitespace-normal"
        >
          {faq.q}
          <ChevronDown
            className={cn(
              'shrink-0 text-muted-foreground transition-transform',
              open && 'rotate-180'
            )}
          />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <p className="max-w-[70ch] px-4 pb-4 text-body leading-relaxed text-foreground/85">
          {faq.a}
        </p>
      </CollapsibleContent>
    </Collapsible>
  )
}
