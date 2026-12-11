import { useSyncExternalStore, type ReactElement } from 'react'
import { Spinner } from '@/components/ui/spinner'
import { TooltipProvider } from '@/components/ui/tooltip'
import type { PhoneController } from '../../lib/controller'
import { AppUpdateBanner } from '../app-update-banner'
import { PairScreen } from '../pair-screen'
import { PairedScreens } from './paired-screens'

export function App({ controller }: { controller: PhoneController }): ReactElement {
  const state = useSyncExternalStore(controller.subscribe, controller.getState)
  return (
    <TooltipProvider>
      <main className="mx-auto flex max-w-2xl flex-col">
        <AppUpdateBanner />
        {state.status === 'loading' && <Spinner className="mx-auto mt-24 size-6" />}
        {state.status === 'unpaired' && (
          <PairScreen
            notice={state.notice}
            lost={state.lost}
            onForgetLost={() => void controller.forgetLost()}
            onPair={(code) => controller.pair(code)}
          />
        )}
        {state.status === 'ready' && <PairedScreens state={state} controller={controller} />}
      </main>
    </TooltipProvider>
  )
}
