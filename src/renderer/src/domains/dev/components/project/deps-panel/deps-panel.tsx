import type { ReactElement } from 'react'
import { CircleAlert, CircleCheck, PackageSearch, RefreshCw } from 'lucide-react'
import type { DepsReport } from '@shared/domain/dev-deps'
import { fmtDateTime, fmtRelative } from '@/lib/format/format'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from '@/components/ui/item'
import { SectionLabel } from '@/components/common/data/section-label'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { depsClean } from '../../../model/deps'
import { DepsStats } from '../deps-stats'
import { OutdatedTable } from '../outdated-table'

/** «Перевірити …» with a spinner while npm works: the same button, so nothing around it moves. */
function CheckButton({
  checking,
  label,
  variant,
  onCheck
}: {
  checking: boolean
  label: string
  variant: 'outline' | 'soft'
  onCheck: () => void
}): ReactElement {
  return (
    <Button
      size={variant === 'soft' ? 'default' : 'xs'}
      variant={variant}
      disabled={checking}
      onClick={onCheck}
    >
      {checking ? <Spinner /> : <RefreshCw />}
      {checking ? 'Перевіряю…' : label}
    </Button>
  )
}

/**
 * «Залежності» of a project. Never checked — an empty state that says what runs and «Перевірити». Checked — three
 * tiles (outdated · vulnerabilities · critical, colour only where it is not zero) or the positive «Усе актуально»,
 * a quiet «Перевірено 3 дні тому», what a command could not say, and the table of outdated packages. A failed check
 * (no npm, no network) is a row with «Спробувати ще»; the last result stays under it. Only `npm outdated` and
 * `npm audit` run (read-only), and the result stays on the project, so opening it never runs npm.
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
  if (!hasPackage && !report)
    return (
      <EmptyState
        icon={PackageSearch}
        title="Перевіряти нічого"
        hint="У папці проєкту немає package.json."
        className="py-10"
      />
    )
  return (
    <section className="flex flex-col gap-3" data-deps-panel>
      <SectionLabel
        action={
          report &&
          !error && (
            <CheckButton
              checking={checking}
              label="Перевірити ще раз"
              variant="outline"
              onCheck={onCheck}
            />
          )
        }
      >
        Залежності npm
      </SectionLabel>
      {error && (
        <Item variant="muted" size="sm" role="status" data-deps-error>
          <ItemContent className="min-w-0">
            <ItemTitle className="w-full items-start">
              <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-destructive" />
              <span className="min-w-0">{error}</span>
            </ItemTitle>
          </ItemContent>
          <ItemActions className="pl-6">
            <CheckButton
              checking={checking}
              label="Спробувати ще"
              variant="outline"
              onCheck={onCheck}
            />
          </ItemActions>
        </Item>
      )}
      {!report ? (
        !error && (
          <EmptyState
            icon={PackageSearch}
            title="Залежності ще не перевірено"
            hint="Vault запустить у папці проєкту лише npm outdated і npm audit: покаже застарілі пакети й відомі вразливості, нічого не встановлюючи й не змінюючи. npm audit надсилає список залежностей у реєстр npm, секрети з оточення не передаються."
            action={
              <CheckButton
                checking={checking}
                label="Перевірити"
                variant="soft"
                onCheck={onCheck}
              />
            }
            className="py-10"
          />
        )
      ) : (
        <div className="flex flex-col gap-2">
          {depsClean(report) ? (
            <Item variant="muted" size="sm" data-deps-clean>
              <ItemContent className="min-w-0">
                <ItemTitle className="w-full">
                  <CircleCheck aria-hidden className="size-4 shrink-0 text-success" />
                  Усе актуально
                </ItemTitle>
                <ItemDescription className="pl-6 text-caption">
                  Застарілих пакетів і відомих вразливостей немає
                </ItemDescription>
              </ItemContent>
            </Item>
          ) : (
            <DepsStats report={report} />
          )}
          <p
            className="text-caption text-muted-foreground"
            title={fmtDateTime(report.checkedAt)}
            data-deps-checked
          >
            Перевірено {fmtRelative(report.checkedAt)}
          </p>
          {(report.outdatedError || report.auditError) && (
            <ul className="flex flex-col gap-1 text-caption text-muted-foreground">
              {report.outdatedError && <li>npm outdated: {report.outdatedError}</li>}
              {report.auditError && <li>npm audit: {report.auditError}</li>}
            </ul>
          )}
        </div>
      )}
      {!!report?.outdated?.length && <OutdatedTable packages={report.outdated} />}
    </section>
  )
}
