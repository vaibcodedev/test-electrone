import type { Meta, StoryObj } from '@storybook/react-vite'
import { CutNote } from './cut-note'

/** «Показано перші N»: the note under a cut list with the button to the rest. */
const meta = {
  title: 'Domains/Jobs/Interviews/CutNote',
  component: CutNote,
  args: { where: 'у списку вакансій', label: 'Усі вакансії', onClick: () => undefined }
} satisfies Meta<typeof CutNote>

export default meta
type Story = StoryObj<typeof meta>

export const Note: Story = {}
