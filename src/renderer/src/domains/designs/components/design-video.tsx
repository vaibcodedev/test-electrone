import type { ReactElement } from 'react'
import { VideoPlayer } from '@/components/common/media/video-player'
import { MutedVideo } from '@/components/common/media/muted-video'

/** Hover play listens on the tile (the closest card), not the video: the frame around it counts as «on it». */
export function DesignVideo({
  src,
  className,
  play
}: {
  src: string | undefined
  className?: string
  play: 'hover' | 'controls' | 'none' | 'auto'
}): ReactElement {
  if (play === 'controls') return <VideoPlayer src={src} className={className} />
  return <MutedVideo src={src} className={className} play={play} />
}
