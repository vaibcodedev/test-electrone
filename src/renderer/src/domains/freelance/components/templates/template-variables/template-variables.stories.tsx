import type { Meta, StoryObj } from '@storybook/react-vite'
import { TemplateVariables } from './template-variables'
import { TEMPLATE } from '../../freelance.fixtures'
import { inRecord } from '@/lib/storybook/in-record'

/** The template's own {variables} while reading. */
const meta = {
  title: 'Domains/Freelance/Templates/TemplateVariables',
  component: TemplateVariables,
  args: { body: TEMPLATE.body },
  decorators: [inRecord(false)]
} satisfies Meta<typeof TemplateVariables>

export default meta
type Story = StoryObj<typeof meta>

export const Variables: Story = {}
export const Edit: Story = { decorators: [inRecord(true)] }
