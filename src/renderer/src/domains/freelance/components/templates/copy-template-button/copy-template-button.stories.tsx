import type { Meta, StoryObj } from '@storybook/react-vite'
import { CopyTemplateButton } from './copy-template-button'
import { TEMPLATE } from '../../freelance.fixtures'

/** «Скопіювати»: the button that opens the copy dialog of a template. */
const meta = {
  title: 'Domains/Freelance/Templates/CopyTemplateButton',
  component: CopyTemplateButton,
  args: { template: TEMPLATE, version: 0 }
} satisfies Meta<typeof CopyTemplateButton>

export default meta
type Story = StoryObj<typeof meta>

export const Button: Story = {}
