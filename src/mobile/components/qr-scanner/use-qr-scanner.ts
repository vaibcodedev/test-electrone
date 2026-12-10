/** The back camera in a <video>; every ~150 ms a frame is searched for a QR code (iOS has no BarcodeDetector). */
import { useEffect, useRef, useState, type RefObject } from 'react'
import jsQR from 'jsqr'

const MAX_SIDE = 960
const EVERY_MS = 150

const NO_CAMERA = 'Не вдалося відкрити камеру. Вставте код текстом.'
const DENIED =
  'Немає доступу до камери. Дозвольте його в налаштуваннях iPhone або вставте код текстом.'

export function useQrScanner(onCode: (code: string) => void): {
  video: RefObject<HTMLVideoElement | null>
  error: string | null
} {
  const video = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string | null>(null)
  const found = useRef(onCode)
  useEffect(() => {
    found.current = onCode
  })
  useEffect(() => {
    let stream: MediaStream | null = null
    let timer = 0
    let stopped = false
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d', { willReadFrequently: true })
    const release = (): void => stream?.getTracks().forEach((t) => t.stop())

    const scan = (): void => {
      const v = video.current
      if (stopped) return
      if (v && context && v.videoWidth) {
        const scale = Math.min(1, MAX_SIDE / Math.max(v.videoWidth, v.videoHeight))
        canvas.width = Math.round(v.videoWidth * scale)
        canvas.height = Math.round(v.videoHeight * scale)
        context.drawImage(v, 0, 0, canvas.width, canvas.height)
        const frame = context.getImageData(0, 0, canvas.width, canvas.height)
        const code = jsQR(frame.data, frame.width, frame.height)
        if (code?.data) return found.current(code.data)
      }
      timer = window.setTimeout(scan, EVERY_MS)
    }

    const start = async (): Promise<void> => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: 'environment' }
        })
        const v = video.current
        if (stopped || !v) return release()
        v.srcObject = stream
        await v.play()
        scan()
      } catch (e) {
        if (!stopped)
          setError(e instanceof Error && e.name === 'NotAllowedError' ? DENIED : NO_CAMERA)
      }
    }
    void start()
    return () => {
      stopped = true
      window.clearTimeout(timer)
      release()
    }
  }, [])
  return { video, error }
}
