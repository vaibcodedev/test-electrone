import { useState, type ReactElement } from 'react'
import { Search } from 'lucide-react'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { MoodboardGrid } from '../moodboard-grid'

/**
 * The search and the grid live as long as the dialog's content: mounted on opening, so the search starts empty
 * and the grid's query doesn't run behind a closed dialog. Nothing is reset on close — the grid used to unmount
 * and the search to clear the moment Esc was pressed, and the dialog shrank to its header while it faded out.
 */
export function MoodboardSearch({ onOpen }: { onOpen: () => void }): ReactElement {
  const [search, setSearch] = useState('')
  return (
    <>
      {/* Not SearchInput: its data-page-search would make «/» jump here instead of the gallery search. */}
      <InputGroup className="h-9">
        <InputGroupAddon>
          <Search />
        </InputGroupAddon>
        <InputGroupInput
          role="searchbox"
          autoFocus
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Пошук добірок"
          aria-label="Пошук добірок"
        />
      </InputGroup>
      <MoodboardGrid search={search} onReset={() => setSearch('')} onOpen={onOpen} />
    </>
  )
}
