import { useEffect, useRef, useState } from 'react'
import { AlertCircle, Mic, Square } from 'lucide-react'
import { GlassCard } from '../components/common/GlassCard'
import { LoadingState } from '../components/common/LoadingState'
import { PageHeader } from '../components/common/PageHeader'
import { EmotionBadge } from '../components/voice/EmotionBadge'
import { useAppState } from '../hooks/useAppState'
import { useMediaRecorder } from '../hooks/useMediaRecorder'
import { emogenApi } from '../services/emogenApi'
import { EMOTION_CATEGORIES, EMOTION_META } from '../services/mockData'
import type { EmotionAnalysisResult, EmotionCategory } from '../types/emogen'
import { measureAudioProsody } from '../utils/audioMetrics'

export function EmotionDetectionPage() {
  const { voiceSettings } = useAppState()
  const recorder = useMediaRecorder()

  const [samples, setSamples] = useState<EmotionAnalysisResult[]>([])
  const [selectedResult, setSelectedResult] = useState<EmotionAnalysisResult | null>(null)
  const [isMeasuredAudio, setIsMeasuredAudio] = useState(false)
  const [loading, setLoading] = useState(true)
  const [analyzing, setAnalyzing] = useState(false)
  const [apiError, setApiError] = useState<string | null>(null)
  const requestIdRef = useRef(0)

  useEffect(() => {
    let active = true
    emogenApi
      .getEmotionSamples()
      .then((list) => {
        if (!active) return
        setSamples(list)
        setSelectedResult(list[0] ?? null)
        setIsMeasuredAudio(false)
      })
      .catch((err) => {
        if (active) {
          setApiError(
            err instanceof Error ? err.message : 'Unable to load emotion analysis profiles.'
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const handleSimulatePreset = async (emotion: EmotionCategory) => {
    const reqId = ++requestIdRef.current
    setAnalyzing(true)
    setApiError(null)
    try {
      const result = await emogenApi.simulateDemoEmotionAnalysis({
        label: `${emotion} Tone Profile`,
        language: voiceSettings.language,
        presetEmotion: emotion,
      })
      if (requestIdRef.current === reqId) {
        setSelectedResult(result)
        setIsMeasuredAudio(false)
      }
    } catch (err) {
      if (requestIdRef.current === reqId) {
        setApiError(err instanceof Error ? err.message : 'Unable to analyze selected profile.')
      }
    } finally {
      if (requestIdRef.current === reqId) {
        setAnalyzing(false)
      }
    }
  }

  const handleMicDemoCapture = async () => {
    if (recorder.isRecording) {
      const clip = await recorder.stopRecording()
      if (clip) {
        const reqId = ++requestIdRef.current
        setAnalyzing(true)
        setApiError(null)
        try {
          const [audioAnalysis, emotionResult] = await Promise.all([
            measureAudioProsody(clip.blob, clip.durationSec),
            emogenApi.simulateDemoEmotionAnalysis({
              label: `Recorded Clip (${clip.durationSec.toFixed(1)}s)`,
              language: voiceSettings.language,
            }),
          ])
          if (requestIdRef.current === reqId) {
            setSelectedResult({
              ...emotionResult,
              prosody: audioAnalysis.prosody,
              summary: audioAnalysis.measured
                ? 'Acoustic measurements calculated directly from the recorded audio clip.'
                : 'Audio recorded locally in browser.',
            })
            setIsMeasuredAudio(audioAnalysis.measured)
          }
        } catch (err) {
          if (requestIdRef.current === reqId) {
            setApiError(err instanceof Error ? err.message : 'Unable to process recorded clip.')
          }
        } finally {
          if (requestIdRef.current === reqId) {
            setAnalyzing(false)
          }
        }
      }
    } else {
      await recorder.startRecording()
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Emotion Analysis"
        subtitle="Inspect tone distribution and vocal pacing."
        actions={
          <button
            type="button"
            onClick={handleMicDemoCapture}
            disabled={analyzing || recorder.isRequestingPermission}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-xl border px-4 py-2 text-xs font-semibold text-white shadow-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E7C6D2] disabled:opacity-50 ${
              recorder.isRecording
                ? 'border-[#A63458] bg-[#A63458] hover:bg-[#8E2849]'
                : 'border-[#D95F86] bg-[#D95F86] hover:bg-[#C24B72]'
            }`}
          >
            {recorder.isRecording ? (
              <>
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Stop &amp; Analyze ({recorder.elapsedSec.toFixed(1)}s)</span>
              </>
            ) : (
              <>
                <Mic className="h-3.5 w-3.5" />
                <span>Record Audio Clip</span>
              </>
            )}
          </button>
        }
      />

      {(recorder.error || apiError) && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-[#F5C7D6] bg-[#FCECF1] px-4 py-3 text-xs text-[#9E3357]">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#D95F86]" />
            <span>{recorder.error || apiError}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              recorder.clearError()
              setApiError(null)
            }}
            className="shrink-0 font-semibold underline hover:opacity-80"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Emotion Categories Grid */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {EMOTION_CATEGORIES.map((category) => {
          const isSelected = selectedResult?.dominantEmotion === category
          return (
            <button
              key={category}
              type="button"
              onClick={() => handleSimulatePreset(category)}
              className={`flex flex-col items-start justify-between gap-2 rounded-2xl border p-3.5 text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E7C6D2] ${
                isSelected
                  ? 'border-[#F5C7D6] bg-[#FCECF1]/80 shadow-[0_2px_12px_rgba(217,95,134,0.08)]'
                  : 'border-[#EFE2E6] bg-white hover:border-[#E7DCF5] hover:bg-[#FAF6FA]'
              }`}
            >
              <EmotionBadge emotion={category} size="md" />
              <span
                className={`text-[11px] font-medium ${
                  isSelected ? 'text-[#9E3357]' : 'text-[#8C7885]'
                }`}
              >
                {isSelected ? 'Active' : 'Inspect'}
              </span>
            </button>
          )
        })}
      </section>

      {loading ? (
        <GlassCard>
          <LoadingState label="Loading emotion profiles..." />
        </GlassCard>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Recordings List */}
          <div
            data-mock="true"
            className="soft-card overflow-hidden lg:col-span-4"
          >
            <div className="flex items-center justify-between border-b border-[#EFE2E6] bg-[#FAF2F4] px-4 py-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#34232E]">
                Recordings
              </h2>
              <span className="text-[11px] font-medium text-[#8C7885]">{samples.length} items</span>
            </div>

            <div className="divide-y divide-[#F3E8EC]">
              {samples.map((sample) => {
                const active = selectedResult?.id === sample.id
                return (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => {
                      setSelectedResult(sample)
                      setIsMeasuredAudio(false)
                    }}
                    className={`w-full px-4 py-3.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#E7C6D2] ${
                      active ? 'bg-[#F7F4FC]' : 'bg-white hover:bg-[#FAF6FA]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <EmotionBadge emotion={sample.dominantEmotion} />
                      <span className="text-[11px] font-medium text-[#8C7885]">
                        {sample.detectedLanguage}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs font-medium text-[#34232E]">
                      {sample.sourceLabel}
                    </p>
                  </button>
                )
              })}
            </div>

            {recorder.lastClip && (
              <div className="border-t border-[#EFE2E6] bg-[#FAF2F4] p-4">
                <p className="mb-2 font-mono text-[11px] font-medium text-[#34232E]">
                  Recorded Clip ({recorder.lastClip.durationSec.toFixed(1)}s)
                </p>
                <audio controls src={recorder.lastClip.url} className="h-8 w-full" />
              </div>
            )}
          </div>

          {/* Distribution Table & Prosody Metrics */}
          <div className="soft-card overflow-hidden lg:col-span-8">
            {analyzing || !selectedResult ? (
              <LoadingState label="Analyzing tone distribution..." />
            ) : (
              <div>
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFE2E6] bg-[#FAF2F4] px-5 py-4">
                  <div>
                    <h2 className="font-display text-base font-semibold text-[#34232E]">
                      {selectedResult.sourceLabel}
                    </h2>
                    <p className="mt-1 text-xs text-[#665260]">{selectedResult.summary}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full border border-[#E7DCF5] bg-white px-3 py-1 font-mono text-[11px] text-[#5B4296]">
                      {selectedResult.detectedLanguage}
                    </span>
                    <EmotionBadge emotion={selectedResult.dominantEmotion} size="md" />
                  </div>
                </div>

                {/* Class Confidence Table */}
                <div
                  data-mock={selectedResult.isDemo ? 'true' : undefined}
                  className="overflow-x-auto border-b border-[#EFE2E6]"
                >
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-[#EFE2E6] bg-[#FDF8F5] text-[10px] font-semibold uppercase tracking-wider text-[#8C7885]">
                        <th className="px-5 py-2.5">Emotion</th>
                        <th className="px-5 py-2.5">Confidence Breakdown</th>
                        <th className="px-5 py-2.5 text-right">Score</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F3E8EC] text-xs">
                      {selectedResult.scores.map((entry) => {
                        const meta = EMOTION_META[entry.emotion]
                        const pct = Math.round(entry.confidence * 100)
                        return (
                          <tr key={entry.emotion} className="hover:bg-[#FAF6FA]">
                            <td className="px-5 py-3 font-semibold text-[#34232E]">
                              {entry.emotion}
                            </td>
                            <td className="w-1/2 px-5 py-3">
                              <div className="h-2.5 overflow-hidden rounded-full bg-[#F3E8EC]">
                                <div
                                  className={`h-full rounded-full transition-all duration-300 ${meta.barClass}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </td>
                            <td className="px-5 py-3 text-right font-mono font-semibold text-[#34232E] tabular-nums">
                              {pct}%
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Prosody Metrics */}
                <div
                  data-measurements={isMeasuredAudio ? 'measured-audio' : 'illustrative'}
                  data-mock={!isMeasuredAudio && selectedResult.isDemo ? 'true' : undefined}
                  className="p-5"
                >
                  <p className="mb-3 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#8C7885]">
                    Acoustic &amp; Prosody Profile
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-xl border border-[#EFE2E6] bg-[#FDF8F5] p-3">
                      <p className="font-mono text-[10px] uppercase text-[#8C7885]">
                        Fundamental Pitch
                      </p>
                      <p className="mt-1 text-xs font-semibold text-[#34232E]">
                        {selectedResult.prosody.pitch}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#EFE2E6] bg-[#FDF8F5] p-3">
                      <p className="font-mono text-[10px] uppercase text-[#8C7885]">
                        Speaking Rate
                      </p>
                      <p className="mt-1 text-xs font-semibold text-[#34232E]">
                        {selectedResult.prosody.speed}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#EFE2E6] bg-[#FDF8F5] p-3">
                      <p className="font-mono text-[10px] uppercase text-[#8C7885]">
                        Vocal Energy
                      </p>
                      <p className="mt-1 text-xs font-semibold text-[#34232E]">
                        {selectedResult.prosody.energy}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#EFE2E6] bg-[#FDF8F5] p-3">
                      <p className="font-mono text-[10px] uppercase text-[#8C7885]">
                        Pause Pattern
                      </p>
                      <p className="mt-1 text-xs font-semibold text-[#34232E]">
                        {selectedResult.prosody.pausePattern}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
