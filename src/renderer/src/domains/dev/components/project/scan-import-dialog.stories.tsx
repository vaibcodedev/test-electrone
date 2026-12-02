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
      root: 'C:\Projects',
      items: [
        {
          name: 'vault-landing',
          path: 'C:\Projects\vault-landing',
          hasGit: true,
          hasPackage: true
        },
        { name: 'design-notes', path: 'C:\Projects\design-notes', hasGit: true, hasPackage: false },
        { name: 'scratch', path: 'C:\Projects\scratch', hasGit: false, hasPackage: true }
      ]
    }
  }
}
export const NothingFound: Story = { args: { scan: { root: 'C:\Projects', items: [] } } }
