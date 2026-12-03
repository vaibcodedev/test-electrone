import type { ReactElement } from 'react'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Illustration } from '@/components/common/feedback/illustration'
import type { GuideSection } from '../../model/types'

/** One section of the guide: title with «Відкрити розділ», the text and an optional picture beside it. */
export function GuideSectionCard({
  section: s,
  onOpenRoute
}: {
  section: GuideSection
  onOpenRoute: (route: string) => void
}): ReactElement {
  return (
    <Card id={s.id} className="scroll-mt-2">
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display flex items-center gap-3 text-headline leading-tight">
            <span className="grid size-10 place-items-center rounded-full bg-card">
              <s.icon className="size-6" />
            </span>
            {s.title}
          </h2>
          {s.route && (
            <Button variant="subtle" size="xs" onClick={() => onOpenRoute(s.route!)}>
              {s.route.startsWith('/settings') ? 'Відкрити налаштування' : 'Відкрити розділ'}{' '}
              <ArrowRight />
            </Button>
          )}
        </div>
        {s.illustration ? (
          <div className="@container">
            <Illustration
              name={s.illustration}
              size="lg"
              className="float-right ml-4 @max-lg:hidden"
            />
            <div className="flex flex-col gap-4">{s.body}</div>
          </div>
        ) : (
          s.body
        )}
      </CardContent>
    </Card>
  )
}
