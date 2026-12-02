import type { Meta, StoryObj } from '@storybook/react-vite'
import { CodeBlock } from './code-block'

const TS = `import { useMemo } from 'react'

export function useDebounce<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debounced
}
`

const meta = {
  title: 'Common/Editor/CodeBlock',
  component: CodeBlock,
  args: { code: TS, language: 'typescript', className: 'w-120' }
} satisfies Meta<typeof CodeBlock>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}
export const Json: Story = {
  args: { language: 'json', code: '{\n  "name": "vault",\n  "version": "0.1.0-beta.72"\n}' }
}
export const Bash: Story = { args: { language: 'bash', code: 'npm run build\nnpm run lint' } }
/** Clipped to `maxLines` with scrolling. */
export const MaxLines: Story = { args: { maxLines: 4 } }
/** Card preview: no scrollbars, the first lines with a soft fade. */
export const Preview: Story = { args: { preview: true, maxLines: 4 } }
