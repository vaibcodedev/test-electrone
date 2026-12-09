import { useState } from 'react'

const KEY = 'vault-dev-log'

export interface LogPrefs {
  /** Long lines wrap instead of running off to the right. */
  wrap: boolean
  /** Line numbers in front of the lines. */
  numbers: boolean
}

const DEFAULTS: LogPrefs = { wrap: false, numbers: false }

function load(): LogPrefs {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<LogPrefs>) }
  } catch {
    /* broken storage: the defaults */
  }
  return DEFAULTS
}

/** How the log is shown, kept on this computer: another script's tab, or the next start, looks the same. */
export function useLogPrefs(): [LogPrefs, (patch: Partial<LogPrefs>) => void] {
  const [prefs, setPrefs] = useState(load)
  const update = (patch: Partial<LogPrefs>): void => {
    const next = { ...prefs, ...patch }
    setPrefs(next)
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      /* the choice just isn't kept */
    }
  }
  return [prefs, update]
}
