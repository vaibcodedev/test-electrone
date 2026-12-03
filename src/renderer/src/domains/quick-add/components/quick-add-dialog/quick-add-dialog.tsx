import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { HOTKEY_DIALOG_PROPS, useUi } from '@/stores/ui-store'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { QuickAddForm } from '../quick-add-form'
import { SandboxMark } from '../sandbox-mark'

/** In-app version (sidebar "+" and command palette). */
export function QuickAddDialog(): ReactElement {
  const open = useUi((s) => s.quickAddOpen)
  const target = useUi((s) => s.quickAddTarget)
  const initialText = useUi((s) => s.quickAddText)
  const setOpen = useUi((s) => s.setQuickAddOpen)
  const navigate = useNavigate()
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        className="rounded-3xl p-5 sm:max-w-150"
        showCloseButton={false}
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          ;(e.currentTarget as HTMLElement).querySelector('textarea')?.focus()
        }}
        {...HOTKEY_DIALOG_PROPS}
      >
        <div className="flex items-center gap-2">
          <DialogTitle className="font-display text-heading">Швидко додати</DialogTitle>
          <SandboxMark />
        </div>
        <DialogDescription className="sr-only">
          Enter зберігає, Tab змінює тип запису
        </DialogDescription>
        <QuickAddForm
          key={`${target ?? 'default'}:${initialText ?? ''}`}
          initialTarget={target}
          initialText={initialText}
          onOpen={(route) => navigate(route)}
          onDone={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  )
}
