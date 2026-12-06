import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { LivePreview } from './live-preview'

const HTML = '<div class="p-6 text-center text-lg font-semibold">Привіт, Vault</div>'
const TSX = `export default function Demo() {
  return <button className="rounded-xl bg-black px-4 py-2 text-white">Кнопка</button>
}`

/** Live component preview in a sandboxed iframe (the sandbox page ships with the app build). */
const meta = {
  title: 'Common/Editor/LivePreview',
  component: LivePreview,
  args: { code: HTML, language: 'html', bg: 'light' },
  decorators: [
    (Story): ReactElement => (
      <div className="h-64 w-120">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof LivePreview>

export default meta
type Story = StoryObj<typeof meta>

export const Html: Story = {}
export const Component: Story = { args: { code: TSX, language: 'tsx' } }
export const Dark: Story = { args: { bg: 'dark' } }
export const Broken: Story = { args: { code: 'export default function {', language: 'tsx' } }
