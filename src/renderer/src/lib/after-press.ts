/**
 * Runs `fn` now, or — while a mouse/pen/touch button is held — right after it is released.
 *
 * Why: leaving an empty required field shows its error («Вкажіть назву») on blur, and the blur of a click comes on
 * pointerdown. The new line grows a vertically centred dialog, the control under the pointer moves before pointerup,
 * and the click is lost (the «Разово / Щомісяця» switch of «Новий дохід» needed two clicks). Errors that appear on
 * blur wait for the release instead; a keyboard Tab shows them at once.
 */
let pressed = false

if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', () => (pressed = true), true)
  const release = (): void => {
    pressed = false
  }
  window.addEventListener('pointerup', release, true)
  window.addEventListener('pointercancel', release, true)
  window.addEventListener('blur', release)
}

export function afterPress(fn: () => void): void {
  if (!pressed) {
    fn()
    return
  }
  // After the click: pointerup → mouseup → click run first, then the layout may change.
  const run = (): void => {
    window.removeEventListener('pointerup', run, true)
    window.removeEventListener('pointercancel', run, true)
    setTimeout(fn, 0)
  }
  window.addEventListener('pointerup', run, true)
  window.addEventListener('pointercancel', run, true)
}
