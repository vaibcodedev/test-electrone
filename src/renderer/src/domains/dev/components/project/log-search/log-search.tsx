import type { KeyboardEvent, ReactElement } from 'react'
import { ChevronDown, ChevronUp, Search, X } from 'lucide-react'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput
} from '@/components/ui/input-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { searchCounter } from '../../../model/log-labels'

/**
 * Find box over the top right corner of the log (as in a terminal): Enter goes to the next match, Shift+Enter to
 * the previous one, Esc closes it. The field takes focus when it opens.
 */
export function LogSearch({
  query,
  onQueryChange,
  count,
  active,
  capped,
  onNext,
  onPrev,
  onClose
}: {
  query: string
  onQueryChange: (query: string) => void
  /** Matches found, and which of them is current (0-based). */
  count: number
  active: number
  capped: boolean
  onNext: () => void
  onPrev: () => void
  onClose: () => void
}): ReactElement {
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Enter') {
      e.preventDefault()
      if (e.shiftKey) onPrev()
      else onNext()
    } else if (e.key === 'Escape') {
      // The panel behind (a record, a dialog) must not also close.
      e.stopPropagation()
      onClose()
    }
  }
  const counter = searchCounter(query, count, active, capped)
  return (
    <InputGroup
      data-log-search
      className="absolute top-2 right-4 z-10 h-8 w-80 max-w-[calc(100%-2rem)] bg-popover text-popover-foreground shadow-md"
    >
      <InputGroupAddon>
        <Search />
      </InputGroupAddon>
      <InputGroupInput
        autoFocus
        role="searchbox"
        aria-label="Пошук у логу"
        placeholder="Пошук у логу"
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        onKeyDown={onKeyDown}
      />
      <InputGroupAddon align="inline-end" className="gap-0.5">
        {counter && (
          <span
            role="status"
            className="px-1 text-meta whitespace-nowrap text-muted-foreground tabular-nums"
          >
            {counter}
          </span>
        )}
        <Tooltip>
          <TooltipTrigger asChild>
            <InputGroupButton
              size="icon-xs"
              aria-label="Попередній збіг"
              disabled={count === 0}
              onClick={onPrev}
            >
              <ChevronUp />
            </InputGroupButton>
          </TooltipTrigger>
          <TooltipContent>Попередній збіг · Shift+Enter</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <InputGroupButton
              size="icon-xs"
              aria-label="Наступний збіг"
              disabled={count === 0}
              onClick={onNext}
            >
              <ChevronDown />
            </InputGroupButton>
          </TooltipTrigger>
          <TooltipContent>Наступний збіг · Enter</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <InputGroupButton size="icon-xs" aria-label="Закрити пошук" onClick={onClose}>
              <X />
            </InputGroupButton>
          </TooltipTrigger>
          <TooltipContent>Закрити · Esc</TooltipContent>
        </Tooltip>
      </InputGroupAddon>
    </InputGroup>
  )
}
