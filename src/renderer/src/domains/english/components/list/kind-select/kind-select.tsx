import type { ReactElement } from 'react'
import { WORD_KINDS, type EntryKind } from '@shared/domain/english'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { useFilterControlSize } from '@/components/common/data/filter-bar'
import { KIND_LABEL } from '../../../model/labels'

const ALL_KINDS = '__all'

/** «Тип» filter: every kind of word, and grammar rules apart from them. */
export function KindSelect({
  value,
  onChange
}: {
  value: EntryKind | undefined
  onChange: (kind: EntryKind | undefined) => void
}): ReactElement {
  // In the toolbar — the row's height (h-9).
  const size = useFilterControlSize()
  return (
    <Select
      value={value ?? ALL_KINDS}
      onValueChange={(v) => onChange(v === ALL_KINDS ? undefined : (v as EntryKind))}
    >
      {/* The look of «Усі стадії» beside it (ValueFilter): a soft pill, tinted stronger once a kind is chosen. */}
      <SelectTrigger
        size={size}
        variant="soft"
        className={cn(value && 'bg-foreground/12 hover:bg-foreground/16 dark:bg-foreground/12')}
        aria-label="Тип"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectItem value={ALL_KINDS}>Усі типи</SelectItem>
          {WORD_KINDS.map((k) => (
            <SelectItem key={k} value={k}>
              {KIND_LABEL[k]}
            </SelectItem>
          ))}
        </SelectGroup>
        <SelectSeparator />
        {/* Grammar rules apart from the words: their own filter, not «one more kind of word». */}
        <SelectGroup>
          <SelectItem value="rule">Граматика</SelectItem>
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
