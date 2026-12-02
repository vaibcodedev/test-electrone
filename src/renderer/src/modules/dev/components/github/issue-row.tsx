import type { ReactElement } from 'react'
import { CircleDot, GitPullRequest, MessageSquare } from 'lucide-react'
import type { GithubIssue } from '@shared/domain/dev'
import { openUrl } from '@/lib/platform/open-url'
import { fmtRelative } from '@/lib/format/format'
import { Badge } from '@/components/ui/badge'
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from '@/components/ui/item'

export function IssueRow({ issue: i }: { issue: GithubIssue }): ReactElement {
  return (
    <Item asChild size="sm" variant="muted" className="cursor-pointer">
      <button type="button" className="w-full text-left" onClick={() => openUrl(i.url)}>
        <ItemMedia variant="icon" className="bg-card">
          {i.isPullRequest ? <GitPullRequest /> : <CircleDot className="text-success" />}
        </ItemMedia>
        <ItemContent className="min-w-0">
          <ItemTitle className="w-full truncate">
            {i.title} <span className="font-normal text-muted-foreground">#{i.number}</span>
          </ItemTitle>
          <ItemDescription className="flex flex-wrap items-center gap-1.5 text-meta">
            <Badge variant="outline">{i.repo}</Badge>
            {i.labels.map((l) => (
              <Badge key={l.name} variant="soft" className="bg-card">
                <span className="size-1.5 rounded-full" style={{ background: l.color }} />
                {l.name}
              </Badge>
            ))}
            <span>
              {i.author} · оновлено {fmtRelative(i.updatedAt)}
            </span>
            {i.comments > 0 && (
              <span className="inline-flex items-center gap-0.5">
                <MessageSquare className="size-3" /> {i.comments}
              </span>
            )}
          </ItemDescription>
        </ItemContent>
      </button>
    </Item>
  )
}
