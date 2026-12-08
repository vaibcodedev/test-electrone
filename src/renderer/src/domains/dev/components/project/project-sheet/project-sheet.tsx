import type { ReactElement } from 'react'
import type { DevProject } from '@shared/domain/dev'
import { ProjectEditor } from '../project-editor'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'

/** Project details in a right sheet (?open=id). Its ✕ is in the editor's title row, after «Таймер» (not over it). */
export function ProjectSheet({
  project,
  onClose
}: {
  project: DevProject | null
  onClose: () => void
}): ReactElement {
  return (
    <Sheet open={!!project} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-130 overflow-y-auto sm:max-w-130" showCloseButton={false}>
        <SheetHeader className="px-6 pb-0">
          <SheetTitle className="sr-only">Проєкт</SheetTitle>
          <SheetDescription className="sr-only">Налаштування локального проєкту</SheetDescription>
        </SheetHeader>
        <div className="px-6 pb-6">
          {project && <ProjectEditor key={project.id} project={project} onClose={onClose} />}
        </div>
      </SheetContent>
    </Sheet>
  )
}
