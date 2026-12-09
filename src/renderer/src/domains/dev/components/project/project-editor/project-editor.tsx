import { useState, type ReactElement } from 'react'
import { X } from 'lucide-react'
import { devProjectInputSchema, type DevProject } from '@shared/domain/dev'
import { limitsOf } from '@/lib/form/limits'
import { useApiMutation } from '@/api/query'
import { useAutosave } from '@/hooks/form/use-autosave'
import { usePublishOpenRecord } from '@/hooks/record/use-open-record'
import { InlineTitle } from '@/components/common/record/inline-title'
import { TimerButton } from '@/components/common/record/timer'
import { IconAction } from '@/components/common/actions/icon-action'
import { LinkPicker } from '@/components/common/record/link-picker'
import { MentionsPanel } from '@/components/common/record/mentions-panel'
import { LoadError } from '@/components/common/feedback/load-error'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useProjectHub } from '../../../hooks/use-project-hub'
import { useDepsCheck } from '../../../hooks/use-deps-check'
import { RELATED_HINT } from '../../../model/hub'
import { ProjectOpenBar } from '../project-open-bar'
import { SuggestionsNotice } from '../suggestions-notice'
import { MentionSuggestions } from '../mention-suggestions'
import { RelatedRecords } from '../related-records'
import { DepsPanel } from '../deps-panel'
import { ProjectFields } from '../project-fields'

const LIMITS = limitsOf(devProjectInputSchema)

type Tab = 'project' | 'related' | 'deps'

/**
 * A local project's page in the sheet: the name with «Таймер» and ✕, the folder in the editor / terminal / Explorer,
 * then three tabs — «Проєкт» (its settings), «Пов’язане» (records tied through «Зв’язки» and its tag, and the ones
 * that mention it), «Залежності» (npm outdated + audit). Records mentioning the project are announced on opening.
 */
export function ProjectEditor({
  project: p,
  onClose
}: {
  project: DevProject
  onClose: () => void
}): ReactElement {
  const [tab, setTab] = useState<Tab>('project')
  const update = useApiMutation('devProjects', 'update')
  const open = useApiMutation('devProjects', 'open')
  const [name, setName] = useAutosave(
    p.name,
    (v) => v.trim() && update.mutate({ id: p.id, patch: { name: v.trim() } })
  )
  const hub = useProjectHub(p.id)
  const deps = useDepsCheck(p.id)
  const entity = { type: 'devProject' as const, id: p.id }
  // The open record of the window: Ctrl+Shift+T starts the timer on this project.
  usePublishOpenRecord(entity.type, entity.id)
  const relatedCount = hub.related?.items.length ?? 0

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <InlineTitle value={name} onChange={setName} maxLength={LIMITS.name} />
        </div>
        <TimerButton target={entity} />
        {/* The sheet's ✕ in the row (the sheet draws none): in its corner it lay over «Таймер». */}
        <IconAction size="icon-sm" label="Закрити" shortcut="Esc" onClick={onClose}>
          <X />
        </IconAction>
      </div>

      <ProjectOpenBar
        editor={p.editor}
        disabled={!p.exists}
        onOpen={(target) => open.mutate({ projectId: p.id, target })}
      />

      {tab !== 'related' && hub.suggestions.length > 0 && (
        <SuggestionsNotice
          name={p.name}
          count={hub.suggestions.length}
          linking={hub.linking}
          onReview={() => setTab('related')}
          onLinkAll={hub.linkAll}
        />
      )}

      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className="gap-5">
        <TabsList>
          <TabsTrigger value="project">Проєкт</TabsTrigger>
          <TabsTrigger value="related">
            Пов’язане
            {relatedCount > 0 && <span className="text-muted-foreground">{relatedCount}</span>}
          </TabsTrigger>
          <TabsTrigger value="deps">Залежності</TabsTrigger>
        </TabsList>
        <TabsContent value="project">
          <ProjectFields project={p} onClose={onClose} />
        </TabsContent>
        <TabsContent value="related" className="flex flex-col gap-6">
          <MentionSuggestions
            name={p.name}
            items={hub.suggestions}
            linking={hub.linking}
            onLink={hub.linkOne}
            onLinkAll={hub.linkAll}
            onHide={hub.hide}
          />
          {hub.relatedFailed ? (
            <LoadError title="Не вдалося завантажити пов’язані записи" onRetry={hub.retryRelated} />
          ) : (
            hub.related && (
              <RelatedRecords
                related={hub.related}
                onUnlink={hub.unlink}
                picker={
                  <LinkPicker entity={entity} linked={hub.related.items} hint={RELATED_HINT} />
                }
              />
            )
          )}
          <MentionsPanel entity={entity} />
        </TabsContent>
        <TabsContent value="deps">
          <DepsPanel
            report={p.deps}
            hasPackage={p.exists && p.packageManager !== null}
            checking={deps.checking}
            error={deps.error}
            onCheck={deps.check}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}
