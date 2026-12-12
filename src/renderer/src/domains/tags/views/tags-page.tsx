import { useState, type ReactElement } from 'react'
import { useSearchParams } from 'react-router'
import { Plus, Tags, Trash2 } from 'lucide-react'
import { emptyBaseOptions, useApiMutation, useInfiniteApi, useInPlaceApi } from '@/api/query'
import { useRouteBaseEmpty } from '@/components/common/feedback/page-skeleton'
import { LoadError } from '@/components/common/feedback/load-error'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { Field } from '@/components/common/form/field'
import { VirtualList } from '@/components/common/data/virtual-list'
import { EntityRow } from '@/components/common/record/entity-link'
import { ColorSwatches } from '@/components/common/form/color-swatches'
import { Confirm } from '@/components/common/feedback/confirm'
import { SectionLabel } from '@/components/common/data/section-label'
import { DisabledHint } from '@/components/common/form/disabled-hint'
import { useFormGate } from '@/hooks/form/use-form-gate'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput
} from '@/components/ui/input-group'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemMedia,
  ItemTitle
} from '@/components/ui/item'
import { plural } from '@/lib/format/format'
import { limitsOf } from '@/lib/form/limits'
import { cn } from '@/lib/utils'
import { useRevealPicked } from '../hooks/use-reveal-picked'
import { tagInputSchema } from '@shared/domain/system'
import { PALETTE } from '@shared/colors'

const TAG_LIMITS = limitsOf(tagInputSchema)

/** Everything carrying the tag, paged (keyed by tag: another tag's rows never stand under this name). */
function TaggedRecords({ tagId, tagName }: { tagId: string; tagName: string }): ReactElement {
  const page = useInfiniteApi('tags', 'entities', { tagId })
  if (!page.isLoading && !page.isError && !page.items.length)
    return (
      <p className="text-caption text-muted-foreground">
        Додайте цю мітку до ідеї, сніпета чи дизайну — запис з’явиться тут.
      </p>
    )
  return (
    // Height follows the content up to 60vh, then scrolls; rows are virtualized. Beside the list (two columns) the
    // card stays in view, so the rows stop where the window ends.
    <VirtualList
      ownScroll
      className="-mx-2.5 max-h-[60vh] flex-none @2xl/page:max-h-[max(14rem,calc(100vh-33rem))]"
      items={page.items}
      loading={page.isLoading}
      hasMore={page.hasMore}
      loadingMore={page.loadingMore}
      onLoadMore={page.loadMore}
      error={page.isError}
      onRetry={() => void page.refetch()}
      getKey={(e) => `${e.type}:${e.id}`}
      estimateSize={40}
      gap={0}
      renderItem={(e) => <EntityRow item={e} menu={{ tag: { id: tagId, name: tagName } }} />}
    />
  )
}

/** Global tags shared by all modules: rename, recolor, delete, and see everything carrying a tag. */
export function TagsPage(): ReactElement {
  const [params, setParams] = useSearchParams()
  const selected = params.get('tag')
  // No tags yet (the menu's counts): the empty state at once, no skeleton.
  const query = useInPlaceApi('tags', 'list', undefined, emptyBaseOptions(useRouteBaseEmpty()))
  const { data: tags = [], isLoading } = query
  const noTags = !isLoading && tags.length === 0
  const create = useApiMutation('tags', 'create', { openInEdit: false })
  const update = useApiMutation('tags', 'update')
  const remove = useApiMutation('tags', 'remove', { successMessage: 'Мітку видалено' })
  const [name, setName] = useState('')
  const current = tags.find((t) => t.id === selected)
  const { card: pickedCard, pick } = useRevealPicked(current?.id)
  // An imported colour outside the palette stays visible and selected, first in the row.
  const custom =
    current?.color && !(PALETTE as readonly string[]).includes(current.color) ? current.color : null
  const swatches = custom ? [custom, ...PALETTE] : PALETTE

  const submit = async (): Promise<void> => {
    const value = name.trim()
    if (!value) return
    const tag = await create.mutateAsync({
      name: value,
      color: PALETTE[tags.length % PALETTE.length]
    })
    setName('')
    setParams({ tag: tag.id })
  }

  // The name is required: «Додати» is off while it is empty, Enter adds nothing (useFormGate).
  const { attach, reason, submit: gate } = useFormGate(true, create.isPending)
  if (query.failed) return <LoadError title="Не вдалося завантажити мітки" onRetry={query.retry} />
  return (
    <Page>
      <PageHeader
        title="Мітки"
        subtitle="Спільні для всіх розділів: одна мітка «shopify» знайде ідеї, сніпети, дизайни й помилки."
      />
      <PageBody>
        <div
          className={cn(
            // Two columns from @2xl of the page; narrower (960 with the AI chat) the picked tag goes first, over
            // the list — side by side its records were cut off entirely.
            // grid-cols-1, not the implicit auto track: a long unbroken tag name widened it past the page.
            'grid grid-cols-1 items-start gap-3 @2xl/page:grid-cols-[minmax(220px,280px)_minmax(0,1fr)] @4xl/page:grid-cols-[minmax(280px,360px)_minmax(0,1fr)]',
            !current && 'min-h-full'
          )}
        >
          <Card className="gap-3">
            <CardContent className="flex flex-col gap-3">
              <form ref={attach} onSubmit={(e) => gate(e, submit)}>
                <InputGroup className="bg-card">
                  {/* data-page-new: there is no lime button in the header, so `N` puts the caret here. */}
                  <InputGroupInput
                    data-page-new
                    aria-label="Нова мітка"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Нова мітка"
                    maxLength={TAG_LIMITS.name}
                  />
                  <InputGroupAddon align="inline-end">
                    <DisabledHint reason={reason}>
                      <InputGroupButton
                        type="submit"
                        variant={name.trim() ? 'lime' : 'ghost'}
                        size="xs"
                        className="rounded-full"
                        disabled={!!reason || create.isPending}
                      >
                        <Plus /> Додати
                      </InputGroupButton>
                    </DisabledHint>
                  </InputGroupAddon>
                </InputGroup>
              </form>
              {tags.length > 0 && (
                <ItemGroup className="gap-1">
                  {tags.map((t) => {
                    const active = selected === t.id
                    return (
                      <Item
                        key={t.id}
                        asChild
                        size="xs"
                        variant={active ? 'active' : 'default'}
                        className="px-3"
                      >
                        <button
                          type="button"
                          className="w-full text-left"
                          onClick={() => {
                            pick(t.id)
                            setParams({ tag: t.id })
                          }}
                          aria-current={active || undefined}
                        >
                          <ItemMedia>
                            <span
                              className="size-2.5 rounded-full"
                              style={{ background: t.color ?? 'var(--muted-foreground)' }}
                            />
                          </ItemMedia>
                          <ItemContent className="min-w-0">
                            <ItemTitle className="w-full truncate font-normal" title={t.name}>
                              {t.name}
                            </ItemTitle>
                          </ItemContent>
                          <ItemActions>
                            <Badge
                              variant="soft"
                              className={cn(
                                'tabular-nums',
                                active && 'bg-ink-foreground/10 text-ink-foreground'
                              )}
                            >
                              {t.usage}
                            </Badge>
                          </ItemActions>
                        </button>
                      </Item>
                    )
                  })}
                </ItemGroup>
              )}
            </CardContent>
          </Card>

          {/* With nothing picked the card takes the full height: its empty state sits in the middle of the page. */}
          <Card
            ref={pickedCard}
            className={cn(
              'order-first gap-4 @2xl/page:order-none',
              !current && 'self-stretch',
              // A long tag list scrolls under it: the picked tag and its records stay in view, and «Виберіть
              // мітку» stays in the middle of the window, not of the whole list.
              '@2xl/page:sticky @2xl/page:top-0',
              !current &&
                '@2xl/page:h-full @2xl/page:max-h-[calc(100vh-12rem)] @2xl/page:self-start',
              // «Виберіть мітку» beside the list, not over it: on a narrow page it would push the list down.
              !current && !noTags && 'hidden @2xl/page:flex'
            )}
          >
            {noTags ? (
              <EmptyState
                illustration="pin"
                title="Міток ще немає"
                hint="Створіть першу ліворуч або прямо в записі — вона з’явиться в усіх розділах."
                className="py-10"
              />
            ) : !current ? (
              <EmptyState
                icon={Tags}
                title="Виберіть мітку"
                hint="Тут з’явиться все, що нею позначено, з усіх розділів."
                className="py-10"
              />
            ) : (
              <>
                <CardHeader>
                  <CardTitle className="font-display text-stat-sm wrap-anywhere text-foreground">
                    {current.name}
                  </CardTitle>
                  <CardDescription>
                    {current.usage
                      ? `${current.usage} ${plural(current.usage, ['запис', 'записи', 'записів'])}`
                      : 'Поки нічим не позначено'}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-5">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
                    <Field label="Назва">
                      <Input
                        key={current.id + current.name}
                        defaultValue={current.name}
                        maxLength={TAG_LIMITS.name}
                        className="bg-card"
                        onBlur={(e) => {
                          const value = e.target.value.trim()
                          // A tag can't be nameless: an erased name comes back instead of leaving an empty field.
                          if (!value) e.target.value = current.name
                          else if (value !== current.name)
                            update.mutate({ id: current.id, patch: { name: value } })
                        }}
                        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                      />
                    </Field>
                    <Confirm
                      title={`Видалити мітку «${current.name}»?`}
                      description="Записи залишаться, зникне лише мітка."
                      onConfirm={() => {
                        remove.mutate(current.id)
                        setParams({})
                      }}
                    >
                      <Button variant="ghost" className="hover:text-destructive">
                        <Trash2 /> Видалити
                      </Button>
                    </Confirm>
                  </div>
                  <Field label="Колір">
                    <ColorSwatches
                      colors={swatches}
                      value={current.color}
                      onChange={(c) => c && update.mutate({ id: current.id, patch: { color: c } })}
                    />
                  </Field>
                  <div className="flex flex-col gap-1">
                    <SectionLabel>Позначено</SectionLabel>
                    <TaggedRecords key={current.id} tagId={current.id} tagName={current.name} />
                  </div>
                </CardContent>
              </>
            )}
          </Card>
        </div>
      </PageBody>
    </Page>
  )
}
