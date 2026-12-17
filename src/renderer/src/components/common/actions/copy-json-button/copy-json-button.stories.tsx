import type { Meta, StoryObj } from '@storybook/react-vite'
import { CopyJsonButton } from './copy-json-button'

const getData = (): unknown => [
  { title: 'Нотатки до співбесіди', body: 'Повторити замикання', tags: ['співбесіда'] }
]

const meta = {
  title: 'Common/Actions/CopyJsonButton',
  component: CopyJsonButton,
  args: { what: 'ідеї', getData }
} satisfies Meta<typeof CopyJsonButton>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** `getData` may be async: a paged list fetches everything first, the button is busy meanwhile. */
export const AsyncData: Story = {
  args: {
    getData: () => new Promise((resolve) => setTimeout(() => resolve([{ title: 'А' }]), 1500))
  }
}

/** Nothing to copy: the button is not drawn at all (the story is empty on purpose). */
export const Hidden: Story = { args: { disabled: true } }
