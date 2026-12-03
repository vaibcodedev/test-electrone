import type { ReactElement } from 'react'
import { DEFAULT_QUICK_ADD, accelToKeys } from '@/app/shortcuts'
import { useApi } from '@/api/query'
import { Keys } from '../keys'

/** The user's own global quick-add keys (they change in settings), not a hard-coded default. */
export function QuickKeys(): ReactElement {
  const { data: settings } = useApi('settings', 'get')
  return <Keys keys={accelToKeys(settings?.quickAddShortcut ?? DEFAULT_QUICK_ADD)} />
}
