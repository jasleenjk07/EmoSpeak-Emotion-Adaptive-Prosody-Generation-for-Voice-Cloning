import { useCallback, useEffect, useRef, useState } from 'react'

export type MicPermissionState = 'prompt' | 'granted' | 'denied' | 'unsupported'

export interface RecordedAudioClip {
  blob: Blob
  url: string
  durationSec: number
  mimeType: string
}

interface UseMediaRecorderReturn {
  isRecording: boolean
  isRequestingPermission: boolean
  permissionState: MicPermissionState
  audioLevel: number
  elapsedSec: number
  lastClip: RecordedAudioClip | null
  error: string | null
  clearError: () => void
  clearClip: () => void
  startRecording: () => Promise<boolean>
  stopRecording: () => Promise<RecordedAudioClip | null>
}

export function useMediaRecorder(): UseMediaRecorderReturn {
  const [isRecording, setIsRecording] = useState(false)
  const [isRequestingPermission, setIsRequestingPermission] = useState(false)
  const [permissionState, setPermissionState] = useState<MicPermissionState>(() => {
    if (
      typeof window === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      return 'unsupported'
    }
    return 'prompt'
  })
  const [audioLevel, setAudioLevel] = useState(0)
  const [elapsedSec, setElapsedSec] = useState(0)
  const [lastClip, setLastClip] = useState<RecordedAudioClip | null>(null)
  const [error, setError] = useState<string | null>(null)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const rafRef = useRef<number | null>(null)
  const timerRef = useRef<number | null>(null)
  const chunksRef = useRef<BlobPart[]>([])
  const startTimeRef = useRef<number>(0)
  const stopResolverRef = useRef<((clip: RecordedAudioClip | null) => void) | null>(null)

  const cleanupResources = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => undefined)
      audioContextRef.current = null
    }
    setAudioLevel(0)
  }, [])

  useEffect(() => {
    return () => {
      cleanupResources()
    }
  }, [cleanupResources])

  const clearError = useCallback(() => setError(null), [])

  const clearClip = useCallback(() => {
    setLastClip((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url)
      return null
    })
  }, [])

  const startRecording = useCallback(async (): Promise<boolean> => {
    setError(null)

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setPermissionState('unsupported')
      setError(
        'Browser MediaRecorder is not supported in this browser or requires a secure (HTTPS / localhost) context.'
      )
      return false
    }

    if (isRecording) return false

    setIsRequestingPermission(true)

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })

      setPermissionState('granted')
      streamRef.current = stream
      chunksRef.current = []

      // Pick a widely supported MIME type
      const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4']
      const supportedMime = preferredTypes.find((type) => MediaRecorder.isTypeSupported(type))
      const recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream)

      mediaRecorderRef.current = recorder

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data)
        }
      }

      recorder.onerror = () => {
        setError('Microphone recording encountered an unexpected browser error.')
        setIsRecording(false)
        cleanupResources()
        stopResolverRef.current?.(null)
        stopResolverRef.current = null
      }

      recorder.onstop = () => {
        const durationSec = Math.max(0.2, (Date.now() - startTimeRef.current) / 1000)
        const mimeType = recorder.mimeType || 'audio/webm'
        const blob = new Blob(chunksRef.current, { type: mimeType })
        const url = URL.createObjectURL(blob)

        const clip: RecordedAudioClip = {
          blob,
          url,
          durationSec,
          mimeType,
        }

        setLastClip(clip)

        setIsRecording(false)
        cleanupResources()

        if (stopResolverRef.current) {
          stopResolverRef.current(clip)
          stopResolverRef.current = null
        }
      }

      // Live audio level meter via Web Audio API
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (AudioCtx) {
        const audioCtx = new AudioCtx()
        audioContextRef.current = audioCtx
        const source = audioCtx.createMediaStreamSource(stream)
        const analyser = audioCtx.createAnalyser()
        analyser.fftSize = 256
        source.connect(analyser)
        const dataArray = new Uint8Array(analyser.frequencyBinCount)

        const updateMeter = () => {
          analyser.getByteTimeDomainData(dataArray)
          let sumSquares = 0
          for (let i = 0; i < dataArray.length; i += 1) {
            const normalized = (dataArray[i] - 128) / 128
            sumSquares += normalized * normalized
          }
          const rms = Math.sqrt(sumSquares / dataArray.length)
          setAudioLevel(Math.min(1, rms * 3.2))
          rafRef.current = requestAnimationFrame(updateMeter)
        }
        rafRef.current = requestAnimationFrame(updateMeter)
      }

      startTimeRef.current = Date.now()
      setElapsedSec(0)
      timerRef.current = window.setInterval(() => {
        setElapsedSec((Date.now() - startTimeRef.current) / 1000)
      }, 100)

      recorder.start(250)
      setIsRecording(true)
      setIsRequestingPermission(false)
      return true
    } catch (err) {
      setIsRequestingPermission(false)
      cleanupResources()

      if (err instanceof DOMException) {
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          setPermissionState('denied')
          setError(
            'Microphone access was denied. Enable microphone permission in browser site settings or submit a text prompt below.'
          )
        } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
          setError('No microphone input device was detected on this system.')
        } else if (err.name === 'NotReadableError') {
          setError('The microphone input device is currently in use by another application.')
        } else {
          setError(`Unable to access microphone: ${err.message}`)
        }
      } else {
        setError('Unable to initialize browser microphone recording.')
      }
      return false
    }
  }, [cleanupResources, isRecording])

  const stopRecording = useCallback(async (): Promise<RecordedAudioClip | null> => {
    const recorder = mediaRecorderRef.current
    if (!recorder || recorder.state === 'inactive') {
      setIsRecording(false)
      cleanupResources()
      return null
    }

    return new Promise((resolve) => {
      stopResolverRef.current = resolve
      recorder.stop()
    })
  }, [cleanupResources])

  return {
    isRecording,
    isRequestingPermission,
    permissionState,
    audioLevel,
    elapsedSec,
    lastClip,
    error,
    clearError,
    clearClip,
    startRecording,
    stopRecording,
  }
}
