import type { Meta, StoryObj } from '@storybook/react-vite'
import { AddWordForm } from './'

const meta = {
  title: 'Domains/English/AddWordForm',
  component: AddWordForm
} satisfies Meta<typeof AddWordForm>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
