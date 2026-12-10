import type { CaptureClient } from '@shared/domain/dev'
import { fmtDayFull } from '@/lib/format/format'

const EXTENSIONS_PAGE = 'chrome://extensions'

export interface InstallStep {
  text: string
  /** What the step asks to paste: the button beside it puts it on the clipboard. */
  copy?: { label: string; value: string; done: string }
}

export function installSteps(extensionDir: string): InstallStep[] {
  return [
    {
      text: `Вставте в адресний рядок ${EXTENSIONS_PAGE} і натисніть Enter.`,
      copy: { label: 'Скопіювати адресу', value: EXTENSIONS_PAGE, done: 'Адресу скопійовано' }
    },
    { text: 'Увімкніть «Режим розробника» праворуч угорі.' },
    { text: 'Натисніть «Завантажити розпаковане».' },
    {
      text: 'Вставте шлях (Ctrl+V) у поле «Папка» й натисніть «Вибрати папку».',
      copy: { label: 'Скопіювати шлях', value: extensionDir, done: 'Шлях скопійовано' }
    }
  ]
}

/** «Розширення Vault · …abcdef · з 25 листопада»: which extension got the key, and when. */
export function clientLine(c: CaptureClient): string {
  const id = c.origin.slice(c.origin.indexOf('://') + 3)
  return `${c.vault ? 'Розширення Vault' : 'Інше розширення'} · …${id.slice(-6)} · з ${fmtDayFull(c.approvedAt)}`
}
