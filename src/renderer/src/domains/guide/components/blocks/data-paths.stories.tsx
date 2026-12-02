import type { Meta, StoryObj } from '@storybook/react-vite'
import { DataPaths } from './data-paths'

const meta = {
  title: 'Domains/Guide/Blocks/DataPaths',
  component: DataPaths
} satisfies Meta<typeof DataPaths>

export default meta
type Story = StoryObj<typeof meta>

/** Without the main process the folders are not known: the default state. */
export const Default: Story = {}
