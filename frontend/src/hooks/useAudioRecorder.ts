import { useRef, useState, useCallback } from 'react'

type RecorderState = 'idle' | 'recording' | 'stopped'

interface UseAudioRecorderReturn {
  state: RecorderState
  elapsedSeconds: number
  startRecording: () => Promise<void>
  stopRecording: () => Promise<File>
  error: string | null
}

export function useAudioRecorder(): UseAudioRecorderReturn {
  const [state, setState] = useState<RecorderState>('idle')
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const streamRef = useRef<MediaStream | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const resolveStopRef = useRef<((file: File) => void) | null>(null)
  const rejectStopRef = useRef<((err: Error) => void) | null>(null)

  const clearTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }

  const startRecording = useCallback(async () => {
    setError(null)
    chunksRef.current = []
    setElapsedSeconds(0)

    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (err: any) {
      const msg =
        err.name === 'NotAllowedError'
          ? 'Microphone access denied. Please allow microphone access in your browser settings.'
          : err.name === 'NotFoundError'
          ? 'No microphone found. Please connect a microphone and try again.'
          : `Microphone error: ${err.message}`
      setError(msg)
      throw new Error(msg)
    }

    streamRef.current = stream

    // Pick the best supported MIME type
    const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg', 'audio/mp4'].find(
      (t) => MediaRecorder.isTypeSupported(t)
    ) ?? ''

    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
    mediaRecorderRef.current = recorder

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data)
    }

    recorder.start(1000) // collect a chunk every second
    setState('recording')

    timerRef.current = setInterval(() => {
      setElapsedSeconds((s) => s + 1)
    }, 1000)
  }, [])

  const stopRecording = useCallback((): Promise<File> => {
    return new Promise((resolve, reject) => {
      const recorder = mediaRecorderRef.current
      if (!recorder || recorder.state === 'inactive') {
        reject(new Error('No active recording'))
        return
      }

      resolveStopRef.current = resolve
      rejectStopRef.current = reject

      recorder.onstop = () => {
        clearTimer()

        // Stop all mic tracks to release the browser indicator
        streamRef.current?.getTracks().forEach((t) => t.stop())
        streamRef.current = null

        const mimeType = recorder.mimeType || 'audio/webm'
        const blob = new Blob(chunksRef.current, { type: mimeType })
        const ext = mimeType.includes('ogg') ? 'ogg' : mimeType.includes('mp4') ? 'mp4' : 'webm'
        const file = new File([blob], `recording.${ext}`, { type: mimeType })

        setState('stopped')
        resolveStopRef.current?.(file)
      }

      recorder.onerror = (e: any) => {
        clearTimer()
        setState('idle')
        rejectStopRef.current?.(new Error(e.error?.message ?? 'Recording error'))
      }

      recorder.stop()
    })
  }, [])

  return { state, elapsedSeconds, startRecording, stopRecording, error }
}
