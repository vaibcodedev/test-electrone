import { lazy, Suspense, useEffect, type ComponentType, type ReactElement } from 'react'
import { useLocation } from 'react-router'
import { settingsCards } from '@/registry'

interface LoadedCard {
  id: string
  Card: ComponentType
}

let cache: readonly LoadedCard[] | undefined

/** Built on first render, once: `lazy()` must not be recreated, or every render would remount the card. */
function loadedCards(): readonly LoadedCard[] {
  cache ??= settingsCards().map((c) => ({ id: c.id, Card: lazy(c.load) }))
  return cache
}

/**
 * /settings#backup, #github (links from the guide): jump to that section once it is rendered. It sits inside the
 * cards' Suspense, so it runs after the lazy cards have mounted and their anchors exist too.
 */
function ScrollToHash(): null {
  const { hash } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' })
  }, [hash])
  return null
}

/** Cards other domains add to «Налаштування» (manifest `settingsCards`, by `order`), loaded with their chunks. */
export function DomainSettingsCards(): ReactElement {
  return (
    <Suspense fallback={null}>
      {loadedCards().map(({ id, Card }) => (
        <Card key={id} />
      ))}
      <ScrollToHash />
    </Suspense>
  )
}
