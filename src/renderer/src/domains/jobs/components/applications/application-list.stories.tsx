import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ApplicationList } from './application-list'
import { APPLICATIONS, BOARDS } from '../jobs.fixtures'

const meta = {
  title: 'Domains/Jobs/Applications/ApplicationList',
  component: ApplicationList,
  args: { applications: APPLICATIONS, boards: BOARDS, activeId: null, onOpen: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="h-[480px] max-w-4xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ApplicationList>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const ActiveRow: Story = { args: { activeId: 'a1' } }
export const Loading: Story = { args: { applications: [], loading: true } }
export const Empty: Story = { args: { applications: [] } }
export const LoadingMore: Story = { args: { hasMore: true, loadingMore: true } }
