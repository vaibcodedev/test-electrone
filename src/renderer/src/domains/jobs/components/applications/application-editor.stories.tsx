import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { ApplicationEditor } from './application-editor'
import { BOARDS, DETAILS, DETAILS_BARE } from '../jobs.fixtures'
import { seeded } from '@/lib/storybook/seed'

const meta = {
  title: 'Domains/Jobs/Applications/ApplicationEditor',
  component: ApplicationEditor,
  args: { application: DETAILS, onClose: () => undefined },
  decorators: [
    seeded([[['jobs', 'boards', { includeInactive: true }], BOARDS]]),
    (Story): ReactElement => (
      <Sheet open modal={false}>
        <SheetContent
          side="right"
          showCloseButton={false}
          className="w-full gap-0 p-0 sm:max-w-160"
        >
          <Story />
        </SheetContent>
      </Sheet>
    )
  ]
} satisfies Meta<typeof ApplicationEditor>

export default meta
type Story = StoryObj<typeof meta>

export const Interview: Story = {}
export const NewSaved: Story = { args: { application: DETAILS_BARE } }
export const Offer: Story = { args: { application: { ...DETAILS, status: 'offer' } } }
