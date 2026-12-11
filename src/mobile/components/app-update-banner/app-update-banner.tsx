import { useSyncExternalStore, type ReactElement } from 'react'
import { appUpdateReady, restartForUpdate, subscribeAppUpdate } from '../../lib/app-update'
import { AppUpdateBannerView } from './app-update-banner-view'

/** Shown once a newer phone app took the page over (lib/app-update.ts). */
export function AppUpdateBanner(): ReactElement | null {
  const ready = useSyncExternalStore(subscribeAppUpdate, appUpdateReady)
  return ready ? <AppUpdateBannerView onRestart={restartForUpdate} /> : null
}
