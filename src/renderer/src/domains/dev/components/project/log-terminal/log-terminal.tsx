import { useCallback, useRef, type KeyboardEvent, type ReactElement } from 'react'
import type { RunningScript } from '@shared/domain/dev'
import { focusIfAble } from '@/lib/ui/focus'
import { cn } from '@/lib/utils'
import { copyText } from '@/components/common/actions/copy-text'
import { logText, type LogBuffer } from '../../../model/log-rows'
import { LogBody } from '../log-body'
import { LogHeader } from '../log-header'
import { LogSearch } from '../log-search'
import { LogTools } from '../log-tools'
import type { LogLoad } from '../log-view/use-run-log'
import { useLogPrefs } from './use-log-prefs'
import { useLogSearch } from './use-log-search'

/**
 * A script's output as in a terminal: dark in both themes, the program's own colours, a title bar with the run's
 * state and the tools (search, wrapping, numbers, copy, clear), a find box over the corner (Ctrl+F).
 */
export function LogTerminal({
  run,
  buffer,
  load,
  onRetry,
  onClear,
  onStop,
  className
}: {
  run: RunningScript
  buffer: LogBuffer
  load: LogLoad
  onRetry: () => void
  onClear: () => void
  onStop: () => void
  className?: string
}): ReactElement {
  const bodyRef = useRef<HTMLDivElement>(null)
  const root = useRef<HTMLElement>(null)
  const [prefs, setPrefs] = useLogPrefs()
  const search = useLogSearch(buffer.rows)
  const getText = useCallback(() => logText(buffer.rows), [buffer.rows])

  const copy = (): void => {
    const selection = window.getSelection()
    const picked =
      selection && !selection.isCollapsed && bodyRef.current?.contains(selection.anchorNode)
        ? selection.toString()
        : ''
    void copyText(picked || getText(), picked ? 'Виділене скопійовано' : 'Лог скопійовано')
  }

  const onKeyDown = (e: KeyboardEvent<HTMLElement>): void => {
    // Ctrl+F on the physical key (the Ukrainian layout has «а» there): the find box of the log, not the page's.
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyF') {
      e.preventDefault()
      if (search.open) focusIfAble(root.current?.querySelector('[data-log-search] input'))
      else search.setOpen(true)
    }
  }
  const closeSearch = (): void => {
    search.setOpen(false)
    focusIfAble(bodyRef.current)
  }

  return (
    <section
      ref={root}
      data-terminal
      aria-label={`Лог скрипта ${run.script}`}
      onKeyDown={onKeyDown}
      className={cn(
        'flex min-h-0 flex-col overflow-hidden rounded-2xl bg-(--code-bg) text-(--code-fg)',
        className
      )}
    >
      <div className="@container/log">
        <LogHeader run={run} lines={buffer.rows.length} capped={buffer.capped} onStop={onStop}>
          <LogTools
            searching={search.open}
            onSearchingChange={search.setOpen}
            wrap={prefs.wrap}
            onWrapChange={(wrap) => setPrefs({ wrap })}
            numbers={prefs.numbers}
            onNumbersChange={(numbers) => setPrefs({ numbers })}
            empty={buffer.rows.length === 0}
            onCopy={copy}
            onClear={onClear}
          />
        </LogHeader>
      </div>
      <LogBody
        bodyRef={bodyRef}
        rows={buffer.rows}
        dropped={buffer.dropped}
        load={load}
        running={run.status === 'running'}
        wrap={prefs.wrap}
        numbers={prefs.numbers}
        matches={search.byRow}
        active={search.activeMatch}
        reveal={search.reveal}
        getText={getText}
        onRetry={onRetry}
      >
        {search.open && (
          <LogSearch
            query={search.query}
            onQueryChange={search.setQuery}
            count={search.matches.length}
            active={search.active}
            capped={search.capped}
            onNext={search.next}
            onPrev={search.prev}
            onClose={closeSearch}
          />
        )}
      </LogBody>
    </section>
  )
}
