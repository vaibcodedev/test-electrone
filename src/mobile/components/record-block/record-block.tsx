import type { ReactElement } from 'react'
import { Circle, CircleCheck } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import type { Block, CheckItem, Fact } from '../../model/types'
import { CopyButton } from '../copy-button'
import { SafeMarkdown } from '../safe-markdown'

const heading = (label?: string): ReactElement | null =>
  label ? <h2 className="px-1 text-caption text-muted-foreground">{label}</h2> : null

const checklist = (items: CheckItem[]): ReactElement => (
  <ul className="flex flex-col gap-3">
    {items.map((item, i) => (
      <li key={i} className="flex flex-col gap-2">
        {item.section && item.section !== items[i - 1]?.section && (
          <h2 className="pt-2 text-caption text-muted-foreground">{item.section}</h2>
        )}
        <div className="flex items-start gap-3">
          {item.done ? (
            <CircleCheck aria-label="Виконано" className="mt-0.5 size-5 shrink-0 text-success" />
          ) : (
            <Circle aria-label="Не виконано" className="mt-0.5 size-5 shrink-0 opacity-50" />
          )}
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className={cn('selectable text-lead wrap-anywhere', item.done && 'opacity-60')}>
              {item.text}
            </span>
            {item.hint && (
              <span className="text-caption whitespace-pre-wrap text-muted-foreground">
                {item.hint}
              </span>
            )}
          </div>
        </div>
      </li>
    ))}
  </ul>
)

const factList = (rows: Fact[]): ReactElement => (
  <dl className="flex flex-col gap-3">
    {rows.map((row) => (
      <div key={row.label} className="flex flex-col gap-0.5">
        <dt className="text-caption text-muted-foreground">{row.label}</dt>
        <dd className="selectable text-lead wrap-anywhere">
          {row.href ? (
            <a
              href={row.href}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-4"
            >
              {row.value}
            </a>
          ) : (
            row.value
          )}
        </dd>
      </div>
    ))}
  </dl>
)

/** One block of a record: label–value rows, markdown, text to copy or a checklist. */
export function RecordBlock({ block }: { block: Block }): ReactElement {
  if (block.type === 'checklist') return checklist(block.items)
  if (block.type === 'markdown')
    return (
      <section className="flex flex-col gap-2">
        {heading(block.label)}
        <div className="px-1">
          <SafeMarkdown source={block.text} />
        </div>
        {block.copy && <CopyButton text={block.text} />}
      </section>
    )
  return (
    <section className="flex flex-col gap-2">
      {heading(block.label)}
      <Card className="rounded-2xl py-4">
        <CardContent className="flex flex-col gap-3 px-4">
          {block.type === 'code' ? (
            <>
              <p className="selectable text-lead whitespace-pre-wrap wrap-anywhere">{block.text}</p>
              <CopyButton text={block.text} />
            </>
          ) : (
            factList(block.rows)
          )}
        </CardContent>
      </Card>
    </section>
  )
}
