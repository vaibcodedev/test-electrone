import type { ReactElement } from 'react'
import type { ChartTableData } from './chart-card-model'

/**
 * The chart's values for screen readers, visually hidden (dataviz: a tooltip never gates a value). A plain table, not
 * shadcn `Table`: nothing of it is drawn.
 */
export function ChartCardTable({
  caption,
  data
}: {
  caption: string
  data: ChartTableData
}): ReactElement {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">{data.slot}</th>
          {data.columns.map((c) => (
            <th key={c} scope="col">
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {data.rows.map((r) => (
          <tr key={r.label}>
            <th scope="row">{r.label}</th>
            {r.cells.map((cell, i) => (
              <td key={data.columns[i] ?? i}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
