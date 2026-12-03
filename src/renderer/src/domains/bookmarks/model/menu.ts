import { BookOpen, CircleDot, Copy, ExternalLink, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { BOOKMARK_STATUSES, type Bookmark, type BookmarkPatch } from '@shared/domain/bookmarks'
import { useApiMutation } from '@/api/query'
import { copyText } from '@/components/common/actions/copy-text'
import { defineRecordMenu } from '@/components/common/record-menu'
import {
  choiceSubmenu,
  useOpenItem,
  useTagsSubmenu,
  useTrashItem
} from '@/components/common/record-menu'
import { useOpenSite } from '../hooks/use-open-site'
import { STATUS_LABEL } from './labels'

/**
 * A bookmark's right click and «⋯»: the site, «У читанні» (status only while on), the site's data again, the
 * address.
 */
export const bookmarkMenu = defineRecordMenu<Bookmark, { onOpen: () => void }>({
  title: (b) => b.title,
  entity: (b) => ({ type: 'bookmark', id: b.id }),
  useGroups(b, { onOpen }) {
    const ref = { type: 'bookmark' as const, id: b.id }
    const update = useApiMutation('bookmarks', 'update')
    // In the options, not in mutate(): the menu is gone by the time the answer comes.
    const refresh = useApiMutation('bookmarks', 'refreshMeta', {
      onSuccess: ({ ok }) => {
        if (ok) toast.success('Дані сайту оновлено')
        else toast.error('Сайт не віддав своїх даних — спробуйте пізніше')
      }
    })
    const openSite = useOpenSite()
    const save = (patch: BookmarkPatch): void => update.mutate({ id: b.id, patch })
    const url = b.url.trim()
    const web = /^https?:\/\//i.test(url)
    return {
      open: [
        useOpenItem(ref, onOpen),
        !!url && { label: 'Відкрити сайт', icon: ExternalLink, run: () => openSite(b) }
      ],
      state: [
        {
          label: 'У читанні',
          icon: BookOpen,
          on: b.reading,
          run: () => save({ reading: !b.reading })
        },
        b.reading &&
          choiceSubmenu(
            'Статус',
            CircleDot,
            BOOKMARK_STATUSES,
            b.status,
            (s) => STATUS_LABEL[s],
            (status) => save({ status })
          ),
        useTagsSubmenu(b.tags, (tagIds) => save({ tagIds })),
        web && { label: 'Оновити дані сайту', icon: RefreshCw, run: () => refresh.mutate(b.id) }
      ],
      share: [
        !!url && {
          label: 'Копіювати адресу',
          icon: Copy,
          run: () => void copyText(url, 'Адресу скопійовано')
        }
      ],
      danger: [useTrashItem('bookmarks', ref, 'Закладку переміщено в кошик')]
    }
  }
})
