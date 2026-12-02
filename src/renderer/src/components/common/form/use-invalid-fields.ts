import { useState } from 'react'

/**
 * Collects `onValidityChange` of several NumberFields in a dialog: `invalid` is true while any of
 * them holds an out-of-range value, so the dialog disables its submit button.
 */
export function useInvalidFields(): {
  invalid: boolean
  report: (key: string) => (invalid: boolean) => void
} {
  const [bad, setBad] = useState<Record<string, boolean>>({})
  return {
    invalid: Object.values(bad).some(Boolean),
    report: (key) => (invalid) =>
      setBad((b) => (!!b[key] === invalid ? b : { ...b, [key]: invalid }))
  }
}
