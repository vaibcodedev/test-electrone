import type { Meta, StoryObj } from '@storybook/react-vite'
import { MenuKeysHint } from './menu-keys-hint'

const meta = { title: 'Common/Editor/MenuKeysHint', component: MenuKeysHint } satisfies Meta<
  typeof MenuKeysHint
>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
