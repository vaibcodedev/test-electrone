import type { ReactElement } from 'react'
import { ExternalLink, FolderOpen, Play, Square, Trash2, X } from 'lucide-react'
import { openUrl } from '@/lib/platform/open-url'
import { devProjectInputSchema, type DevProject, type Editor } from '@shared/domain/dev'
import { limitsOf } from '@/lib/form/limits'
import { api } from '@/api/client'
import { useApiMutation } from '@/api/query'
import { fmtDateTime } from '@/lib/format/format'
import { reportError } from '@/api/errors'
import { toast } from 'sonner'
import { useAutosave } from '@/hooks/form/use-autosave'
import { Field } from '@/components/common/form/field'
import { Segmented } from '@/components/common/form/segmented'
import { InlineTitle } from '@/components/common/record/inline-title'
import { SectionLabel } from '@/components/common/data/section-label'
import { MarkdownField } from '@/components/common/editor/markdown'
import { Confirm } from '@/components/common/feedback/confirm'
import { TimerButton } from '@/components/common/record/timer'
import { IconAction } from '@/components/common/actions/icon-action'
import { TimeSection } from '@/components/common/record/time-section'
import { usePublishOpenRecord } from '@/hooks/record/use-open-record'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
  ItemDescription,
  ItemGroup,
  ItemTitle
} from '@/components/ui/item'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { defaultScript, REMOVE_DESCRIPTION } from '../../../model/project'
import { repoOk } from '../../../model/project-form'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

const AUTO = '__auto'

const LIMITS = limitsOf(devProjectInputSchema)

export function ProjectEditor({
  project: p,
  onClose
}: {
  project: DevProject
  onClose: () => void
}): ReactElement {
  const update = useApiMutation('devProjects', 'update')
  const open = useApiMutation('devProjects', 'open')
  const remove = useApiMutation('devProjects', 'remove', {
    successMessage: 'Проєкт прибрано з Vault'
  })
  const run = useApiMutation('devProjects', 'run')
  const stop = useApiMutation('devProjects', 'stop')
  const save = (patch: Parameters<typeof update.mutate>[0]['patch']): void =>
    update.mutate({ id: p.id, patch })
  const [name, setName] = useAutosave(p.name, (v) => v.trim() && save({ name: v.trim() }))
  const [notes, setNotes] = useAutosave(p.notes, (v) => save({ notes: v }))
  const [repo, setRepo] = useAutosave(
    p.githubRepo,
    (v) => repoOk(v) && save({ githubRepo: v.trim() })
  )
  const scripts = Object.keys(p.scripts)
  const auto = defaultScript({ ...p, mainScript: '' })
  const timer = { type: 'devProject' as const, id: p.id }
  // The open record of the window: Ctrl+Shift+T starts the timer on this project.
  usePublishOpenRecord(timer.type, timer.id)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <InlineTitle value={name} onChange={setName} maxLength={LIMITS.name} />
        </div>
        <TimerButton target={timer} />
        {/* The sheet's ✕ in the row (the sheet draws none): in its corner it lay over «Таймер». */}
        <IconAction size="icon-sm" label="Закрити" shortcut="Esc" onClick={onClose}>
          <X />
        </IconAction>
      </div>

      <Field label="Папка">
        <InputGroup>
          {/* Clipped from the left with «…»: the folder's own name at the end is what tells projects apart.
              text-left: rtl alone pushed a short path that fits against the buttons. */}
          <span
            className="min-w-0 flex-1 truncate px-3 text-left text-body"
            title={p.path}
            dir="rtl"
          >
            <bdi>{p.path}</bdi>
          </span>
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              size="xs"
              onClick={() => open.mutate({ projectId: p.id, target: 'folder' })}
            >
              <FolderOpen /> Відкрити
            </InputGroupButton>
            <InputGroupButton
              size="xs"
              onClick={async () => {
                try {
                  const path = await api.devProjects.pickFolder()
                  if (path) save({ path })
                } catch (e) {
                  toast.error((e as Error).message)
                  reportError(e, 'dev:pickFolder')
                }
              }}
            >
              Змінити
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
      </Field>

      <div className="grid grid-cols-2 gap-4">
        <Field label="Типовий редактор">
          <Segmented<Editor>
            size="default"
            value={p.editor}
            onChange={(editor) => save({ editor })}
            options={[
              { value: 'vscode', label: 'VS Code' },
              { value: 'cursor', label: 'Cursor' }
            ]}
          />
        </Field>
        <Field label="Кнопка «Запустити»">
          <Select
            value={p.mainScript && p.mainScript in p.scripts ? p.mainScript : AUTO}
            onValueChange={(v) => save({ mainScript: v === AUTO ? '' : v })}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={AUTO}>Авто{auto ? ` (${auto})` : ''}</SelectItem>
              {scripts.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>

      <Field
        label="Репозиторій GitHub (owner/repo)"
        error={repoOk(repo) ? undefined : 'Формат: owner/repo, наприклад vercel/next.js'}
      >
        <InputGroup>
          <InputGroupInput
            value={repo}
            onChange={(e) => setRepo(e.target.value)}
            placeholder="визначається за git remote"
            spellCheck={false}
            maxLength={LIMITS.githubRepo}
            aria-invalid={!repoOk(repo) || undefined}
          />
          {repo && repoOk(repo) && (
            <InputGroupAddon align="inline-end">
              <Tooltip>
                <TooltipTrigger asChild>
                  <InputGroupButton
                    size="icon-xs"
                    aria-label="Відкрити на GitHub"
                    onClick={() => openUrl(`https://github.com/${repo}`)}
                  >
                    <ExternalLink />
                  </InputGroupButton>
                </TooltipTrigger>
                <TooltipContent>Відкрити на GitHub</TooltipContent>
              </Tooltip>
            </InputGroupAddon>
          )}
        </InputGroup>
      </Field>

      <section className="flex flex-col gap-2">
        <SectionLabel>Скрипти package.json</SectionLabel>
        {scripts.length === 0 ? (
          <p className="text-caption text-muted-foreground">
            У папці немає package.json або в ньому немає скриптів.
          </p>
        ) : (
          <ItemGroup className="gap-1">
            {scripts.map((s) => {
              const r = p.running.find((x) => x.script === s)
              return (
                <Item key={s} size="xs" variant="muted">
                  <ItemContent className="min-w-0 gap-0">
                    <ItemTitle className="font-mono text-caption">{s}</ItemTitle>
                    <ItemDescription className="truncate font-mono text-meta">
                      {p.scripts[s]}
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    {r ? (
                      <Button size="xs" variant="outline" onClick={() => stop.mutate(r.runId)}>
                        <Square /> Зупинити
                      </Button>
                    ) : (
                      <Button
                        size="xs"
                        variant="soft"
                        className="bg-card"
                        onClick={() => run.mutate({ projectId: p.id, script: s })}
                      >
                        <Play /> Запустити
                      </Button>
                    )}
                  </ItemActions>
                </Item>
              )
            })}
          </ItemGroup>
        )}
      </section>

      <TimeSection
        target={timer}
        showBillable={false}
        withStart={false}
        heading="label"
        emptyText="Часу на цьому проєкті ще немає: натисніть «Таймер» угорі або Ctrl+Shift+T."
      />

      <MarkdownField
        label="Нотатки"
        value={notes}
        onChange={setNotes}
        placeholder="Як запускати, змінні оточення, доступи до стендів…"
        minHeight="120px"
        maxLength={LIMITS.notes}
      />

      <Field label="Додано">
        <Input readOnly value={fmtDateTime(p.createdAt)} />
      </Field>

      <Confirm
        title={`Прибрати «${p.name}» з Vault?`}
        description={REMOVE_DESCRIPTION}
        confirmLabel="Прибрати"
        onConfirm={() => {
          remove.mutate(p.id)
          onClose()
        }}
      >
        <Button
          variant="ghost"
          className="-ml-3 self-start text-muted-foreground hover:text-destructive"
        >
          <Trash2 /> Прибрати з Vault
        </Button>
      </Confirm>
    </div>
  )
}
