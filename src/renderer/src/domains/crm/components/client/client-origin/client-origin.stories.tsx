import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordCard } from '@/components/common/record/record-card'
import { ClientOrigin } from './'
import { CLIENT_SUMMARY, PLATFORMS } from '../../crm.fixtures'
import { seeded } from '@/lib/storybook/seed'

/** The line under the client's name on its card: platform with its dot, company · country. */
const meta = {
  title: 'Domains/Crm/Client/ClientOrigin',
  component: ClientOrigin,
  args: { client: CLIENT_SUMMARY },
  decorators: [
    seeded([[['platforms', 'list'], PLATFORMS]]),
    (Story): ReactElement => (
      <div className="w-72">
        <RecordCard layout="row" density="compact">
          <RecordCard.Title>Клієнт</RecordCard.Title>
          <Story />
        </RecordCard>
      </div>
    )
  ]
} satisfies Meta<typeof ClientOrigin>

export default meta
type Story = StoryObj<typeof meta>

export const PlatformAndPlace: Story = {}
/** Long names: both parts end with «…», the dot stays, the whole line is the tooltip. */
export const Long: Story = {
  args: {
    client: {
      ...CLIENT_SUMMARY,
      company: 'Довга компанія з довгою назвою',
      country: 'Сполучені Штати Америки'
    }
  }
}
/** A direct client: only the place. */
export const Direct: Story = { args: { client: { ...CLIENT_SUMMARY, platformId: null } } }
