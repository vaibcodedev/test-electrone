import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed-queries'
import { DEV_TIMER, PROJECT, PROJECT_MISSING, PROJECT_RUNNING } from '../../dev.fixtures'
import { ProjectEditor } from './project-editor'

const meta = {
  title: 'Domains/Dev/Project/ProjectEditor',
  component: ProjectEditor,
  args: { project: PROJECT, onClose: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ProjectEditor>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Running: Story = { args: { project: PROJECT_RUNNING } }
export const MissingFolder: Story = { args: { project: PROJECT_MISSING } }
/** The app-wide timer runs on this project: ■ with the running time instead of ▶ «Таймер». */
export const TimerRunning: Story = {
  decorators: [seeded([[['timer', 'running', null], DEV_TIMER]])]
}
