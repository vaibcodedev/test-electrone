import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button } from '@/components/ui/button'
import { RELATED, RELATED_EMPTY } from '../../../hub.fixtures'
import { RelatedRecords } from './'

const meta = {
  title: 'Domains/Dev/Project/RelatedRecords',
  component: RelatedRecords,
  args: {
    related: RELATED,
    onUnlink: () => undefined,
    picker: (
      <Button size="xs" variant="outline">
        Зв’язати
      </Button>
    )
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-136">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof RelatedRecords>

export default meta
type Story = StoryObj<typeof meta>

export const Grouped: Story = {}
export const Empty: Story = { args: { related: RELATED_EMPTY } }
export const EmptyWithTag: Story = {
  args: { related: { ...RELATED_EMPTY, tag: { id: 't1', name: 'vault-landing' } } }
}
