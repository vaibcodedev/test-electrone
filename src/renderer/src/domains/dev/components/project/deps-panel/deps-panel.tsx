import type { ReactElement } from 'react'
import { CircleAlert, CircleCheck, PackageSearch, RefreshCw, ShieldAlert } from 'lucide-react'
import type { DepsReport } from '@shared/domain/dev-deps'
import { fmtDateTime, fmtRelative } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { SectionLabel } from '@/components/common/data/section-label'
import { depsSummary } from '../../../model/deps'
import { OutdatedTable } from '../outdated-table'

/**
 * «Перевірити залежності»: the headline «N пакетів застаріли · M відомих вразливостей (K критичних)», when it was
 * checked, and the table of outdated packages. Only `npm outdated` and `npm audit` run (read-only); the last result
 * stays on the project, so opening it never runs npm. A failed check is said beside the button.
 */
export function DepsPanel({
  report,
  hasPackage,
  checking,
  error,
  onCheck
}: {
  report: DepsReport | null
  /** The folder has a package.json: without it there is nothing to check. */
  hasPackage: boolean
  checking: boolean
  error: string | null
  onCheck: () => void
}): ReactElement {
  const v = report?.vulnerabilities
  const alarm = !!v && v.critical + v.high > 0
  const clean = !!report && report.outdated?.length === 0 && v?.total === 0
  const Icon = alarm ? ShieldAlert : clean ? CircleCheck : PackageSearch
  return (
    <section className="flex flex-col gap-3" data-deps-panel>
      <SectionLabel
        action={
          <Button size="xs" variant="outline" disabled={checking || !hasPackage} onClick={onCheck}>
            {checking ? <Spinner /> : <RefreshCw />}
            {checking ? 'Перевіряю…' : report ? 'Перевірити ще раз' : 'Перевірити залежності'}
          </Button>
        }
      >
        Залежності npm
      </SectionLabel>
      {error && (
        <p role="status" className="flex items-start gap-1.5 text-caption text-destructive">
          <CircleAlert className="mt-0.5 size-3 shrink-0" /> {error}
        </p>
      )}
      {!report ? (
        <p className="text-caption leading-relaxed text-muted-foreground">
          {hasPackage
            ? 'Vault запустить у папці проєкту лише npm outdated і npm audit: покаже застарілі пакети й відомі вразливості, нічого не встановлюючи й не змінюючи.'
            : 'У папці немає package.json — перевіряти нічого.'}
        </p>
      ) : (
        <>
          <div className="flex items-start gap-2.5">
            <Icon
              className={cn(
                'mt-0.5 size-4 shrink-0',
                alarm ? 'text-destructive' : clean ? 'text-success' : 'text-muted-foreground'
              )}
            />
            <div className="flex min-w-0 flex-col gap-0.5">
              <p className="text-body font-medium" data-deps-summary>
                {depsSummary(report)}
              </p>
              <p
                className="text-caption text-muted-foreground"
                title={fmtDateTime(report.checkedAt)}
              >
                Перевірено {fmtRelative(report.checkedAt)}
              </p>
            </div>
          </div>
          {(report.outdatedError || report.auditError) && (
            <ul className="flex flex-col gap-1 text-caption text-muted-foreground">
              {report.outdatedError && <li>npm outdated: {report.outdatedError}</li>}
              {report.auditError && <li>npm audit: {report.auditError}</li>}
            </ul>
          )}
          {!!report.outdated?.length && <OutdatedTable packages={report.outdated} />}
        </>
      )}
    </section>
  )
}
