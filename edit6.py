import io
p='card-templates-dialog.tsx'
s=io.open(p,encoding='utf-8').read()
pairs=[
("""  open,
  onOpenChange,
  startCreating = false
}: {
  boardId: string
  templates: CardTemplate[]
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Opened from «Створити шаблон» of a column: the form of a new template comes up at once. */
  startCreating?: boolean
}): ReactElement {
  // undefined — no form; null — a new template; otherwise the template being edited.
  const [editing, setEditing] = useState<CardTemplate | null | undefined>(undefined)
  const [opened, setOpened] = useState(open)
  if (open !== opened) {
    setOpened(open)
    if (open) setEditing(startCreating ? null : undefined)
  }
""","""  open,
  onOpenChange
}: {
  boardId: string
  templates: CardTemplate[]
  open: boolean
  onOpenChange: (open: boolean) => void
}): ReactElement {
  // The form over the list: the template stays set while it closes (its title doesn't flip during the exit).
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<CardTemplate | null>(null)
  const edit = (t: CardTemplate | null): void => {
    setEditing(t)
    setFormOpen(true)
  }
"""),
("onClick={() => setEditing(null)}","onClick={() => edit(null)}"),
("onClick={() => setEditing(t)}","onClick={() => edit(t)}"),
("""        template={editing ?? null}
        open={editing !== undefined}
        onOpenChange={(o) => !o && setEditing(undefined)}""","""        template={editing}
        open={formOpen}
        onOpenChange={setFormOpen}"""),
]
for a,b in pairs:
    assert a in s, a
    s=s.replace(a,b)
io.open(p,'w',encoding='utf-8',newline='\n').write(s)
