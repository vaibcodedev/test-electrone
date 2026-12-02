import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useUi } from '@/stores/ui-store'
import { PlatformDialogHost } from './platform-create-dialog'

const meta = {
  title: 'Domains/Freelance/Platform/PlatformDialogHost',
  component: PlatformDialogHost
} satisfies Meta<typeof PlatformDialogHost>

export default meta
type Story = StoryObj<typeof meta>

function Opened(): ReactElement {
  useState(() => useUi.getState().setPlatformDialogOpen(true))
  return <PlatformDialogHost />
}

/** The dialog is opened from the store (the sidebar button); the story opens it directly. */
export const Open: Story = { render: (): ReactElement => <Opened /> }
