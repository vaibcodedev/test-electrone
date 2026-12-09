import type { ReactElement } from 'react'
import { RefreshCw } from 'lucide-react'
import { SectionLabel } from '@/components/common/data/section-label'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { copyText } from '@/components/common/actions/copy-text'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { IconAction } from '@/components/common/actions/icon-action'
import type { PaletteState } from '../../../model/types'

export function Swatches({
  colors,
  state,
  onRecalc
}: {
  colors: string[]
  state: PaletteState
  onRecalc: () => void
}): ReactElement | null {
  const readOnly = useReadOnly()
  // Nothing to show while reading: the empty section hides like any empty field.
  if (!colors.length && readOnly) return null
  const empty =
    state === 'busy' ? (
      <span className="text-caption text-muted-foreground">Визначається…</span>
    ) : (
      <span className="flex items-center gap-1 text-caption text-muted-foreground">
        {state === 'failed' ? 'Не вдалося визначити кольори' : 'Кольори ще не визначено'}
        <IconAction
          label={state === 'failed' ? 'Спробувати ще' : 'Визначити кольори'}
          onClick={onRecalc}
        >
          <RefreshCw />
        </IconAction>
      </span>
    )
  return (
    <section className="flex flex-col gap-2">
      <SectionLabel
        action={
          colors.length > 0 && (
            <IconAction
              label="Перерахувати палітру"
              data-edit-only
              disabled={state === 'busy'}
              onClick={onRecalc}
            >
              <RefreshCw />
            </IconAction>
          )
        }
      >
        Палітра
      </SectionLabel>
      {colors.length ? (
        // The swatch buttons hang by their padding: the colours line up with the title's edge and start where any
        // value under a title does (docs/design-system.md §8).
        <div className="-mx-1.5 -mt-1.5 flex flex-wrap gap-1">
          {colors.map((c) => (
            <Tooltip key={c}>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  className="h-auto flex-col gap-1 rounded-2xl px-1.5 py-1.5"
                  aria-label={`Скопіювати ${c}`}
                  onClick={() => void copyText(c, `${c} скопійовано`)}
                >
                  <span
                    className="size-10 rounded-xl ring-1 ring-border"
                    style={{ background: c }}
                  />
                  <span className="font-mono text-meta font-normal text-muted-foreground">{c}</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>Скопіювати {c}</TooltipContent>
            </Tooltip>
          ))}
        </div>
      ) : (
        empty
      )}
    </section>
  )
}
