import type { ReviewGrade } from '@shared/domain/english'

/**
 * Four equal neutral buttons; only the label colour carries the meaning (no single loud one). Labels without
 * gender (glossary «Статусы»), and every hint says one thing in one voice: when the word comes back.
 */
export const GRADES: {
  grade: ReviewGrade
  label: string
  hint: string
  text: string
  hover: string
  tile: string
}[] = [
  {
    grade: 0,
    label: 'Не згадали',
    hint: 'ще в цій сесії',
    text: 'text-destructive',
    hover: 'hover:bg-destructive/12',
    tile: 'bg-destructive/12 text-destructive'
  },
  {
    grade: 1,
    label: 'Насилу',
    hint: 'скоро',
    text: 'text-warn',
    hover: 'hover:bg-warn/15',
    tile: 'bg-warn/15 text-warn'
  },
  {
    grade: 2,
    label: 'Згадали',
    hint: 'за планом',
    text: 'text-foreground',
    hover: 'hover:bg-accent',
    tile: ''
  },
  {
    grade: 3,
    label: 'Легко',
    hint: 'нескоро',
    text: 'text-success',
    hover: 'hover:bg-success/15',
    tile: 'bg-success/15 text-success'
  }
]
