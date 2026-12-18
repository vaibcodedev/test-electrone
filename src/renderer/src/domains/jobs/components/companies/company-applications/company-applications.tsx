import { type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { useInfiniteApi } from '@/api/query'
import { presenceProps, usePresenceList } from '@/hooks/ui/use-presence-list'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle
} from '@/components/ui/item'
import { SectionLabel } from '@/components/common/data/section-label'
import { APP_STATUS_LABEL, appStatusVariant, salaryLabel } from '../../../model/labels'

const appKey = (a: { id: string }): string => a.id

export function CompanyApplications({ companyId }: { companyId: string }): ReactElement {
  const navigate = useNavigate()
  // A long history pages from the server, 30 at a time (docs/design-system.md → Длинные колонки и история).
  const list = useInfiniteApi('jobs', 'list', { companyId }, 30)
  // list.items is memoised: «Показати ще» unfolds the next page under the list instead of dropping it in.
  const rows = usePresenceList(list.items, appKey, list.isLoading)
  return (
    <section className="flex flex-col gap-2">
      <SectionLabel>Вакансії в компанії</SectionLabel>
      {list.isLoading ? null : list.items.length === 0 ? (
        <p className="text-body leading-relaxed text-muted-foreground">
          Вакансій у цій компанії поки немає.
        </p>
      ) : (
        // The 6px between rows is inside each row (pb-1.5): a gap would stay while a row unfolds and then jump.
        <ItemGroup className="-mb-1.5">
          {rows.map((row) => {
            const a = row.item
            const salary = salaryLabel(a.salaryMin, a.salaryMax, a.currency)
            return (
              <div key={row.key} {...presenceProps(row)}>
                <div className="pb-1.5">
                  <Item asChild size="xs" variant="muted" className="cursor-pointer">
                    <button
                      type="button"
                      className="w-full text-left"
                      onClick={() => navigate(`/jobs/applications?open=${a.id}`)}
                    >
                      <ItemContent className="min-w-0">
                        <ItemTitle className="w-full truncate">{a.title}</ItemTitle>
                        {salary && (
                          <ItemDescription className="text-meta">{salary}</ItemDescription>
                        )}
                      </ItemContent>
                      <ItemActions>
                        <Badge variant={appStatusVariant(a.status)}>
                          {APP_STATUS_LABEL[a.status]}
                        </Badge>
                      </ItemActions>
                    </button>
                  </Item>
                </div>
              </div>
            )
          })}
        </ItemGroup>
      )}
      {list.hasMore && (
        <Button
          variant="soft"
          size="xs"
          className="self-start"
          disabled={list.loadingMore}
          onClick={list.loadMore}
        >
          Показати ще
        </Button>
      )}
    </section>
  )
}
