import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed-queries'
import { DEV_TIMER, PROJECT, PROJECT_MISSING, PROJECT_RUNNING } from '../../dev.fixtures'
import { ProjectCard } from './project-card'

const meta = {
  title: 'Domains/Dev/Project/ProjectCard',
  component: ProjectCard,
  args: { project: PROJECT, onOpen: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ProjectCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Running: Story = { args: { project: PROJECT_RUNNING } }
/** The folder is gone: the card says so and offers no run. */
export const MissingFolder: Story = { args: { project: PROJECT_MISSING } }
/** The app-wide timer runs on this project: ■ with the running time instead of ▶ «Таймер». */
export const TimerRunning: Story = {
  decorators: [seeded([[['timer', 'running', null], DEV_TIMER]])]
}
