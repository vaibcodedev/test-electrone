import type { ReactElement } from 'react'
import { ArrowRight } from 'lucide-react'
import { situationLabel, templateVersions, type MessageTemplate } from '@shared/domain/freelance'
import { fmtPercent, plural } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { ItemDescription } from '@/components/ui/item'
import { FavoriteMark } from '@/components/common/record/favorite-mark'
import { MissingText } from '@/components/common/feedback/missing-text'
import { NO_TEMPLATE_TEXT } from '../../../model/constants'
import { versionNames, versionSummary } from '../../../model/template-versions'
import { PurposeBadge } from '../purpose-badge'

/** A template in the list column; `active` is the open one (ink row). */
export function TemplateRow({
  t,
  active,
  showSituation
}: {
  t: MessageTemplate
  active: boolean
  /** With a situation filter on, the situation would only repeat the chip. */
  showSituation: boolean
}): ReactElement {
  return (
    <div className="flex items-start gap-3">
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-body font-medium">{t.title}</span>
          <FavoriteMark entity={{ type: 'template', id: t.id }} onInk={active} />
        </div>
        {t.situation === 'small_talk' && (t.trigger || t.body) ? (
          <ItemDescription className="mt-1 line-clamp-2 text-caption">
            {t.trigger || '—'}{' '}
            <ArrowRight className="inline size-4 align-[-3px]" aria-label="відповідь" />{' '}
            {t.body || '—'}
          </ItemDescription>
        ) : t.body ? (
          <ItemDescription className="mt-1 line-clamp-2 text-caption">{t.body}</ItemDescription>
        ) : (
          <div className="mt-1 text-caption">
            <MissingText onInk={active}>{NO_TEMPLATE_TEXT}</MissingText>
          </div>
        )}
        {/* Badges wrap to a second line rather than squeeze the situation into a circle. */}
        <div className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <PurposeBadge purpose={t.purpose} onInk={active} />
          {/* With a situation filter on, the situation would only repeat the chip. */}
          {showSituation && (
            <Badge
              variant="soft"
              truncate
              className={cn('max-w-40', active && 'bg-ink-foreground/12 text-ink-foreground')}
            >
              {situationLabel(t.situation)}
            </Badge>
          )}
          {/* Several text versions: their names («Українська · English») or, for many, the count. */}
          {versionNames(templateVersions(t)) && (
            <Badge
              variant="outline"
              className={cn(active && 'bg-ink-foreground/12 text-ink-foreground')}
              title={versionNames(templateVersions(t)) ?? undefined}
            >
              {versionSummary(templateVersions(t))}
            </Badge>
          )}
        </div>
      </div>
      {t.usedIn > 0 && (
        // The row is a button: a title, not a Tooltip. On the ink row — a tint, not lime.
        <Badge
          variant="soft"
          className={cn('shrink-0', active && 'bg-ink-foreground/12 text-ink-foreground')}
          title={`Контракти: ${t.hired} з ${t.usedIn} ${plural(t.usedIn, ['відгуку', 'відгуків', 'відгуків'])}`}
        >
          Контракти {fmtPercent((t.hired / t.usedIn) * 100)}
        </Badge>
      )}
    </div>
  )
}
