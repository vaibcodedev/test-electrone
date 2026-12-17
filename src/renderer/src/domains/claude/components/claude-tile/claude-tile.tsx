import type { ReactElement } from 'react'
import { ThumbsUp } from 'lucide-react'
import { CLAUDE_KIND_LABEL, type ClaudeItem } from '@shared/domain/claude'
import { fmtRelative } from '@/lib/format/format'
import { textPreviewLines } from '@/lib/format/text-preview'
import { PreviewText } from '@/components/common/record/preview-text'
import { TEXT_TILE } from '@/lib/ui/collection-view'
import { Badge } from '@/components/ui/badge'
import { CopyButton } from '@/components/common/actions/copy-button'
import { RecordCard } from '@/components/common/record/record-card'
import { TextTileFooter } from '@/components/common/record/text-tile-footer'
import { TagList } from '@/components/common/record/tags'
import { MissingText } from '@/components/common/feedback/missing-text'
import type { RecordMenuBinding } from '@/components/common/record-menu'
import { NO_TEXT } from '../../model/constants'

/**
 * A record of «ШІ-база» in the grid («Плитки»): title, three lines of the summary (or of the text, the title not
 * repeated), then one bottom row — the type (unless the list is filtered by it), «Працює», tags, the time. A prompt
 * with text keeps its «Скопіювати» in the corner before «⋯».
 */
export function ClaudeTile({
  item,
  active,
  showKind,
  onOpen,
  onCopied,
  menu
}: {
  item: Pick<
    ClaudeItem,
    'id' | 'kind' | 'title' | 'summary' | 'content' | 'works' | 'tags' | 'updatedAt'
  >
  active: boolean
  showKind: boolean
  onOpen: () => void
  /** The prompt went to the clipboard: counted for «Часто копіюю». */
  onCopied: () => void
  menu: RecordMenuBinding
}): ReactElement {
  const copyable = item.kind === 'prompt' && !!item.content.trim()
  const preview = item.summary || textPreviewLines(item.content, item.title)
  return (
    <RecordCard
      density="compact"
      accent={active ? 'ink' : 'paper'}
      selected={active}
      menu={menu}
      className={TEXT_TILE.card}
      data-claude-tile
    >
      <RecordCard.Title onOpen={onOpen} entity={{ type: 'claude', id: item.id }}>
        {item.title}
      </RecordCard.Title>
      <RecordCard.Menu onHover>
        {copyable && (
          <CopyButton
            text={item.content}
            message="Промт скопійовано"
            variant="ghost"
            size="xs"
            onCopied={onCopied}
          />
        )}
      </RecordCard.Menu>
      <RecordCard.Description className={TEXT_TILE.preview}>
        {!preview ? (
          <MissingText>{NO_TEXT}</MissingText>
        ) : item.summary ? (
          preview
        ) : (
          <PreviewText body={item.content} title={item.title} />
        )}
      </RecordCard.Description>
      <TextTileFooter time={fmtRelative(item.updatedAt)}>
        {showKind && <Badge variant="outline">{CLAUDE_KIND_LABEL[item.kind]}</Badge>}
        {item.kind === 'prompt' && item.works && (
          <Badge variant={active ? 'soft' : 'success'}>
            <ThumbsUp /> Працює
          </Badge>
        )}
        {item.tags.length > 0 && <TagList tags={item.tags} max={2} className={TEXT_TILE.tags} />}
      </TextTileFooter>
    </RecordCard>
  )
}
