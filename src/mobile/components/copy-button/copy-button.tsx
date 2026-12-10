import { useState, type ReactElement } from 'react'
import { Check, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function CopyButton({ text }: { text: string }): ReactElement {
  const [copied, setCopied] = useState(false)
  const copy = async (): Promise<void> => {
    await navigator.clipboard.writeText(text)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }
  return (
    <Button size="sm" variant="soft" className="self-start" onClick={() => void copy()}>
      {copied ? <Check /> : <Copy />}
      {copied ? 'Скопійовано' : 'Копіювати'}
    </Button>
  )
}
