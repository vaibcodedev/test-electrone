import type { ReactElement } from 'react'
import type { Idea } from '@shared/domain/ideas'
import { ListItem } from '@/components/common/data/list-item'
import type { RecordMenuBinding } from '@/components/common/record-menu'
import { IdeaRowBody } from '../idea-row-body'

/** An idea in the master list. */
export function IdeaRow({
  idea,
  active,
  onClick,
  menu
}: {
  idea: Pick<Idea, 'id' | 'title' | 'body' | 'impact' | 'status' | 'boardId' | 'updatedAt' | 'tags'>
  active: boolean
  onClick: () => void
  menu: RecordMenuBinding
}): ReactElement {
  return (
    <ListItem active={active} onClick={onClick} menu={menu}>
      <IdeaRowBody idea={idea} active={active} />
    </ListItem>
  )
}
