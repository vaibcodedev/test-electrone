import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TitleCount } from './'

const meta = {
  title: 'Common/Data/TitleCount',
  component: TitleCount,
  args: { n: 12, forms: ['дошка', 'дошки', 'дошок'] },
  render: (args): ReactElement => (
    <h1 className="font-display text-title">
      Дошки
      <TitleCount {...args} />
    </h1>
  )
} satisfies Meta<typeof TitleCount>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
/** More pages to load: the number of the loaded ones with «+». */
export const HasMore: Story = { args: { n: 100, hasMore: true } }
