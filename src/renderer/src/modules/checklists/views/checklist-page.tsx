import type { ReactElement } from 'react'
import { useParams } from 'react-router'
import { ChecklistView } from './checklist-view'

/** Keyed by id: switching to another checklist (e.g. «Відкрити вихідний шаблон») starts with fresh state. */
export function ChecklistPage(): ReactElement {
  const { id = '' } = useParams()
  return <ChecklistView key={id} id={id} />
}
