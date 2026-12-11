import type { ReactElement } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Item } from '@/components/ui/item'
import { useAdd } from '../../lib/add-context'
import { opText } from '../../model/outbox-text'
import { pendingMark, type PendingItem } from '../../model/pending'
import { CopyButton } from '../copy-button'
import { Marks } from '../marks'

/**
 * Something added on this phone, at the top of its section, drawn like a record card: what it is, its sum, and where it
 * stands — «Чекає на Vault», «Додано у Vault» (with Vault's remark), or «Не додано» with Vault's reason, its text to
 * copy and «Прибрати». A change of a record reads «Збережено у Vault» / «Не збережено».
 */
export function PendingCard({ item }: { item: PendingItem }): ReactElement {
  const add = useAdd()
  return (
    <Item
      variant="muted"
      className="flex-col flex-nowrap items-stretch gap-3 rounded-3xl p-4"
      data-pending={item.state}
    >
      <div className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h3 className="line-clamp-2 text-body font-semibold wrap-anywhere">{item.title}</h3>
          {item.hint && <p className="text-caption text-muted-foreground">{item.hint}</p>}
        </div>
        {item.aside && (
          <span className="max-w-2/5 shrink-0 text-right text-body font-semibold tabular-nums">
            {item.aside}
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <Marks marks={[pendingMark(item)]} />
      </div>
      {item.message && (
        <p
          role={item.state === 'rejected' ? 'alert' : undefined}
          className={cn(
            'text-body wrap-anywhere',
            item.state === 'rejected' ? 'text-destructive' : 'text-muted-foreground'
          )}
        >
          {item.message}
        </p>
      )}
      {/* The buttons fill their row, also when a narrow phone puts each on its own. */}
      {item.state === 'rejected' && (
        <div className="flex flex-wrap gap-2 *:grow">
          <CopyButton text={opText(item.op)} />
          <Button variant="soft" size="lg" onClick={() => add?.dismiss(item.id)}>
            <X /> Прибрати
          </Button>
        </div>
      )}
    </Item>
  )
}
