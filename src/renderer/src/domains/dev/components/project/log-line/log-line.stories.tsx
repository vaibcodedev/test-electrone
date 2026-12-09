import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { appendChunks, EMPTY_LOG } from '../../../model/log-rows'
import { LogLine } from './'

const ESC = '\u001b'
const row = (
  text: string,
  stream: 'out' | 'err' | 'sys' = 'out'
): ReturnType<typeof appendChunks>['rows'][number] =>
  appendChunks(EMPTY_LOG, [{ runId: 'r', seq: 1, text, stream }]).rows[0]

const meta = {
  title: 'Domains/Dev/Project/LogLine',
  component: LogLine,
  args: {
    index: 0,
    number: null,
    gutter: 3,
    row: row(`${ESC}[32m✓${ESC}[0m built in ${ESC}[1m412 ms${ESC}[0m`)
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-xl rounded-xl bg-(--code-bg) py-2 font-mono text-caption text-(--code-fg)">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof LogLine>

export default meta
type Story = StoryObj<typeof meta>

export const Coloured: Story = {}
export const WithNumber: Story = { args: { number: 128, gutter: 3 } }
export const Stderr: Story = { args: { row: row('Error: boom', 'err') } }
export const System: Story = { args: { row: row('$ npm run dev', 'sys') } }
export const Marked: Story = {
  args: {
    marks: {
      ranges: [
        { start: 2, end: 7 },
        { start: 11, end: 14 }
      ],
      active: 1
    }
  }
}
export const Wrapped: Story = {
  args: { row: row('a long line without any break '.repeat(8)) },
  decorators: [
    (Story): ReactElement => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
}
