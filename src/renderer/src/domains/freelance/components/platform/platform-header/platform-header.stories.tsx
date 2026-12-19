import type { Meta, StoryObj } from '@storybook/react-vite'
import { Tabs } from '@/components/ui/tabs'
import { PlatformHeader } from './'
import { PLATFORM, PLATFORM_NO_CREDITS } from '../../freelance.fixtures'

const meta = {
  title: 'Domains/Freelance/Platform/PlatformHeader',
  component: PlatformHeader,
  args: {
    platform: PLATFORM,
    tab: 'proposals',
    newOpen: false,
    onNewOpenChange: () => undefined,
    onCreated: () => undefined
  },
  // TabsList needs the page's Tabs around it.
  decorators: [
    (Story, ctx) => (
      <Tabs value={ctx.args.tab}>
        <Story />
      </Tabs>
    )
  ]
} satisfies Meta<typeof PlatformHeader>

export default meta
type Story = StoryObj<typeof meta>

export const Proposals: Story = {}
export const Stats: Story = { args: { tab: 'stats' } }
export const NoCredits: Story = { args: { platform: PLATFORM_NO_CREDITS } }
export const Archived: Story = { args: { platform: { ...PLATFORM, archived: true } } }
