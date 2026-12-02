import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed-queries'
import { BACKUPS, INFO, SETTINGS } from '../settings.fixtures'
import { BackupSection } from './backup-section'

const meta = {
  title: 'Domains/Settings/BackupSection',
  component: BackupSection,
  args: { settings: SETTINGS, info: INFO, set: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof BackupSection>

export default meta
type Story = StoryObj<typeof meta>

export const WithCopies: Story = { decorators: [seeded([[['backup', 'list', null], BACKUPS]])] }
/** No copies yet (the mock answers with an empty list). */
export const NoCopies: Story = { args: { info: { ...INFO, lastBackupAt: null } } }
