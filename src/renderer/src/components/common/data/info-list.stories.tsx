import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Copy } from 'lucide-react'
import { IconAction } from '../actions/icon-action'
import { InfoList, InfoRow } from './info-list'

// The rows are the stories' own children, so `args` stay untyped.
const meta: Meta = { title: 'Common/Data/InfoList', component: InfoList }

export default meta
type Story = StoryObj

export const Default: Story = {
  render: (): ReactElement => (
    <div className="w-96">
      <InfoList>
        <InfoRow label="Компанія">Acme Corp</InfoRow>
        <InfoRow label="Статус">В роботі</InfoRow>
        <InfoRow label="Дата">25 листопада</InfoRow>
      </InfoList>
    </div>
  )
}

/** A long value ends with «…», the full text is the tooltip; `actions` sit at the right edge. */
export const LongValueAndActions: Story = {
  render: (): ReactElement => (
    <div className="w-80">
      <InfoList>
        <InfoRow label="Посилання">
          https://example.com/jobs/senior-frontend-developer-react-typescript-remote-2026
        </InfoRow>
        <InfoRow
          label="Пошта"
          actions={
            <IconAction label="Скопіювати">
              <Copy />
            </IconAction>
          }
        >
          hr@example.com
        </InfoRow>
      </InfoList>
    </div>
  )
}
