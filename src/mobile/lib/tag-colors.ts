import { createContext, useContext } from 'react'

const NONE: ReadonlyMap<string, string> = new Map()

/** Tag name → colour of the open snapshot (sections.ts `tagColors`). */
export const TagColorsContext = createContext<ReadonlyMap<string, string>>(NONE)

export const useTagColors = (): ReadonlyMap<string, string> => useContext(TagColorsContext)
