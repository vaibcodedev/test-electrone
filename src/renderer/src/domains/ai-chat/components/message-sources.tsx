import type { ReactElement } from 'react'
import { Database } from 'lucide-react'
import type { AiChatMessage } from '@shared/domain/ai-chat'
import { EntityRow } from '@/components/common/record/entity-link'

/** The records of the base an answer used: the cited ones, else everything the search found. */
export function MessageSources({ message }: { message: AiChatMessage }): ReactElement | null {
  if (!message.sources.length) return null
  const cited = message.sources.filter((s) => s.cited)
  const shown = cited.length ? cited : message.sources
  return (
    <section aria-label="Записи з бази" className="flex flex-col gap-1">
      <h3 className="flex items-center gap-1.5 text-caption font-semibold text-muted-foreground">
        <Database aria-hidden className="size-3.5" />
        {cited.length ? 'Джерела з бази' : 'Знайдено в базі'}
      </h3>
      {shown.map((s) => (
        <EntityRow
          key={`${s.ref.type}:${s.ref.id}`}
          item={{ ...s.ref, title: s.title, updatedAt: 0, deletedAt: null }}
          className="-mx-2.5"
        />
      ))}
    </section>
  )
}
