import { isImageFile } from '@/lib/platform/files'

/** What the file picker and drag&drop accept (the server stores .mov too). */
export const MEDIA_ACCEPT = 'image/*,video/mp4,video/webm,video/quicktime'
export const isMediaFile = (f: File): boolean => isImageFile(f) || f.type.startsWith('video/')
