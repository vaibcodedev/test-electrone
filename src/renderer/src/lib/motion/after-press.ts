/**
 * Runs `fn` now, or — while a mouse/pen/touch button is held — right after it is released.
 *
 * Why: leaving an empty required field shows its error («Вкажіть назву») on blur, and the blur of a click comes on
 * pointerdown. The new line grows a vertically centred dialog, the control under the pointer moves before pointerup,
 * and the click is lost (the «Разово / Щомісяця» switch of «Новий дохід» needed two clicks). Errors that appear on
 * blur wait for the release instead; a keyboard Tab shows them at once.
 *
 * `el` — the field that lost focus: when its dialog is closing (Скасувати, ✕, a click on the overlay, Esc) or it is
 * gone, nothing runs — an error appearing during the exit animation made the dialog jump.
 */
let pressed = false
const pending = new Set<() => void>()

/** Runs what waited for the release (after the click itself: pointerup → mouseup → click come first). */
function release(): void {
  pressed = false
  if (!pending.size) return
  const due = [...pending]
  pending.clear()
  setTimeout(() => due.forEach((fn) => fn()), 0)
}

if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', () => (pressed = true), true)
  window.addEventListener('pointerup', release, true)
  window.addEventListener('pointercancel', release, true)
  // Self-healing: a press can end without pointerup (a native scrollbar, a drag out of the window). Any key or a move
  // with no button held means nothing is pressed any more.
  window.addEventListener('keydown', () => pressed && release(), true)
  window.addEventListener('pointermove', (e) => pressed && e.buttons === 0 && release(), true)
  // The window lost focus mid-press: run what waited now instead of leaving it hanging.
  window.addEventListener('blur', release)
}

/** The field's dialog is closing or the field is gone: its blur is the dialog closing, not the person leaving it. */
function leaving(el: Element | null | undefined): boolean {
  if (!el) return false
  if (!el.isConnected) return true
  return !!el.closest(
    '[role="dialog"][data-state="closed"], [role="alertdialog"][data-state="closed"]'
  )
}

export function afterPress(fn: () => void, el?: Element | null): void {
  const run = (): void => {
    if (!leaving(el)) fn()
  }
  if (pressed) pending.add(run)
  else run()
}
