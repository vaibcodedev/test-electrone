import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { SquareKanban, ArrowUpRight } from 'lucide-react'
import { toast } from 'sonner'
import { IDEA_STATUSES, type Idea, type IdeaPatch, type IdeaStatus } from '@shared/domain/ideas'
import { useApiMutation } from '@/api/query'
import { DetailPane } from '@/components/common/record/detail-pane'
import { EntityAside } from '@/components/common/record/entity-aside'
import { PropertyRow } from '@/components/common/record/property-row'
import { ChoiceChip } from '@/components/common/record/choice-chip'
import { AutoMarkdown, AutoTitle, EditorStack } from '@/components/common/editor/autosave'
import { Button } from '@/components/ui/button'
import { IDEA_STATUS_LABEL, IMPACT_LABEL } from '../../model/labels'
import { LIMITS } from '../../model/constants'

/**
 * Editor for a single idea. Keyed by id by the parent so autosave flushes on switch. The page loads the idea and
 * passes `null` to MasterDetail until it arrives (an element that renders nothing blanked the pane between records).
 */
export function IdeaDetail({ idea, onClose }: { idea: Idea; onClose: () => void }): ReactElement {
  const navigate = useNavigate()
  const update = useApiMutation('ideas', 'update', { silent: false })
  const remove = useApiMutation('ideas', 'remove', {
    successMessage: 'Ідею переміщено в кошик',
    trashUndo: 'idea'
  })
  const convert = useApiMutation('ideas', 'convertToBoard', {
    onSuccess: (board) => {
      toast.success('Дошку створено')
      navigate(`/boards/${board.id}`)
    }
  })

  const patch = (p: IdeaPatch): void => update.mutate({ id: idea.id, patch: p })

  return (
    <DetailPane
      entity={{ type: 'idea', id: idea.id }}
      onClose={onClose}
      onDelete={() => remove.mutate(idea.id)}
      // Always editable (saveModel 'auto'): the fields themselves say what is empty.
      emptyHint={false}
      headerExtra={
        idea.boardId ? (
          <Button variant="soft" size="sm" onClick={() => navigate(`/boards/${idea.boardId}`)}>
            <ArrowUpRight /> Відкрити дошку
          </Button>
        ) : (
          <Button
            variant="lime"
            size="sm"
            disabled={convert.isPending}
            onClick={() => convert.mutate(idea.id)}
          >
            <SquareKanban /> Перетворити на дошку
          </Button>
        )
      }
      aside={
        <EntityAside
          entity={{ type: 'idea', id: idea.id }}
          tags={idea.tags}
          onTagsChange={(tagIds) => patch({ tagIds })}
          createdAt={idea.createdAt}
          updatedAt={idea.updatedAt}
        />
      }
    >
      <EditorStack>
        <AutoTitle
          value={idea.title}
          onSave={(title) => patch({ title })}
          placeholder="Назва ідеї"
          maxLength={LIMITS.title}
        />
        {/* Layout B: status and importance as chips under the title, the description at full width under them. */}
        <PropertyRow>
          <ChoiceChip<IdeaStatus>
            label="Статус"
            value={idea.status}
            options={IDEA_STATUSES.map((st) => ({ value: st, label: IDEA_STATUS_LABEL[st] }))}
            onChange={(status) => patch({ status })}
          />
          {/* «Не оцінена» is a placeholder, not a value: the chip reads «+ Важливість». */}
          <ChoiceChip
            label="Важливість"
            value={String(idea.impact)}
            empty="0"
            options={IMPACT_LABEL.map((label, n) => ({ value: String(n), label }))}
            onChange={(v) => patch({ impact: Number(v) })}
          />
        </PropertyRow>
        <AutoMarkdown
          label="Опис"
          value={idea.body}
          onSave={(body) => patch({ body })}
          placeholder="Опишіть ідею: навіщо, для кого, перші кроки…"
          maxLength={LIMITS.body}
          minHeight="280px"
        />
      </EditorStack>
    </DetailPane>
  )
}
