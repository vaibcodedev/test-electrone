import type { ReactElement } from 'react'
import type { Library } from '@shared/domain/libraries'
import { TagList } from '@/components/common/record/tags'
import { NO_DESCRIPTION, RecordCard } from '@/components/common/record/record-card'
import { MissingText } from '@/components/common/feedback/missing-text'
import type { RecordMenuBinding } from '@/components/common/record-menu'
import { libraryLinks } from '../../model/constants'
import { InstallCommand } from '../install-command'
import { LinkButtons } from '../link-buttons'
import { StatusBadge } from '../status-badge'

/**
 * Grid card: name and status, purpose in one line, the install command, tags and the npm / GitHub / docs buttons.
 * With a record open the list turns into compact rows (name + status, the purpose in one line), so a narrow list pane
 * stays readable.
 */
export function LibraryCard({
  lib,
  active,
  compact,
  onOpen,
  menu
}: {
  lib: Pick<
    Library,
    | 'id'
    | 'name'
    | 'status'
    | 'purpose'
    | 'installCmd'
    | 'tags'
    | 'npmUrl'
    | 'githubUrl'
    | 'docsUrl'
  >
  active: boolean
  compact: boolean
  onOpen: () => void
  menu: RecordMenuBinding
}): ReactElement {
  return (
    <RecordCard
      menu={menu}
      layout={compact ? 'compact' : 'stack'}
      density="compact"
      accent={active ? 'ink' : 'paper'}
      selected={active}
      // A row of the list beside an open record: its content is centred in the row, not left at the top.
      className={
        compact ? 'content-center grid-rows-[auto_auto_auto_auto_auto_auto_auto]' : undefined
      }
    >
      <RecordCard.Title onOpen={onOpen} entity={{ type: 'library', id: lib.id }}>
        {lib.name}
      </RecordCard.Title>
      {/* The status stays on the name's line in both modes: it is what tells the rows of a narrow list apart. */}
      <RecordCard.Menu onHover>
        <StatusBadge status={lib.status} onInk={active} />
      </RecordCard.Menu>
      {/* One line even without a purpose: the install commands of a grid row line up, and a list row says it too. */}
      <RecordCard.Description className="line-clamp-1">
        {lib.purpose || <MissingText>{NO_DESCRIPTION}</MissingText>}
      </RecordCard.Description>
      {!compact && (
        <>
          {/* Lifted above the card's link: the command is selected and copied, not a way to open the record. */}
          {lib.installCmd.trim() !== '' && (
            <RecordCard.Body>
              <InstallCommand cmd={lib.installCmd} onInk={active} className="relative z-10" />
            </RecordCard.Body>
          )}
          {/* Tags on their own row: next to three link buttons they shrank to bare dots. */}
          <RecordCard.Badges>
            {lib.tags.length > 0 && (
              <TagList tags={lib.tags} max={3} className="flex-nowrap overflow-hidden" />
            )}
          </RecordCard.Badges>
          {libraryLinks(lib).length > 0 && (
            <RecordCard.Meta>
              <LinkButtons lib={lib} />
            </RecordCard.Meta>
          )}
        </>
      )}
    </RecordCard>
  )
}
