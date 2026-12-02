import { type ReactElement } from 'react'
import { type MessageTemplate } from '@shared/domain/freelance'
import { fmtPercent, plural } from '@/lib/format/format'
import { SectionLabel } from '@/components/common/data/section-label'

/** What the template brought: how often it went into proposals and how many of them got a reply or a contract. */
export function TemplateResults({ t }: { t: MessageTemplate }): ReactElement | null {
  if (!t.usedIn && !t.copyCount) return null
  const share = (n: number, tone?: string): ReactElement => (
    <>
      {n} з {t.usedIn} · <span className={tone}>{fmtPercent((n / t.usedIn) * 100)}</span>
    </>
  )
  return (
    <section className="flex flex-col gap-2">
      <SectionLabel>Результати</SectionLabel>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2 text-body">
        {t.usedIn > 0 && (
          <>
            <dt className="text-caption text-muted-foreground">У відгуках</dt>
            <dd className="tabular-nums">{t.usedIn}</dd>
            <dt className="text-caption text-muted-foreground">Відповіли</dt>
            <dd className="tabular-nums">{share(t.replied)}</dd>
            <dt className="text-caption text-muted-foreground">Контракти</dt>
            <dd className="tabular-nums">{share(t.hired, 'text-success')}</dd>
          </>
        )}
        {t.copyCount > 0 && (
          <>
            <dt className="text-caption text-muted-foreground">Скопійовано</dt>
            <dd className="tabular-nums">
              {t.copyCount} {plural(t.copyCount, ['раз', 'рази', 'разів'])}
            </dd>
          </>
        )}
      </dl>
    </section>
  )
}
