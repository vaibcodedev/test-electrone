import { useState, type ReactElement } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ITEM_LIMITS } from '../../../model/checklist'

/** «Додати розділ» (edit mode): the name of a new, still empty section. */
export function AddSectionForm({ onAdd }: { onAdd: (name: string) => void }): ReactElement {
  const [sectionName, setSectionName] = useState('')
  return (
    <form
      data-edit-only
      className="mt-6 flex items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        const name = sectionName.trim()
        if (!name) return
        onAdd(name)
        setSectionName('')
      }}
    >
      <Input
        value={sectionName}
        maxLength={ITEM_LIMITS.section}
        onChange={(e) => setSectionName(e.target.value)}
        placeholder="Напр.: Перед релізом"
        className="max-w-sm"
        aria-label="Назва нового розділу"
      />
      <Button type="submit" variant="soft" disabled={!sectionName.trim()}>
        <Plus /> Додати розділ
      </Button>
    </form>
  )
}
