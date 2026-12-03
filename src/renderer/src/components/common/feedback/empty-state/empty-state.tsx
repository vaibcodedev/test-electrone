import type { ReactElement, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Illustration, type IllustrationName, type IllustrationSize } from '../illustration'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle
} from '@/components/ui/empty'
import { Button } from '@/components/ui/button'

/**
 * Empty state (shadcn Empty): says what to do next, with the action right there. `cta` is the usual
 * action — a soft button (the lime one stays in the page header: one accent per screen); `variant: 'lime'`
 * only on a screen whose header has no lime button (focus screen, empty moodboard). `action` is for
 * anything else, e.g. a `subtle` button when the empty state sits inside a surface card. `cta.iconEnd` — an
 * icon after the label: the arrow of a move to another screen («До вакансій →», docs/design-system.md → Кнопки).
 */
export function EmptyState({
  icon: Icon,
  illustration,
  illustrationSize,
  title,
  hint,
  action,
  cta,
  className
}: {
  icon?: LucideIcon
  /** A 3D picture instead of the icon circle (docs/design-system.md → Иллюстрации). */
  illustration?: IllustrationName
  illustrationSize?: IllustrationSize
  title: string
  hint?: ReactNode
  action?: ReactNode
  cta?: {
    label: string
    icon?: LucideIcon
    iconEnd?: LucideIcon
    onClick: () => void
    disabled?: boolean
    variant?: 'soft' | 'lime'
  }
  className?: string
}): ReactElement {
  const CtaIcon = cta?.icon
  const CtaIconEnd = cta?.iconEnd
  return (
    <Empty className={cn('py-14', className)}>
      <EmptyHeader>
        {illustration ? (
          <EmptyMedia>
            <Illustration name={illustration} size={illustrationSize} />
          </EmptyMedia>
        ) : (
          Icon && (
            // A tint, not bg-surface: the circle stays visible on card and inside a surface card alike.
            <EmptyMedia variant="icon" className="size-14 rounded-full bg-foreground/7">
              <Icon className="size-6 text-muted-foreground" />
            </EmptyMedia>
          )
        )}
        <EmptyTitle className="text-lead font-medium">{title}</EmptyTitle>
        {hint && <EmptyDescription className="text-body">{hint}</EmptyDescription>}
      </EmptyHeader>
      {(action || cta) && (
        <EmptyContent>
          {cta && (
            <Button variant={cta.variant ?? 'soft'} disabled={cta.disabled} onClick={cta.onClick}>
              {CtaIcon && <CtaIcon />}
              {cta.label}
              {CtaIconEnd && <CtaIconEnd />}
            </Button>
          )}
          {action}
        </EmptyContent>
      )}
    </Empty>
  )
}
