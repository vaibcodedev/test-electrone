import type { MoodboardDetails, MoodboardPatch } from '@shared/domain/designs'
import { useApiMutation } from '@/api/query'
import { useAutosave } from '@/hooks/form/use-autosave'

export interface BoardFields {
  title: string
  setTitle: (v: string) => void
  description: string
  setDescription: (v: string) => void
  /** Writes a patch to the board right away (tags). */
  save: (patch: MoodboardPatch) => void
  /** What the board holds now (an emptied field stays open: OptionalFields). */
  stored: Pick<MoodboardDetails, 'description'>
}

/** The moodboard's own fields, autosaved: an emptied title is not written. */
export function useBoardFields(
  board: Pick<MoodboardDetails, 'id' | 'title' | 'description'>
): BoardFields {
  const update = useApiMutation('moodboards', 'update')
  const save = (patch: MoodboardPatch): void => update.mutate({ id: board.id, patch })
  const [title, setTitle] = useAutosave(board.title, (title) => title.trim() && save({ title }))
  const [description, setDescription] = useAutosave(board.description, (description) =>
    save({ description })
  )
  return { title, setTitle, description, setDescription, save, stored: board }
}
