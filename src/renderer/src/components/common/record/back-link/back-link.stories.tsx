import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { BackLink } from './back-link'
import { BackFitContext } from './back-fit'

const meta = {
  title: 'Common/Record/BackLink',
  component: BackLink,
  args: { label: 'Чек-листи', to: '/checklists' }
} satisfies Meta<typeof BackLink>

export default meta
type Story = StoryObj<typeof meta>

/** A plain link back to the list. */
export const ToList: Story = {}

/** An exit that asks first (unsaved changes): a button instead of a link. */
export const WithConfirm: Story = {
  args: { to: undefined, label: 'Галерея', onClick: () => undefined }
}

/** The parent record after the list; a long name is cut with «…» in a tight row. */
export const WithTrail: Story = {
  args: {
    label: 'Проєкти',
    to: '/clients?tab=projects',
    trail: {
      to: '/clients/c1',
      label: 'ТОВ «Дуже довга назва клієнта з повним юридичним найменуванням»'
    }
  },
  render: (args): ReactElement => (
    <div className="w-72 rounded-2xl border bg-card p-3">
      <BackLink {...args} />
    </div>
  )
}

/** Only the arrow (RecordActions found no room for the word): the name is in the tooltip and read aloud. */
export const IconOnly: Story = {
  render: (args): ReactElement => (
    <BackFitContext.Provider value="icon">
      <BackLink {...args} />
    </BackFitContext.Provider>
  )
}
