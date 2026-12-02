import { Code2, Columns2, Monitor, type LucideIcon } from 'lucide-react'
import { componentInputSchema, type PreviewBackground } from '@shared/domain/components'
import { limitsOf } from '@/lib/form/limits'

export const LIMITS = limitsOf(componentInputSchema)

export const BG_LABEL: Record<PreviewBackground, string> = {
  light: 'Світлий',
  dark: 'Темний',
  grid: 'Сітка'
}

export type Layout = 'split' | 'code' | 'preview'

export const LAYOUTS: { value: Layout; label: string; icon: LucideIcon }[] = [
  { value: 'code', label: 'Лише код', icon: Code2 },
  { value: 'split', label: 'Код і прев’ю', icon: Columns2 },
  { value: 'preview', label: 'Лише прев’ю', icon: Monitor }
]

/** Virtual size the live preview renders at; the tile scales it down to fit (same 16:10 aspect). */
export const PREVIEW_W = 800
export const PREVIEW_H = 500
