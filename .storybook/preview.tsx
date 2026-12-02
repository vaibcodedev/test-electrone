import type { ReactElement } from 'react'
import type { Decorator, Preview } from '@storybook/react-vite'
import { withThemeByClassName } from '@storybook/addon-themes'
import '@/styles/globals.css'
import { configureZod } from '@shared/zod-locale'
import { installMockBridge } from './mock-api'
import { withAppProviders } from './with-app-providers'

installMockBridge()
configureZod()

/** App look: the sage `--frame` around a paper `--card` panel (docs/design-system.md). */
const withPanel: Decorator = (Story): ReactElement => (
  <div className="min-h-screen bg-frame p-4">
    <div className="min-h-[calc(100vh-2rem)] rounded-[28px] bg-card p-6 text-foreground">
      <Story />
    </div>
  </div>
)

const preview: Preview = {
  parameters: {
    layout: 'fullscreen',
    controls: { matchers: { color: /(background|color)$/i, date: /date$/i } },
    options: { storySort: { order: ['UI'] } }
  },
  decorators: [
    withThemeByClassName({ themes: { light: '', dark: 'dark' }, defaultTheme: 'light' }),
    withAppProviders,
    withPanel
  ]
}

export default preview
