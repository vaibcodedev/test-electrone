import type { Meta, StoryObj } from '@storybook/react-vite'
import { TagColorsContext } from '../../lib/tag-colors'
import { EntryTags } from './entry-tags'

const meta = {
  title: 'Mobile/EntryTags',
  component: EntryTags,
  args: { names: ['shopify', 'терміново', 'без кольору'] }
} satisfies Meta<typeof EntryTags>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {
  decorators: [
    (Story) => (
      <TagColorsContext
        value={
          new Map([
            ['shopify', '#d4f542'],
            ['терміново', '#f06b6b']
          ])
        }
      >
        <Story />
      </TagColorsContext>
    )
  ]
}

export const FewOnACard: Story = { args: { max: 1 } }
