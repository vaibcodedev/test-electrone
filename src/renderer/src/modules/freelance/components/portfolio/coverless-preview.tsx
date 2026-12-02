import { type ReactElement } from 'react'
import { BriefcaseBusiness } from 'lucide-react'
import { type PortfolioCase } from '@shared/domain/freelance'
import { mdPreview } from '@/lib/format/format'

export function CoverlessPreview({ c }: { c: PortfolioCase }): ReactElement {
  const text = mdPreview(c.result || c.problem || c.whatDone)
  // Nothing to show: one quiet line, not an icon alone in a big empty frame.
  if (!text)
    return (
      <div className="flex size-full items-center justify-center gap-1.5 p-3 text-caption text-muted-foreground">
        <BriefcaseBusiness className="size-3.5 shrink-0" />
        Немає опису й скріншота
      </div>
    )
  return (
    <div className="flex size-full flex-col items-center justify-center gap-2 p-3">
      <div className="rounded-xl bg-foreground/[0.07] p-2 text-muted-foreground">
        <BriefcaseBusiness className="size-4" />
      </div>
      <p className="line-clamp-4 text-caption text-muted-foreground">{text}</p>
    </div>
  )
}
