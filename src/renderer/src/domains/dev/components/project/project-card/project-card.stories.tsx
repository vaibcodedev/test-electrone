import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed'
import { RecordCardSkeleton } from '@/components/common/record/record-card'
import { RecordMenuHost } from '@/components/common/record-menu'
import { DEV_TIMER, PROJECT, PROJECT_MISSING, PROJECT_RUNNING } from '../../../dev.fixtures'
import { ProjectCard } from './'

const meta = {
  title: 'Domains/Dev/Project/ProjectCard',
  component: ProjectCard,
  args: { project: PROJECT, onOpen: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
        <RecordMenuHost />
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
/** Not a git repository, no package.json: one quiet line instead of badges. */
export const Bare: Story = {
  args: {
    project: {
      ...PROJECT,
      framework: null,
      packageManager: null,
      git: null,
      githubRepo: '',
      scripts: {}
    }
  }
}
/** Every fact at once: changes, commits both ways, a long branch — the badges wrap, none is folded. */
export const Busy: Story = {
  args: {
    project: {
      ...PROJECT_RUNNING,
      favorite: true,
      git: PROJECT.git && {
        ...PROJECT.git,
        branch: 'feature/very-long-branch-name-for-the-card',
        dirty: 12,
        ahead: 3,
        behind: 1
      }
    }
  }
}
/** The repository's own config names commands (a filter driver): git is not run, only branch and commit shown. */
export const UnsafeGitConfig: Story = {
  args: {
    project: {
      ...PROJECT,
      git: PROJECT.git && {
        ...PROJECT.git,
        dirty: 0,
        ahead: 0,
        unsafeConfig: ['filter.*.clean', 'core.pager']
      }
    }
  }
}
export const Loading: Story = {
  render: (): ReactElement => <RecordCardSkeleton className="min-h-52" />
}
