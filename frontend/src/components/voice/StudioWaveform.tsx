import { useEffect, useState } from 'react'
import { Loader2, Mic, Square, Volume2, VolumeX } from 'lucide-react'
import type { MicPermissionState, RecordedAudioClip } from '../../hooks/useMediaRecorder'
import type { VoiceInteractionState } from '../../types/emogen'

interface StudioWaveformProps {
  state: VoiceInteractionState
  audioLevel: number
  elapsedSec: number
  isRecording: boolean
  isRequestingPermission: boolean
  permissionState: MicPermissionState
  lastClip: RecordedAudioClip | null
  reducedMotion?: boolean
  onToggleRecording: () => void
  onInterrupt: () => void
}

const BAR_COUNT = 44

function formatTimecode(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  const tenths = Math.floor((seconds % 1) * 10)
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`
}

const STATUS_BADGE: Record<
  VoiceInteractionState,
  { label: string; badgeClass: string; dotClass: string }
> = {
  idle: {
    label: 'Ready',
    badgeClass: 'border-[#EFE2E6] bg-[#FAF7FB] text-[#8C7885]',
    dotClass: 'bg-[#B9A7DE]',
  },
  listening: {
    label: 'Recording',
    badgeClass: 'border-[#F5C7D6] bg-[#FCECF1] text-[#9E3357]',
    dotClass: 'bg-[#D95F86] animate-pulse',
  },
  processing: {
    label: 'Processing',
    badgeClass: 'border-[#F0D7A8] bg-[#FDF5E7] text-[#8A5B19]',
    dotClass: 'bg-[#D49A42]',
  },
  speaking: {
    label: 'Speaking',
    badgeClass: 'border-[#DFD5F2] bg-[#F4F0FA] text-[#5B4296]',
    dotClass: 'bg-[#8B6FC9]',
  },
}

export function StudioWaveform({
  state,
  audioLevel,
  elapsedSec,
  isRecording,
  isRequestingPermission,
  permissionState,
  lastClip,
  reducedMotion = false,
  onToggleRecording,
  onInterrupt,
}: StudioWaveformProps) {
  const [samples, setSamples] = useState<number[]>(() => Array(BAR_COUNT).fill(0.1))

  useEffect(() => {
    if (state === 'listening') {
      const nextHeight = Math.max(0.12, Math.min(1, audioLevel * 1.15))
      setSamples((prev) => [...prev.slice(1), nextHeight])
      return
    }

    if (state === 'speaking' && !reducedMotion) {
      const timer = window.setInterval(() => {
        setSamples((prev) => [...prev.slice(1), 0.24 + Math.random() * 0.56])
      }, 95)
      return () => window.clearInterval(timer)
    }

    if (state === 'processing' && !reducedMotion) {
      const timer = window.setInterval(() => {
        setSamples((prev) => [...prev.slice(1), 0.16 + Math.random() * 0.22])
      }, 140)
      return () => window.clearInterval(timer)
    }

    if (state === 'idle') {
      setSamples((prev) => prev.map((v) => Math.max(0.09, v * 0.6)))
    }
  }, [audioLevel, state, reducedMotion])

  const statusInfo = STATUS_BADGE[state]

  return (
    <section
      aria-label="Recording Workspace"
      className="soft-card overflow-hidden rounded-2xl bg-white"
    >
      {/* Minimal Status Row */}
      <div className="flex items-center justify-between px-5 pt-4">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] ${
            state === 'idle' ? 'font-medium' : 'font-semibold'
          } ${statusInfo.badgeClass}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${statusInfo.dotClass}`} />
          <span>{statusInfo.label}</span>
        </span>

        {(permissionState === 'denied' || permissionState === 'unsupported') && (
          <span className="text-[11px] font-medium text-[#9E3357]">
            {permissionState === 'denied' ? 'Microphone blocked' : 'Microphone unsupported'}
          </span>
        )}
      </div>

      {/* Prominent Centered Microphone Capture Stage */}
      <div className="flex flex-col items-center px-5 pb-5 pt-3 text-center">
        <div
          className={`flex h-24 w-24 items-center justify-center rounded-full transition-colors ${
            isRecording
              ? 'bg-[#FCECF1] ring-4 ring-[#F5C7D6]'
              : 'bg-[#FCECF1]/80 ring-1 ring-[#F5C7D6]'
          }`}
        >
          <button
            type="button"
            onClick={onToggleRecording}
            disabled={state === 'processing' || isRequestingPermission}
            aria-label={isRecording ? 'Stop voice capture' : 'Start voice capture'}
            className={`flex h-16 w-16 items-center justify-center rounded-full text-white shadow-sm transition hover:scale-[1.02] disabled:opacity-50 ${
              isRecording
                ? 'bg-[#A63458] hover:bg-[#8E2849]'
                : 'bg-[#D95F86] hover:bg-[#C24B72]'
            }`}
          >
            {state === 'processing' ? (
              <Loader2 className="h-7 w-7 animate-spin" />
            ) : isRecording ? (
              <Square className="h-6 w-6 fill-current" />
            ) : (
              <Mic className="h-7 w-7" />
            )}
          </button>
        </div>

        {/* Recording Timer Below Microphone */}
        <p className="mt-3 font-mono text-lg font-semibold tracking-wider text-[#34232E] tabular-nums">
          {formatTimecode(isRecording ? elapsedSec : 0)}
        </p>

        {/* Action & Playback Buttons */}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onToggleRecording}
            disabled={state === 'processing' || isRequestingPermission}
            className={`inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-semibold tracking-wide text-white shadow-sm transition disabled:opacity-50 ${
              isRecording
                ? 'bg-[#A63458] hover:bg-[#8E2849]'
                : 'bg-[#D95F86] hover:bg-[#C24B72]'
            }`}
          >
            {state === 'processing' ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Processing...</span>
              </>
            ) : isRecording ? (
              <>
                <Square className="h-3 w-3 fill-current" />
                <span>Stop Recording</span>
              </>
            ) : (
              <>
                <Mic className="h-3.5 w-3.5" />
                <span>{isRequestingPermission ? 'Allow Mic...' : 'Start Recording'}</span>
              </>
            )}
          </button>

          {state === 'speaking' && (
            <button
              type="button"
              onClick={onInterrupt}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5C7D6] bg-[#FCECF1] px-3.5 py-2 text-xs font-semibold text-[#9E3357] transition hover:bg-[#F9DDE6]"
            >
              <VolumeX className="h-3.5 w-3.5" />
              <span>Stop Voice</span>
            </button>
          )}
        </div>

        {/* Minimal Lavender Waveform */}
        <div className="mt-5 w-full max-w-2xl rounded-2xl border border-[#E7DCF5] bg-[#F7F4FC] px-4 py-2.5">
          <div
            className="relative flex h-10 items-center gap-[3px]"
            aria-label="Audio waveform monitor"
          >
            <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-[#E7DCF5]" />
            {samples.map((amp, idx) => {
              const pct = Math.round(Math.max(12, Math.min(96, amp * 96)))
              const barColor =
                state === 'listening'
                  ? 'bg-[#D95F86]'
                  : state === 'speaking'
                  ? 'bg-[#8B6FC9]'
                  : state === 'processing'
                  ? 'bg-[#D49A42]'
                  : 'bg-[#CBBBE8]'

              return (
                <div
                  key={idx}
                  className="relative z-10 flex h-full flex-1 items-center justify-center"
                >
                  <div
                    className={`w-full max-w-[4px] rounded-full transition-all duration-75 ${barColor}`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
              )
            })}
          </div>
        </div>

        {/* Local Clip Playback when available */}
        {lastClip && (
          <div className="mt-3.5 flex w-full max-w-md items-center justify-center gap-2.5 rounded-xl border border-[#EFE2E6] bg-[#FAF2F4] px-3.5 py-2">
            <Volume2 className="h-3.5 w-3.5 shrink-0 text-[#8B6FC9]" />
            <span className="shrink-0 font-mono text-[11px] font-medium text-[#665260] tabular-nums">
              Clip · {lastClip.durationSec.toFixed(1)}s
            </span>
            <audio controls src={lastClip.url} className="h-8 w-full" />
          </div>
        )}
      </div>
    </section>
  )
}
