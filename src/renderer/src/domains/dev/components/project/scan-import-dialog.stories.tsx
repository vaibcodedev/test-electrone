import type { Meta, StoryObj } from '@storybook/react-vite'
import { ScanImportDialog } from './scan-import-dialog'

const meta = {
  title: 'Domains/Dev/Project/ScanImportDialog',
  component: ScanImportDialog,
  args: { onClose: () => undefined }
} satisfies Meta<typeof ScanImportDialog>

export default meta
type Story = StoryObj<typeof meta>

export const Found: Story = {
  args: {
    scan: {
      root: '/projects',
      items: [
        { name: 'vault-landing', path: '/projects/vault-landing', hasGit: true, hasPackage: true },
        { name: 'design-notes', path: '/projects/design-notes', hasGit: true, hasPackage: false },
        { name: 'scratch', path: '/projects/scratch', hasGit: false, hasPackage: true }
      ]
    }
  }
}
export const NothingFound: Story = { args: { scan: { root: '/projects', items: [] } } }
