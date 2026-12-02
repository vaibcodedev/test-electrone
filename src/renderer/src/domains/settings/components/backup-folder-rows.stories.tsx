import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SETTINGS } from '../settings.fixtures'
import { BackupFolderRows } from './backup-folder-rows'

const meta = {
  title: 'Domains/Settings/BackupFolderRows',
  component: BackupFolderRows,
  args: { settings: SETTINGS, set: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof BackupFolderRows>

export default meta
type Story = StoryObj<typeof meta>

/** The second-copy folder needs the main process: here it is the not-chosen default. */
export const Default: Story = {}
