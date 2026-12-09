import type { ReactElement } from 'react'
import { Code2, FolderOpen, TerminalSquare, Zap } from 'lucide-react'
import type { Editor } from '@shared/domain/dev'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { EDITOR_LABEL, type OpenTarget } from '../../../model/project'

/**
 * The project page's first row: the folder in the editor chosen in «Типовий редактор», a terminal there (Windows
 * Terminal, otherwise PowerShell) and Explorer. Neutral `subtle`: the sheet has no lime of its own. A missing folder
 * turns the row off (the card says «Папку не знайдено»).
 */
export function ProjectOpenBar({
  editor,
  disabled,
  onOpen
}: {
  editor: Editor
  disabled: boolean
  onOpen: (target: OpenTarget) => void
}): ReactElement {
  const EditorIcon = editor === 'cursor' ? Zap : Code2
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="subtle" disabled={disabled} onClick={() => onOpen(editor)}>
        <EditorIcon /> Відкрити в {EDITOR_LABEL[editor]}
      </Button>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button size="sm" variant="subtle" disabled={disabled} onClick={() => onOpen('terminal')}>
            <TerminalSquare /> Термінал тут
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          Windows Terminal у папці проєкту, а якщо його немає — PowerShell
        </TooltipContent>
      </Tooltip>
      <Button size="sm" variant="subtle" disabled={disabled} onClick={() => onOpen('folder')}>
        <FolderOpen /> Папка
      </Button>
    </div>
  )
}
