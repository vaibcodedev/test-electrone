import type { ReactElement } from 'react'
import { toast } from 'sonner'
import { useApiMutation } from '@/api/query'
import { Button } from '@/components/ui/button'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle
} from '@/components/ui/item'
import { SettingsSection } from '@/components/common/form/settings-section'
import { EXPORTS } from '../../model/settings'

/** «Експорт»: the whole base as Markdown or JSON. */
export function ExportSection(): ReactElement {
  const exportData = useApiMutation('backup', 'export')
  return (
    <SettingsSection
      id="export"
      title="Експорт"
      hint="Дані ніколи не замкнені в застосунку: усе вивантажується у відкриті формати."
    >
      <ItemGroup className="gap-2">
        {EXPORTS.map((x) => (
          <Item key={x.format} size="sm" className="bg-card">
            <ItemMedia variant="icon">
              <x.icon />
            </ItemMedia>
            <ItemContent>
              <ItemTitle className="font-normal">{x.title}</ItemTitle>
              <ItemDescription className="line-clamp-none text-caption">{x.hint}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <Button
                variant="soft"
                size="sm"
                aria-label={`Експортувати в ${x.title}`}
                disabled={exportData.isPending}
                onClick={() =>
                  exportData.mutate(x.format, {
                    onSuccess: (path) => path && toast.success(x.done)
                  })
                }
              >
                Експортувати
              </Button>
            </ItemActions>
          </Item>
        ))}
      </ItemGroup>
      <p className="text-caption text-muted-foreground">
        Паролі з «Доступів» до експорту не потрапляють — вони зашифровані ключем Windows і
        розшифровуються лише на цьому комп’ютері.
      </p>
    </SettingsSection>
  )
}
