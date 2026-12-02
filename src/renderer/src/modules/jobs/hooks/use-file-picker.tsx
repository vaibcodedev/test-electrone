import { useRef, type ReactNode } from 'react'
import type { FileSource } from '@shared/domain/designs'
import { toFileSources } from '@/lib/platform/files'

/** Hidden native file input driven by a shadcn Button (the only allowed native input). */
export function useFilePicker(onPick: (sources: FileSource[]) => void): {
  open: () => void
  input: ReactNode
} {
  const ref = useRef<HTMLInputElement>(null)
  return {
    open: () => ref.current?.click(),
    input: (
      <input
        ref={ref}
        type="file"
        accept=".pdf,.doc,.docx,.rtf,.txt,.md"
        className="hidden"
        onChange={async (e) => {
          if (e.target.files?.length) onPick(await toFileSources(e.target.files))
          e.target.value = ''
        }}
      />
    )
  }
}
