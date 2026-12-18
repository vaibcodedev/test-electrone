import type { EntityRef } from '@shared/domain/common'
import { useApi } from '@/api/query'

/**
 * The aside's sections that load their own data after the record (links, mentions, files) have it, failed or not.
 * The same queries as LinksPanel, MentionsPanel and AttachmentsPanel (one request each, shared by the cache).
 */
export function useAsideLoaded(entity: EntityRef, files: boolean): boolean {
  const links = useApi('links', 'list', entity)
  const mentions = useApi('mentions', 'list', entity)
  const attached = useApi('files', 'list', entity, { enabled: files })
  return !links.isPending && !mentions.isPending && (!files || !attached.isPending)
}
