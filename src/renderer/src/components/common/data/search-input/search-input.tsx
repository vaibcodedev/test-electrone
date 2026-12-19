import { memo, useRef, type ReactElement } from 'react'
import { Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput
} from '@/components/ui/input-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useInFilterRow } from '@/components/common/data/filter-bar'

/** Search field (shadcn InputGroup) with clear button and Esc to clear. */
export const SearchInput = memo(function SearchInput({
  value,
  onChange,
  placeholder = 'Пошук',
  className,
  autoFocus
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  className?: string
  autoFocus?: boolean
}): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null)
  const inRow = useInFilterRow()
  return (
    // One width on every screen (docs/design-system.md → «Панель сторінки»); shrinks instead of overflowing a narrow
    // row. In a page's toolbar it is as tall as the row (the group's own h-9), elsewhere (a dialog, a tab) h-8.
    <InputGroup className={cn('w-72 max-w-full shrink', !inRow && 'h-8', className)}>
      <InputGroupAddon>
        <Search />
      </InputGroupAddon>
      <InputGroupInput
        ref={inputRef}
        data-page-search
        // searchbox, not type="search": Chromium would draw its own ✕ next to ours.
        role="searchbox"
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        // The placeholder disappears while typing; the field keeps its name.
        aria-label={placeholder}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && value) {
            e.stopPropagation()
            onChange('')
          }
        }}
      />
      {value && (
        <InputGroupAddon align="inline-end">
          <Tooltip>
            <TooltipTrigger asChild>
              <InputGroupButton
                size="icon-xs"
                aria-label="Очистити пошук"
                // The ✕ goes away with the text: focus returns to the field instead of falling to body.
                onClick={() => {
                  onChange('')
                  inputRef.current?.focus()
                }}
              >
                <X />
              </InputGroupButton>
            </TooltipTrigger>
            <TooltipContent>Очистити · Esc</TooltipContent>
          </Tooltip>
        </InputGroupAddon>
      )}
    </InputGroup>
  )
})
