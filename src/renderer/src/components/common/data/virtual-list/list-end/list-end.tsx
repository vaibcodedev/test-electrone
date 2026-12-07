import type { ReactElement } from 'react'
import { fmtNumber, plural } from '@/lib/format/format'
import { Spinner } from '@/components/ui/spinner'

/** The last row of a long list: «Завантажую ще…» while pages remain, «Усього N записів» once it is complete («Це всі 131
 * запис» didn't agree in number). */
export function ListEnd({ loading, total }: { loading: boolean; total: number }): ReactElement {
  return (
    <div className="col-span-full flex items-center justify-center gap-2 py-4 text-caption text-muted-foreground">
      {loading ? (
        <>
          <Spinner /> Завантажую ще…
        </>
      ) : (
        <>
          Усього {fmtNumber(total)} {plural(total, ['запис', 'записи', 'записів'])}
        </>
      )}
    </div>
  )
}
