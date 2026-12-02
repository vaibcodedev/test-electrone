import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Avatar, AvatarBadge, AvatarFallback, AvatarGroup, AvatarGroupCount } from '../avatar'

const SIZES = ['sm', 'default', 'lg'] as const

const meta = { title: 'UI/Avatar', component: Avatar } satisfies Meta<typeof Avatar>

export default meta
type Story = StoryObj<typeof meta>

export const Sizes: Story = {
  render: (): ReactElement => (
    <div className="flex items-center gap-3">
      {SIZES.map((size) => (
        <Avatar key={size} size={size}>
          <AvatarFallback>ОП</AvatarFallback>
          <AvatarBadge className="bg-success" />
        </Avatar>
      ))}
    </div>
  )
}

export const Group: Story = {
  render: (): ReactElement => (
    <AvatarGroup>
      {['АБ', 'ВГ', 'ДЕ'].map((initials) => (
        <Avatar key={initials}>
          <AvatarFallback>{initials}</AvatarFallback>
        </Avatar>
      ))}
      <AvatarGroupCount>+3</AvatarGroupCount>
    </AvatarGroup>
  )
}
