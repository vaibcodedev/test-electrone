import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TemplateResults } from './template-results'
import { TemplateVariables } from './template-variables'
import { TEMPLATE } from '../freelance.fixtures'
import { inRecord } from '@/lib/storybook/in-record'

/** What a template shows while reading: its results in proposals and its {variables}. */
const meta = {
  title: 'Domains/Freelance/Templates/TemplateResults',
  component: TemplateResults,
  args: { t: TEMPLATE },
  decorators: [
    (Story): ReactElement => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof TemplateResults>

export default meta
type Story = StoryObj<typeof meta>

export const Used: Story = {}
export const OnlyCopied: Story = { args: { t: { ...TEMPLATE, usedIn: 0, replied: 0, hired: 0 } } }
/** Never used or copied: draws nothing. */
export const Unused: Story = { args: { t: { ...TEMPLATE, usedIn: 0, copyCount: 0 } } }
export const Variables: Story = {
  decorators: [inRecord(false)],
  render: (): ReactElement => <TemplateVariables body={TEMPLATE.body} />
}
