import type { ReactElement } from 'react'
import type { Block } from '../../model/types'
import { ChecklistView } from '../checklist-view'
import { CodeView } from '../code-view'
import { CopyButton } from '../copy-button'
import { FactList } from '../fact-list'
import { FigureTiles } from '../figure-tiles'
import { HeroCard } from '../hero-card'
import { LedgerList } from '../ledger-list'
import { ProgressTile } from '../progress-tile'
import { SafeMarkdown } from '../safe-markdown'
import { TemplateFill } from '../template-fill'

/** One block of a record, drawn the way Vault draws that part of a record while reading. */
export function RecordBlock({ block }: { block: Block }): ReactElement {
  switch (block.type) {
    case 'facts':
      return <FactList rows={block.rows} label={block.label} />
    case 'template':
      return <TemplateFill versions={block.versions} />
    case 'checklist':
      return <ChecklistView items={block.items} tick={block.tick} />
    case 'code':
      return <CodeView text={block.text} label={block.label} lang={block.lang} />
    case 'text':
      return block.copy === false ? (
        <section className="flex flex-col gap-2">
          {block.label && (
            <h2 className="text-caption leading-snug font-semibold text-muted-foreground">
              {block.label}
            </h2>
          )}
          <p className="selectable text-body leading-relaxed whitespace-pre-wrap wrap-anywhere">
            {block.text}
          </p>
        </section>
      ) : (
        <CodeView text={block.text} label={block.label} />
      )
    case 'hero':
      return (
        <HeroCard
          label={block.label}
          value={block.value}
          aside={block.aside}
          caption={block.caption}
          progress={block.progress}
          note={block.note}
        />
      )
    case 'figures':
      return <FigureTiles items={block.items} label={block.label} />
    case 'progress':
      return <ProgressTile progress={block.progress} />
    case 'ledger':
      return <LedgerList label={block.label} rows={block.rows} note={block.note} />
    case 'markdown':
      return (
        <section className="flex flex-col gap-2">
          {block.label && (
            <h2 className="text-caption leading-snug font-semibold text-muted-foreground">
              {block.label}
            </h2>
          )}
          <SafeMarkdown source={block.text} />
          {block.copy && <CopyButton text={block.text} />}
        </section>
      )
  }
}
