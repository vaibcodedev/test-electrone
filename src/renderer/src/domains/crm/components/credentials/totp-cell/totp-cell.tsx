import { useEffect, useState, type ReactElement } from 'react'
import { useApi } from '@/api/query'
import { copyText } from '@/components/common/actions/copy-text'
import { Skeleton } from '@/components/ui/skeleton'
import { CopyAction } from '../copy-action'
import { ValueCell } from '../value-cell'
import { useDelayedSkeleton } from '@/hooks/ui/use-skeleton'

/**
 * The current 2FA code with its countdown; main computes it, the key never leaves main. Asked for only while the
 * card is open (the row unmounts when it folds). Loading — a code-wide skeleton; failure — «недоступний».
 */
export function TotpCell({ id }: { id: string }): ReactElement {
  const { data, refetch, isError, isLoading } = useApi('credentials', 'totp', id, {
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false
  })
  const skeleton = useDelayedSkeleton(isLoading)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const left = data ? Math.max(0, Math.ceil((data.expiresAt - now) / 1000)) : 0
  useEffect(() => {
    if (data && left === 0) void refetch()
  }, [data, left, refetch])
  const code = data && left > 0 ? data.code : null
  const pretty = code ? code.replace(/^(\d{3})(\d{3})$/, '$1 $2') : '••• •••'
  return (
    <ValueCell
      label="Код 2FA"
      value={
        skeleton ? (
          <Skeleton className="h-4 w-16 rounded-full" />
        ) : (
          <span className="tabular-nums" data-totp-code>
            {isError ? 'недоступний' : pretty}
          </span>
        )
      }
    >
      {code && <span className="text-meta text-muted-foreground tabular-nums">ще {left} с</span>}
      <CopyAction
        label="Скопіювати код 2FA"
        disabled={!code}
        onCopy={() => (code ? copyText(code, 'Код 2FA скопійовано') : Promise.resolve(false))}
      />
    </ValueCell>
  )
}
