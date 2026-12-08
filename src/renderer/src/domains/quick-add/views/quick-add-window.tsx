import { useCallback, useEffect, useState, type ReactElement } from 'react'
import { toast } from 'sonner'
import { QUICK_ADD_TARGETS, type QuickAddTarget } from '@shared/domain/system'
import { api } from '@/api/client'
import { useMainEvent } from '@/api/events'
import { queryClient } from '@/api/query'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { QuickAddForm } from '../components/quick-add-form'
import { SandboxMark } from '../components/sandbox-mark'
import { useEscapeCloses } from '../hooks/use-escape-closes'

/** Route rendered inside the frameless popup window opened by the global hotkey. */
export function QuickAddWindow(): ReactElement {
  const [key, setKey] = useState(0)
  const [target, setTarget] = useState<QuickAddTarget | undefined>()
  // A hidden window keeps its last frame, and main shows it before `quick-add:open` arrives: the form is made fresh
  // as the window hides (main's `quick-add:hidden`; the page's visibilityState stays «visible» in a hidden popup),
  // so the next opening starts with an empty field, not the last text. The last toast or error goes with it.
  const onHidden = useCallback((): void => {
    toast.dismiss()
    setTarget(undefined)
    setKey((k) => k + 1)
  }, [])
  useMainEvent('quick-add:hidden', onHidden)
  const close = useCallback((): void => void api.app.closeQuickAdd(), [])
  useEscapeCloses(close)
  useEffect(() => {
    document.documentElement.style.background = 'transparent'
    document.body.style.background = 'transparent'
    return window.vault.on('quick-add:open', (p) => {
      const t = (p as { target?: string }).target
      setTarget(QUICK_ADD_TARGETS.includes(t as QuickAddTarget) ? (t as QuickAddTarget) : undefined)
      // The popup has its own cache and no main-events bridge: «Налаштування → Меню» may have changed since.
      void queryClient.invalidateQueries({ queryKey: ['settings', 'get'] })
      setKey((k) => k + 1)
    })
  }, [])
  return (
    <div className="h-screen p-3">
      <div className="drag flex h-full flex-col rounded-[26px] bg-card p-5 shadow-2xl ring-1 ring-border">
        <div className="mb-3 flex items-center gap-2">
          <Avatar className="size-7">
            <AvatarFallback className="bg-lime text-caption font-semibold text-lime-foreground">
              V
            </AvatarFallback>
          </Avatar>
          <span className="font-display text-heading">Швидко додати</span>
          <SandboxMark />
        </div>
        <div className="no-drag">
          <QuickAddForm key={key} initialTarget={target} onDone={close} />
        </div>
      </div>
    </div>
  )
}
