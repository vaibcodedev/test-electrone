import type { StorybookConfig } from '@storybook/react-vite'
import tailwindcss from '@tailwindcss/vite'
import { aliases } from '../aliases.mjs'

/** Debug catalogue of the renderer components (docs/architecture.md §8). Stories live next to their component. */
const config: StorybookConfig = {
  stories: ['../src/renderer/src/**/*.stories.@(ts|tsx)', '../src/mobile/**/*.stories.@(ts|tsx)'],
  addons: ['@storybook/addon-themes', '@storybook/addon-a11y'],
  framework: '@storybook/react-vite',
  async viteFinal(viteConfig) {
    const { mergeConfig } = await import('vite')
    return mergeConfig(viteConfig, {
      // Same aliases and Tailwind v4 plugin as the renderer (electron.vite.config.ts).
      resolve: { alias: aliases('@', '@shared'), dedupe: ['react', 'react-dom'] },
      // Pre-bundled with the same React as everything else (a second copy broke its hooks).
      optimizeDeps: { include: ['@shadcn/react/message-scroller'] },
      plugins: [tailwindcss()]
    })
  }
}

export default config
