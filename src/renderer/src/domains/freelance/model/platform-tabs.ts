import type { Platform } from '@shared/domain/freelance'

export type PlatformTab = 'proposals' | 'contracts' | 'credits' | 'stats' | 'settings'

/** The tabs of a platform's page; «credits» only for a platform that has them (named by it: «Connects»). */
export function platformTabs(
  platform: Pick<Platform, 'creditsName'>
): { value: PlatformTab; label: string }[] {
  return [
    { value: 'proposals', label: 'Відгуки' },
    { value: 'contracts', label: 'Контракти' },
    ...(platform.creditsName
      ? [{ value: 'credits' as PlatformTab, label: platform.creditsName }]
      : []),
    { value: 'stats', label: 'Статистика' },
    { value: 'settings', label: 'Налаштування' }
  ]
}
