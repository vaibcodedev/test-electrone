import { BookOpen, CircleDot, Copy, GitBranch, Package } from 'lucide-react'
import {
  LIBRARY_STATUS_LABEL,
  LIBRARY_STATUSES,
  type Library,
  type LibraryPatch
} from '@shared/domain/libraries'
import { isLikelyUrl } from '@/lib/form/limits'
import { useApiMutation } from '@/api/query'
import { openUrl } from '@/lib/platform/open-url'
import { copyText } from '@/components/common/actions/copy-text'
import { defineRecordMenu, type MenuItemSpec } from '@/components/common/record-menu'
import {
  choiceSubmenu,
  useOpenItem,
  useTagsSubmenu,
  useTrashItem
} from '@/components/common/record-menu'

const site = (url: string, label: string, icon: typeof Package): MenuItemSpec | false =>
  !!url.trim() && isLikelyUrl(url) && { label, icon, run: () => void openUrl(url) }

/** A JS library's right click and «⋯»: the install command, its sites, the status. */
export const libraryMenu = defineRecordMenu<Library, { onOpen: () => void }>({
  title: (l) => l.name,
  entity: (l) => ({ type: 'library', id: l.id }),
  useGroups(l, { onOpen }) {
    const ref = { type: 'library' as const, id: l.id }
    const update = useApiMutation('libraries', 'update')
    const save = (patch: LibraryPatch): void => update.mutate({ id: l.id, patch })
    return {
      open: [
        useOpenItem(ref, onOpen),
        !!l.installCmd.trim() && {
          label: 'Копіювати команду',
          icon: Copy,
          run: () => void copyText(l.installCmd, 'Команду скопійовано')
        },
        site(l.npmUrl, 'Відкрити npm', Package),
        site(l.githubUrl, 'Відкрити GitHub', GitBranch),
        site(l.docsUrl, 'Відкрити документацію', BookOpen)
      ],
      state: [
        choiceSubmenu(
          'Статус',
          CircleDot,
          LIBRARY_STATUSES,
          l.status,
          (s) => LIBRARY_STATUS_LABEL[s],
          (status) => save({ status })
        ),
        useTagsSubmenu(l.tags, (tagIds) => save({ tagIds }))
      ],
      danger: [useTrashItem('libraries', ref, 'Бібліотеку переміщено в кошик')]
    }
  }
})
