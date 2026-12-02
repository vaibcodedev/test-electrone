/** Empty or owner/repo; invalid values are shown with an error and not saved. */
export const repoOk = (v: string): boolean => !v.trim() || /^[\w.-]+\/[\w.-]+$/.test(v.trim())
