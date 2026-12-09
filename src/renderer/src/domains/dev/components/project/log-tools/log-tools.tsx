import type { ReactElement, ReactNode } from 'react'
import { Copy, Eraser, ListOrdered, Search, TextWrap } from 'lucide-react'
import { Toggle } from '@/components/ui/toggle'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { IconAction } from '@/components/common/actions/icon-action'

function ToolToggle({
  label,
  pressed,
  onPressedChange,
  shortcut,
  children
}: {
  label: string
  pressed: boolean
  onPressedChange: (pressed: boolean) => void
  shortcut?: string
  children: ReactNode
}): ReactElement {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Toggle
          variant="code"
          size="icon-xs"
          aria-label={label}
          pressed={pressed}
          onPressedChange={onPressedChange}
        >
          {children}
        </Toggle>
      </TooltipTrigger>
      <TooltipContent>{shortcut ? `${label} · ${shortcut}` : label}</TooltipContent>
    </Tooltip>
  )
}

/** The tools of the log: search, wrapping, line numbers, copy, clear. Icons with names, in the terminal's colours. */
export function LogTools({
  searching,
  onSearchingChange,
  wrap,
  onWrapChange,
  numbers,
  onNumbersChange,
  empty,
  onCopy,
  onClear
}: {
  searching: boolean
  onSearchingChange: (open: boolean) => void
  wrap: boolean
  onWrapChange: (wrap: boolean) => void
  numbers: boolean
  onNumbersChange: (numbers: boolean) => void
  /** The log has no lines: nothing to copy or clear. */
  empty: boolean
  onCopy: () => void
  onClear: () => void
}): ReactElement {
  return (
    <div className="flex shrink-0 items-center gap-2" role="toolbar" aria-label="Інструменти логу">
      <ToolToggle
        label="Пошук у логу"
        shortcut="Ctrl+F"
        pressed={searching}
        onPressedChange={onSearchingChange}
      >
        <Search />
      </ToolToggle>
      <ToolToggle label="Переносити довгі рядки" pressed={wrap} onPressedChange={onWrapChange}>
        <TextWrap />
      </ToolToggle>
      <ToolToggle label="Номери рядків" pressed={numbers} onPressedChange={onNumbersChange}>
        <ListOrdered />
      </ToolToggle>
      <IconAction
        label="Копіювати виділене або весь лог"
        variant="code"
        disabled={empty}
        onClick={onCopy}
      >
        <Copy />
      </IconAction>
      <IconAction label="Очистити лог" variant="code" disabled={empty} onClick={onClear}>
        <Eraser />
      </IconAction>
    </div>
  )
}
