import type { ReactElement } from 'react'
import { Link } from 'react-router'
import { Briefcase } from 'lucide-react'
import { ENTITY_META } from '@shared/entity-types'
import { fmtTitle } from '@/lib/format/format'
import { useApi } from '@/api/query'
import { Button } from '@/components/ui/button'

/** «Проєкт: Редизайн магазину» under a project's board (made with «Створити дошку» on the project page). */
export function BoardProjectLink({ projectId }: { projectId: string }): ReactElement | null {
  const { data: project } = useApi('projects', 'get', projectId)
  if (!project) return null
  return (
    <Button variant="link" size="sm" asChild className="mt-1 h-auto text-caption">
      <Link to={ENTITY_META.project.route(project.id)}>
        <Briefcase /> Проєкт: {fmtTitle(project.title)}
      </Link>
    </Button>
  )
}
