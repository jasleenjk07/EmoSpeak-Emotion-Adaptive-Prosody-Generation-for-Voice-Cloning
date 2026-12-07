import { useEffect, useRef, useState } from 'react'
import { Check, Loader2, RotateCcw, Save, Volume2, X } from 'lucide-react'
import { PageHeader } from '../components/common/PageHeader'
import { useAppState } from '../hooks/useAppState'
import { emogenApi } from '../services/emogenApi'
import { DEFAULT_VOICE_SETTINGS, MOCK_VOICE_PERSONAS } from '../services/mockData'
import type { SupportedLanguage, VoicePersona, VoiceSettings } from '../types/emogen'

const LANGUAGES: Array<{
  id: SupportedLanguage
  nativeLabel: string
  hint: string
}> = [
  { id: 'English', nativeLabel: 'English', hint: 'Standard English' },
  { id: 'Hindi', nativeLabel: 'हिन्दी (Hindi)', hint: 'Hindi dialogue' },
  { id: 'Hinglish', nativeLabel: 'Hinglish', hint: 'Mixed Hindi-English' },
]

export function VoiceSettingsPage() {
  const { voiceSettings, setVoiceSettings, appPreferences, setAppPreferences } = useAppState()
  const [draft, setDraft] = useState<VoiceSettings>(voiceSettings)
  const [saving, setSaving] = useState(false)
  const [saveNotice, setSaveNotice] = useState<string | null>(null)
  const [confirmResetOpen, setConfirmResetOpen] = useState(false)
  const [previewingVoiceId, setPreviewingVoiceId] = useState<string | null>(null)
  const previewTimerRef = useRef<number | null>(null)
  const noticeTimerRef = useRef<number | null>(null)

  const showTemporaryNotice = (message: string) => {
    setSaveNotice(message)
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current)
    }
    noticeTimerRef.current = window.setTimeout(() => {
      noticeTimerRef.current = null
      setSaveNotice(null)
    }, 3500)
  }

  useEffect(() => {
    setDraft(voiceSettings)
  }, [voiceSettings])

  useEffect(() => {
    if (!confirmResetOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setConfirmResetOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [confirmResetOpen])

  useEffect(() => {
    return () => {
      if (previewTimerRef.current !== null) {
        window.clearTimeout(previewTimerRef.current)
      }
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current)
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [])

  const handleSave = async () => {
    setSaving(true)
    setSaveNotice(null)
    try {
      setVoiceSettings(draft)
      setAppPreferences({ ...appPreferences, interruptibleMode: draft.interruptible })
      const res = await emogenApi.saveVoiceSettings(draft)
      showTemporaryNotice(res.message)
    } finally {
      setSaving(false)
    }
  }

  const handleConfirmReset = () => {
    setDraft(DEFAULT_VOICE_SETTINGS)
    setVoiceSettings(DEFAULT_VOICE_SETTINGS)
    setAppPreferences({ ...appPreferences, interruptibleMode: DEFAULT_VOICE_SETTINGS.interruptible })
    setConfirmResetOpen(false)
    showTemporaryNotice('Voice settings restored to defaults.')
  }

  const handlePreviewVoice = (persona: VoicePersona) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      showTemporaryNotice('Browser speech synthesis is unavailable in this environment.')
      return
    }

    if (previewingVoiceId === persona.id) {
      if (previewTimerRef.current !== null) {
        window.clearTimeout(previewTimerRef.current)
        previewTimerRef.current = null
      }
      window.speechSynthesis.cancel()
      setPreviewingVoiceId(null)
      return
    }

    window.speechSynthesis.cancel()
    const sampleLine =
      draft.language === 'Hinglish'
        ? `This is the ${persona.name} voice profile configured for Hinglish conversation.`
        : draft.language === 'Hindi'
        ? `Namaste. Yeh ${persona.name} voice profile hai, Hindi samvad ke liye tayyar.`
        : `This is the ${persona.name} voice profile configured for standard EmoSpeak dialogue.`

    const utterance = new SpeechSynthesisUtterance(sampleLine)
    utterance.lang = draft.language === 'Hindi' ? 'hi-IN' : 'en-US'
    utterance.pitch = Math.min(2, Math.max(0.5, draft.pitch * persona.samplePitchHint))
    utterance.rate = Math.min(2, Math.max(0.5, draft.speakingSpeed * persona.sampleRateHint))
    setPreviewingVoiceId(persona.id)
    const clearPreview = () => {
      if (previewTimerRef.current !== null) {
        window.clearTimeout(previewTimerRef.current)
        previewTimerRef.current = null
      }
      setPreviewingVoiceId(null)
    }
    utterance.onend = clearPreview
    utterance.onerror = clearPreview
    if (previewTimerRef.current !== null) {
      window.clearTimeout(previewTimerRef.current)
    }
    previewTimerRef.current = window.setTimeout(clearPreview, 5000)
    window.speechSynthesis.speak(utterance)
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Voice Settings"
        subtitle="Customize language, voice personas, and pacing."
        actions={
          <>
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="rounded-xl border border-[#EFE2E6] bg-white px-3.5 py-2 text-xs font-semibold text-[#34232E] transition-colors hover:bg-[#FAF2F4] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E7C6D2]"
            >
              Reset Defaults
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl border border-[#D95F86] bg-[#D95F86] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#C24B72] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E7C6D2] disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              <span>Save Settings</span>
            </button>
          </>
        }
      />

      {saveNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-[#DFD5F2] bg-[#F7F4FC] px-4 py-2.5 text-xs font-medium text-[#5B4296]">
          <Check className="h-4 w-4 shrink-0 text-[#8B6FC9]" />
          <span>{saveNotice}</span>
        </div>
      )}

      {/* Language Selection */}
      <section className="soft-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFE2E6] bg-[#FAF2F4] px-5 py-3.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#34232E]">
            Language
          </h2>

          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#665260]">
            <input
              type="checkbox"
              checked={draft.autoDetectLanguage}
              onChange={(e) => setDraft({ ...draft, autoDetectLanguage: e.target.checked })}
              className="h-4 w-4 rounded border-[#E6D4DA] accent-[#D95F86]"
            />
            <span>Enable automatic language detection</span>
          </label>
        </div>

        <div className="grid divide-y divide-[#F3E8EC] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {LANGUAGES.map((lang) => {
            const active = draft.language === lang.id
            return (
              <button
                key={lang.id}
                type="button"
                onClick={() => setDraft({ ...draft, language: lang.id })}
                className={`p-4 text-left transition-colors ${
                  active ? 'bg-[#FCECF1]/65' : 'bg-white hover:bg-[#FAF6FA]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-semibold text-[#34232E]">
                    {lang.nativeLabel}
                  </span>
                  {active && <Check className="h-4 w-4 text-[#D95F86]" />}
                </div>
                <p className="mt-1 text-xs text-[#665260]">{lang.hint}</p>
              </button>
            )
          })}
        </div>
      </section>

      {/* Voice Profiles */}
      <section className="soft-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE2E6] bg-[#FAF2F4] px-5 py-3.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#34232E]">
            Voice Personas
          </h2>
          <span className="text-[11px] text-[#8C7885]">Select the active speaking profile</span>
        </div>

        <div className="grid sm:grid-cols-2">
          {MOCK_VOICE_PERSONAS.map((persona, idx) => {
            const selected = draft.selectedVoiceId === persona.id
            const isPreviewing = previewingVoiceId === persona.id
            return (
              <div
                key={persona.id}
                className={`flex flex-col justify-between border-[#F3E8EC] p-5 ${
                  idx % 2 === 0 ? 'sm:border-r' : ''
                } ${idx < MOCK_VOICE_PERSONAS.length - 1 ? 'border-b' : ''} ${
                  idx < MOCK_VOICE_PERSONAS.length - 2 ? 'sm:border-b' : 'sm:border-b-0'
                } ${selected ? 'bg-[#F7F4FC]/70' : 'bg-white'}`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-sm font-semibold text-[#34232E]">
                          {persona.name}
                        </h3>
                        <span className="rounded-full border border-[#E7DCF5] bg-[#F7F4FC] px-2.5 py-0.5 font-mono text-[10px] text-[#5B4296]">
                          {persona.styleTag}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#665260]">
                        {persona.subtitle} · {persona.accent}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {persona.languages.map((l) => (
                      <span
                        key={l}
                        className="rounded-full border border-[#EFE2E6] bg-[#FDF8F5] px-2.5 py-0.5 font-mono text-[10px] text-[#665260]"
                      >
                        {l}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handlePreviewVoice(persona)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7DCF5] bg-white px-3 py-1.5 text-xs font-medium text-[#5B4296] transition-colors hover:bg-[#F7F4FC]"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-[#8B6FC9]" />
                      <span>{isPreviewing ? 'Playing...' : 'Preview'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraft({ ...draft, selectedVoiceId: persona.id })}
                      aria-pressed={selected}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        selected
                          ? 'border-[#D95F86] bg-[#D95F86] text-white'
                          : 'border-[#EFE2E6] bg-white text-[#34232E] hover:bg-[#FAF2F4]'
                      }`}
                    >
                      {selected ? 'Selected' : 'Select'}
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Speech & Prosody Parameters */}
      <section className="soft-card overflow-hidden">
        <div className="border-b border-[#EFE2E6] bg-[#FAF2F4] px-5 py-3.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#34232E]">
            Delivery &amp; Pacing
          </h2>
        </div>

        <div className="grid gap-6 p-5 sm:grid-cols-2">
          <div>
            <div className="mb-2 flex justify-between text-xs">
              <span className="font-medium text-[#34232E]">Pitch Offset</span>
              <span className="font-mono font-semibold text-[#D95F86] tabular-nums">
                {draft.pitch.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              aria-label="Pitch Offset"
              min={0.7}
              max={1.3}
              step={0.05}
              value={draft.pitch}
              onChange={(e) => setDraft({ ...draft, pitch: parseFloat(e.target.value) })}
              className="w-full accent-[#D95F86]"
            />
          </div>

          <div>
            <div className="mb-2 flex justify-between text-xs">
              <span className="font-medium text-[#34232E]">Speaking Rate</span>
              <span className="font-mono font-semibold text-[#D95F86] tabular-nums">
                {draft.speakingSpeed.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              aria-label="Speaking Rate"
              min={0.75}
              max={1.35}
              step={0.05}
              value={draft.speakingSpeed}
              onChange={(e) => setDraft({ ...draft, speakingSpeed: parseFloat(e.target.value) })}
              className="w-full accent-[#D95F86]"
            />
          </div>

          <div>
            <div className="mb-2 flex justify-between text-xs">
              <span className="font-medium text-[#34232E]">Prosody Expressiveness</span>
              <span className="font-mono font-semibold text-[#8B6FC9] tabular-nums">
                {draft.expressiveness}%
              </span>
            </div>
            <input
              type="range"
              aria-label="Prosody Expressiveness"
              min={0}
              max={100}
              step={1}
              value={draft.expressiveness}
              onChange={(e) =>
                setDraft({ ...draft, expressiveness: parseInt(e.target.value, 10) })
              }
              className="w-full accent-[#8B6FC9]"
            />
          </div>

          <div>
            <div className="mb-2 flex justify-between text-xs">
              <span className="font-medium text-[#34232E]">Silence &amp; VAD Threshold</span>
              <span className="font-mono font-semibold text-[#8B6FC9] tabular-nums">
                {draft.pauseSensitivity}%
              </span>
            </div>
            <input
              type="range"
              aria-label="Silence & VAD Threshold"
              min={10}
              max={100}
              step={1}
              value={draft.pauseSensitivity}
              onChange={(e) =>
                setDraft({ ...draft, pauseSensitivity: parseInt(e.target.value, 10) })
              }
              className="w-full accent-[#8B6FC9]"
            />
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[#EFE2E6] bg-[#FAF2F4] px-5 py-4">
          <p className="text-xs font-semibold text-[#34232E]">Interruptible Playback</p>
          <button
            type="button"
            role="switch"
            aria-label="Interruptible Playback"
            aria-checked={draft.interruptible}
            onClick={() => setDraft({ ...draft, interruptible: !draft.interruptible })}
            className={`relative h-6 w-11 rounded-full transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E7C6D2] ${
              draft.interruptible ? 'bg-[#D95F86]' : 'bg-[#E2D4D9]'
            }`}
          >
            <span
              className={`block h-5 w-5 translate-y-0.5 rounded-full bg-white shadow-sm transition ${
                draft.interruptible ? 'translate-x-5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Reset Defaults Confirmation Dialog */}
      {confirmResetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-voice-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#34232E]/30 px-4"
        >
          <div className="soft-card w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-[#EFE2E6] bg-[#FAF2F4] px-5 py-3.5">
              <h3 id="reset-voice-title" className="font-display text-sm font-semibold text-[#34232E]">
                Reset Voice Settings
              </h3>
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                aria-label="Close confirmation dialog"
                className="rounded-lg p-1 text-[#8C7885] transition-colors hover:bg-white hover:text-[#34232E] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E7C6D2]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="px-5 py-4">
              <p className="text-xs leading-relaxed text-[#665260]">
                Restore language, voice persona, and pacing parameters to their default values?
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-[#EFE2E6] bg-[#FDF8F5] px-5 py-3">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="rounded-xl border border-[#EFE2E6] bg-white px-3.5 py-1.5 text-xs font-medium text-[#34232E] transition-colors hover:bg-[#FAF2F4] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E7C6D2]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#D95F86] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#C24B72] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E7C6D2]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Defaults</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
