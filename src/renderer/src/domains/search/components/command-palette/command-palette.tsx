import { useEffect, useRef, useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { Plus, RotateCcw, Sparkles } from 'lucide-react'
import { ENTITY_META } from '@shared/entity-types'
import {
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList
} from '@/components/ui/command'
import { Spinner } from '@/components/ui/spinner'
import { HOTKEY_DIALOG_PROPS, useUi } from '@/stores/ui-store'
import { useHotkey } from '@/hooks/nav/use-hotkey'
import { useNavVisibility } from '@/hooks/nav/use-nav-visibility'
import { PREFIX_HELP } from '@/lib/platform/search-prefix'
import { preloadRoute } from '@/registry/preload'
import {
  QUICK_LIMITS,
  SEARCH_LIMITS,
  VALUE,
  paletteSections,
  routeOfValue
} from '../../model/palette'
import { usePaletteSearch } from '../../hooks/use-palette-search'
import { usePaletteActions } from '../../hooks/use-palette-actions'
import { PlaceGroups } from '../place-groups'
import { SuggestGroup } from '../suggest-group'
import { HitGroups } from '../hit-groups'
import { RecentGroup } from '../recent-group'
import { FavoritesGroup } from '../favorites-group'
import { PaletteFooter } from '../palette-footer'

/** Ctrl+K: one search across every module + navigation + quick actions (shadcn CommandDialog). */
export function CommandPalette(): ReactElement {
  const open = useUi((s) => s.paletteOpen)
  const setOpen = useUi((s) => s.setPaletteOpen)
  const setQuickAddOpen = useUi((s) => s.setQuickAddOpen)
  const dropReturnFocus = useUi((s) => s.dropReturnFocus)
  const askAi = useUi((s) => s.askAi)
  // «Розділи» and the Alt N hints follow the menu the user sees; records (search, «Нещодавні») are never filtered.
  const { order, isShown } = useNavVisibility()
  const navigate = useNavigate()
  const [text, setText] = useState('')
  // Controlled selection: recent records arrive after cmdk has already picked «Головна».
  const [selected, setSelected] = useState('')
  const [pickedRecent, setPickedRecent] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const search = usePaletteSearch(open, text)
  const { query, help, type, term, recent, favs, failed, isFetching, showRecent, offerAi } = search

  // Enter right after Ctrl+K opens the latest record, not the first section (adjusted during render, once per opening).
  if (open && !query && recent.length > 0 && !pickedRecent) {
    setPickedRecent(true)
    if (!selected || selected.startsWith('nav:')) setSelected(VALUE.recent(recent[0]))
  }

  const close = (): void => {
    setOpen(false)
    setText('')
    setSelected('')
    setPickedRecent(false)
  }
  const go = (route: string): void => {
    dropReturnFocus()
    close()
    navigate(route)
  }

  useHotkey('mod+k', () => (open ? close() : setOpen(true)), { allowInInputs: true })

  const actions = usePaletteActions({ close, go })
  const {
    navMatches,
    actionMatches,
    suggestions,
    suggestFirst,
    placesFirst,
    offerAdd,
    filterEmpty,
    values
  } = paletteSections({ ...search, text, ideasShown: isShown('/ideas'), nav: order, actions })

  // The highlighted section or record starts loading its page: Enter then opens it, not its route skeleton.
  const current = values.includes(selected) ? selected : (values[0] ?? '')
  useEffect(() => {
    const to = open && routeOfValue(current)
    if (to) preloadRoute(to)
  }, [open, current])

  const placeGroups = (
    <PlaceGroups navMatches={navMatches} actionMatches={actionMatches} query={query} go={go} />
  )

  const pickText = (next: string): void => {
    setText(next)
    setSelected('')
  }

  // A picked filter rewrites the query: the clicked row disappears, and typing goes on in the field.
  const applyFilter = (next: string): void => {
    pickText(next)
    inputRef.current?.focus()
  }

  const suggestGroup = <SuggestGroup suggestions={suggestions} onPick={applyFilter} />

  return (
    <CommandDialog
      open={open}
      onOpenChange={(o) => (o ? setOpen(true) : close())}
      title="Пошук усюди"
      description="Ідеї, сніпети, помилки, клієнти й розділи"
      showCloseButton={false}
      className="top-[14%] translate-y-0 rounded-3xl sm:max-w-160"
      contentProps={HOTKEY_DIALOG_PROPS}
      commandProps={{
        shouldFilter: false,
        loop: true,
        value: current,
        onValueChange: setSelected
      }}
    >
      <div className="relative">
        <CommandInput
          ref={inputRef}
          value={text}
          onValueChange={pickText}
          maxLength={SEARCH_LIMITS.text}
          placeholder="Знайти ідею, сніпет, помилку, клієнта…"
        />
        {isFetching && (
          <Spinner className="absolute top-1/2 right-4 -translate-y-1/2 text-muted-foreground" />
        )}
      </div>
      {/* The height follows the results smoothly (cmdk measures them into --cmdk-list-height): it jumped with
          every keystroke. Unset on the first frame — the list opens at its natural height, no slide. */}
      <CommandList className="h-(--cmdk-list-height) max-h-[min(60vh,480px)] transition-[height] duration-200 ease-soft">
        {failed && (
          // The error toast sits under this modal dialog and can't be clicked, so the retry is offered here.
          <CommandGroup heading="Пошук не спрацював">
            <CommandItem value={VALUE.action('retry')} onSelect={search.refetch}>
              <RotateCcw />
              Повторити пошук
            </CommandItem>
          </CommandGroup>
        )}

        {placesFirst && placeGroups}
        {suggestFirst && suggestGroup}

        <HitGroups grouped={search.grouped} go={go} />

        {!suggestFirst && suggestGroup}

        {filterEmpty && type && (
          <CommandGroup
            heading={`${ENTITY_META[type].plural}: ${term ? 'нічого не знайдено' : 'поки порожньо'}`}
          >
            <CommandItem value={VALUE.action('search-all')} onSelect={() => applyFilter(term)}>
              <RotateCcw />
              Прибрати фільтр і шукати всюди
            </CommandItem>
          </CommandGroup>
        )}

        {offerAi && (
          <CommandGroup heading="ШІ">
            <CommandItem
              value={VALUE.action('ask-ai')}
              onSelect={() => {
                dropReturnFocus()
                close()
                askAi(query)
              }}
            >
              <Sparkles />
              <span className="min-w-0 flex-1 truncate">Спитати ШІ: {query}</span>
            </CommandItem>
          </CommandGroup>
        )}

        {offerAdd && (
          <CommandGroup heading="Нічого не знайдено">
            <CommandItem
              value={VALUE.action('add-idea')}
              onSelect={() => {
                close()
                setQuickAddOpen(true, 'idea', query.slice(0, QUICK_LIMITS.text))
              }}
            >
              <Plus />
              <span className="min-w-0 flex-1 truncate">Додати «{query}» як ідею</span>
            </CommandItem>
          </CommandGroup>
        )}

        {showRecent && recent.length > 0 && <RecentGroup recent={recent} type={type} go={go} />}

        {!query && favs.length > 0 && <FavoritesGroup favs={favs} go={go} />}

        {!placesFirst && placeGroups}
      </CommandList>
      {!help && <PaletteFooter type={type} onHelp={() => applyFilter(PREFIX_HELP)} />}
    </CommandDialog>
  )
}
