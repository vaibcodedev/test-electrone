import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { EmptyState } from '../empty-state'
import { Button } from '@/components/ui/button'

/** Unknown address (route `*` inside the shell, or a 404 at the root): not an error, nothing goes to the log. */
export function NotFoundPage(): ReactElement {
  const navigate = useNavigate()
  return (
    <div className="grid h-full place-items-center p-8">
      <EmptyState
        illustration="map-pin"
        illustrationSize="lg"
        title="Такої сторінки немає"
        hint="Можливо, посилання застаріло або запис видалено."
        action={
          <Button variant="lime" onClick={() => navigate('/')}>
            На головну
          </Button>
        }
      />
    </div>
  )
}
