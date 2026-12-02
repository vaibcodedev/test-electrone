import { RefreshCw } from 'lucide-react'
import { P, SettingsLink } from '../../components/blocks'
import type { GuideSection } from '../../model/types'

export const updatesSection: GuideSection = {
  id: 'updates',
  title: 'Оновлення',
  icon: RefreshCw,
  route: '/settings#updates',
  body: (
    <P>
      Vault зараз у беті (версії 0.1.0-beta.N). Оновлення завантажуються самі з GitHub Releases і
      встановлюються під час перезапуску; перевірити вручну можна в{' '}
      <SettingsLink section="updates">Налаштування → Оновлення</SettingsLink>. Дані під час
      оновлення не чіпаються.
    </P>
  )
}
