import { type Grade } from '../hooks/use-practice-session'

/** Four equal neutral buttons; only the label colour carries the meaning (same as the English trainer). */
export const GRADES: { grade: Grade; label: string; hint: string; text: string; tile: string }[] = [
  {
    grade: 0,
    label: 'Не вдалося',
    hint: 'повернеться сьогодні',
    text: 'text-destructive',
    tile: 'bg-destructive/12 text-destructive'
  },
  {
    grade: 1,
    label: 'Насилу',
    hint: 'повторимо скоро',
    text: 'text-warn',
    tile: 'bg-warn/15 text-warn'
  },
  { grade: 2, label: 'Добре', hint: 'за планом', text: 'text-foreground', tile: '' },
  {
    grade: 3,
    label: 'Впевнено',
    hint: 'нескоро',
    text: 'text-success',
    tile: 'bg-success/15 text-success'
  }
]
