import type { Meta, StoryObj } from '@storybook/react-vite'
import { ApplicationBoard } from './application-board'
import { APPLICATIONS, BOARDS } from '../jobs.fixtures'

const meta = {
  title: 'Domains/Jobs/Applications/ApplicationBoard',
  component: ApplicationBoard,
  args: { applications: APPLICATIONS, boards: BOARDS, onOpen: () => undefined }
} satisfies Meta<typeof ApplicationBoard>

export default meta
type Story = StoryObj<typeof meta>

export const Pipeline: Story = {}
export const Empty: Story = { args: { applications: [] } }
