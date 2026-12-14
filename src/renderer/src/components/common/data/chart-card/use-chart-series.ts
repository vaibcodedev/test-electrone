import { useCallback, useMemo, useState } from 'react'

export interface ChartSeries<K extends string = string> {
  /** Every series, in the order of the bars. */
  keys: readonly K[]
  /** Series on the plot (at least one). */
  shown: K[]
  // Methods, not arrow properties: a ChartSeries<'a' | 'b'> still passes where ChartSeries<string> is asked.
  isHidden(key: K): boolean
  setShown(keys: K[]): void
}

/**
 * Which series of a chart are on the plot — the state of its legend toggles (ChartCardLegend). The last one shown
 * can't be switched off: an empty plot with a legend of two «off» chips reads as broken.
 */
export function useChartSeries<K extends string>(keys: readonly K[]): ChartSeries<K> {
  const [hidden, setHidden] = useState<ReadonlySet<K>>(() => new Set())
  const setShown = useCallback(
    (next: K[]): void => {
      if (!next.length) return
      setHidden(new Set(keys.filter((k) => !next.includes(k))))
    },
    [keys]
  )
  return useMemo(
    () => ({
      keys,
      shown: keys.filter((k) => !hidden.has(k)),
      isHidden: (key: K): boolean => hidden.has(key),
      setShown
    }),
    [keys, hidden, setShown]
  )
}
