import type { ReactElement, ReactNode } from 'react'
import { ChevronLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { goBack } from '../../lib/route'

/** «Назад» and the title of a section or a record. */
export function ScreenHeader({
  title,
  back,
  children
}: {
  title: string
  /** Where «Назад» leads when there is no previous screen. */
  back: string
  children?: ReactNode
}): ReactElement {
  return (
    <header className="flex flex-col items-start gap-2">
      <Button variant="soft" size="lg" className="px-4" onClick={() => goBack(back)}>
        <ChevronLeft /> Назад
      </Button>
      <h1 className="selectable font-display text-headline wrap-anywhere">{title}</h1>
      {children}
    </header>
  )
}
