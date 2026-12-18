/** The page a record covers: the outermost page box around it (a page that scrolls as one wraps its Page). */
const PAGE = '[data-slot="page"], [data-page-scroller]'

/**
 * A record over the whole page (MasterDetail, narrow): marks `data-covered` on everything it covers — each sibling on
 * the way from the record's panel up to the page — so it leaves the tab order and the accessibility tree once the
 * record has come in (globals.css). Returns the undo.
 */
export function coverPage(panel: Element): () => void {
  let top = panel.closest(PAGE)
  while (top?.parentElement?.closest(PAGE)) top = top.parentElement.closest(PAGE)
  if (!top) return () => {}
  const marked: Element[] = []
  for (let el: Element | null = panel; el && el !== top; el = el.parentElement) {
    for (const sibling of el.parentElement?.children ?? []) {
      if (sibling === el || sibling.hasAttribute('data-covered')) continue
      sibling.setAttribute('data-covered', '')
      marked.push(sibling)
    }
  }
  return () => {
    for (const el of marked) el.removeAttribute('data-covered')
  }
}
