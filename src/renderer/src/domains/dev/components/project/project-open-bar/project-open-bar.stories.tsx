import type { Meta, StoryObj } from '@storybook/react-vite'
import { ProjectOpenBar } from './'

const meta = {
  title: 'Domains/Dev/Project/ProjectOpenBar',
  component: ProjectOpenBar,
  args: { editor: 'vscode', disabled: false, onOpen: () => undefined }
} satisfies Meta<typeof ProjectOpenBar>

export default meta
type Story = StoryObj<typeof meta>

export const VsCode: Story = {}
export const Cursor: Story = { args: { editor: 'cursor' } }
/** The folder is gone: nothing to open. */
export const MissingFolder: Story = { args: { disabled: true } }
