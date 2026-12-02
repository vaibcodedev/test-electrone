import {
  FlaskConical,
  Keyboard,
  Moon,
  PanelLeft,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  Sun,
  Tags,
  Trash2
} from 'lucide-react'
import { useApiMutation } from '@/api/query'
import { useUi } from '@/stores/ui-store'
import { sidebarToggleLabel } from '@/lib/ui/sidebar-label'
import { useResolvedTheme } from '@/hooks/ui/use-theme'
import type { PaletteAction } from '../model/palette'

/** The palette's «Дії»: quick add, theme, shortcuts, sidebar and the app's own places. */
export function usePaletteActions({
  close,
  go
}: {
  close: () => void
  go: (route: string) => void
}): PaletteAction[] {
  const setQuickAddOpen = useUi((s) => s.setQuickAddOpen)
  const setShortcutsOpen = useUi((s) => s.setShortcutsOpen)
  const sidebarOpen = useUi((s) => s.sidebarOpen)
  const toggleSidebar = useUi((s) => s.toggleSidebar)
  const theme = useResolvedTheme()
  const updateSettings = useApiMutation('settings', 'update')
  return [
    {
      id: 'quick-add',
      label: 'Швидко додати',
      icon: <Plus />,
      keywords: ['додати', 'створити', 'нове'],
      shortcut: 'Ctrl N',
      run: () => {
        close()
        setQuickAddOpen(true)
      }
    },
    {
      id: 'theme',
      label: theme === 'dark' ? 'Увімкнути світлу тему' : 'Увімкнути темну тему',
      icon: theme === 'dark' ? <Sun /> : <Moon />,
      keywords: ['тема', 'темна', 'світла', 'оформлення'],
      run: () => updateSettings.mutate({ theme: theme === 'dark' ? 'light' : 'dark' })
    },
    {
      id: 'shortcuts',
      label: 'Гарячі клавіші',
      icon: <Keyboard />,
      keywords: ['клавіші', 'шорткати', 'довідка'],
      shortcut: 'Ctrl /',
      run: () => {
        close()
        setShortcutsOpen(true)
      }
    },
    {
      id: 'sidebar',
      label: sidebarToggleLabel(sidebarOpen ? 'expanded' : 'collapsed'),
      icon: sidebarOpen ? <PanelLeftClose /> : <PanelLeftOpen />,
      keywords: ['панель', 'меню', 'сайдбар', 'бічна', 'згорнути', 'розгорнути', 'ширше', 'місце'],
      shortcut: 'Ctrl B',
      run: () => {
        close()
        toggleSidebar()
      }
    },
    {
      id: 'menu',
      label: 'Налаштувати меню',
      icon: <PanelLeft />,
      keywords: ['меню', 'розділи', 'сховати', 'показати', 'бічна панель'],
      run: () => go('/settings#menu')
    },
    {
      id: 'trash',
      label: 'Кошик',
      icon: <Trash2 />,
      keywords: ['кошик', 'видалені', 'відновити'],
      run: () => go('/trash')
    },
    {
      id: 'tags',
      label: 'Мітки',
      icon: <Tags />,
      keywords: ['мітки', 'теги'],
      run: () => go('/tags')
    },
    {
      id: 'sandbox',
      label: 'Тестовий режим',
      icon: <FlaskConical />,
      keywords: ['тест', 'тестовий', 'пісочниця', 'демо', 'експеримент'],
      run: () => go('/settings#sandbox')
    },
    {
      id: 'settings',
      label: 'Налаштування, бекап і експорт',
      icon: <Settings />,
      keywords: ['налаштування', 'бекап', 'експорт', 'імпорт', 'журнал', 'оновлення'],
      run: () => go('/settings')
    }
  ]
}
