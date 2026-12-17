import { SEVERITY_LABEL } from '../../../model/labels'

export type SeverityVariant = 'soft' | 'warn' | 'destructive'

export const SEVERITY_VARIANT: Record<number, SeverityVariant> = {
  1: 'soft',
  2: 'warn',
  3: 'destructive'
}

export const SEVERITY_DOT: Record<SeverityVariant, string> = {
  soft: 'bg-muted-foreground',
  warn: 'bg-warn-fill',
  destructive: 'bg-destructive'
}

export const SEVERITY_OPTIONS = [1, 2, 3].map((n) => ({
  value: String(n),
  label: SEVERITY_LABEL[n]
}))
