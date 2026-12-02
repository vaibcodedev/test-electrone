import type { ReactElement } from 'react'
import { useEffect } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useUi } from '@/stores/ui-store'
import { QuickAddDialog } from './quick-add-dialog'

function OpenDialog(): ReactElement {
  useEffect(() => {
    useUi.getState().setQuickAddOpen(true)
    return () => useUi.getState().setQuickAddOpen(false)
  }, [])
  return <QuickAddDialog />
}

const meta = {
  title: 'Domains/QuickAdd/QuickAddDialog',
  component: QuickAddDialog,
  render: (): ReactElement => <OpenDialog />
} satisfies Meta<typeof QuickAddDialog>

export default meta
type Story = StoryObj<typeof meta>

/** The in-app quick add (Ctrl+Shift+Space opens the same form in its own window). */
export const Open: Story = {}
