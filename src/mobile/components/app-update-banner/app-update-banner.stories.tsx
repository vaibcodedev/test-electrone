import type { Meta, StoryObj } from '@storybook/react-vite'
import { AppUpdateBannerView } from './app-update-banner-view'

const meta = {
  title: 'Mobile/AppUpdateBanner',
  component: AppUpdateBannerView,
  args: { onRestart: () => undefined }
} satisfies Meta<typeof AppUpdateBannerView>

export default meta
type Story = StoryObj<typeof meta>

/** A newer phone app is ready: «Перезапустити». */
export const Ready: Story = {}
