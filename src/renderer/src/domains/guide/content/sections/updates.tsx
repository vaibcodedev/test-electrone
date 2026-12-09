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
      встановлюються тихо, без вікон установника: кнопкою «Оновити» на плашці в бічній панелі (в
      налаштуваннях — «Перезапустити й оновити»; Vault запуститься знову сам) або під час виходу з
      Vault. Перевірити вручну можна в{' '}
      <SettingsLink section="updates">Налаштування → Оновлення</SettingsLink>. Дані під час
      оновлення не чіпаються. Якщо Windows не дала встановити оновлення, з’явиться вікно з причиною
      й шляхом до журналу установки, а встановлена версія лишиться робочою.
    </P>
  )
}
