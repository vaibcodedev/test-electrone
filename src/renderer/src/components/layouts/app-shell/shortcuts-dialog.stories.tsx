import type { ReactElement } from 'react'
import { useEffect } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useUi } from '@/stores/ui-store'
import { ShortcutsDialog } from './shortcuts-dialog'

const meta = {
  title: 'Layouts/ShortcutsDialog',
  component: ShortcutsDialog
} satisfies Meta<typeof ShortcutsDialog>

export default meta
type Story = StoryObj<typeof meta>

function Demo({ open }: { open: boolean }): ReactElement {
  const setOpen = useUi((s) => s.setShortcutsOpen)
  useEffect(() => setOpen(open), [open, setOpen])
  return <ShortcutsDialog />
}

/** Every keyboard shortcut grouped by area; opened with Ctrl+/ in the app. */
export const Open: Story = { render: (): ReactElement => <Demo open /> }
export const Closed: Story = { render: (): ReactElement => <Demo open={false} /> }
