import type { Resume } from '@shared/domain/jobs'

/** Only a PDF is shown inside Vault; any other file opens in its own app. */
export function canPreviewResume(resume: Pick<Resume, 'filePath' | 'fileName' | 'mime'>): boolean {
  return !!resume.filePath && (resume.mime === 'application/pdf' || /\.pdf$/i.test(resume.fileName))
}
