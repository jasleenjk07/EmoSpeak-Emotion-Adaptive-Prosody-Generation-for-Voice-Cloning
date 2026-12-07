import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronRight,
  Loader2,
  MessageSquare,
  Pause,
  Play,
  Send,
  Volume2,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { EmotionBadge } from '../components/voice/EmotionBadge'
import { StudioWaveform } from '../components/voice/StudioWaveform'
import { useAppState } from '../hooks/useAppState'
import { useMediaRecorder } from '../hooks/useMediaRecorder'
import { emogenApi } from '../services/emogenApi'
import type {
  ConversationMessage,
  SupportedLanguage,
  VoiceInteractionState,
} from '../types/emogen'

function formatCurrentTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

export function LiveVoiceChatPage() {
  const {
    voiceSettings,
    setVoiceSettings,
    appPreferences,
    setAppPreferences,
    addLiveDemoConversationTurn,
  } = useAppState()
  const recorder = useMediaRecorder()

  const [interactionState, setInteractionState] = useState<VoiceInteractionState>('idle')
  const [selectedLanguage, setSelectedLanguage] = useState<SupportedLanguage>(
    voiceSettings.language
  )
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [textInput, setTextInput] = useState('')
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null)
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null)
  const [turnError, setTurnError] = useState<string | null>(null)
  const [messages, setMessages] = useState<ConversationMessage[]>(() => [
    {
      id: 'welcome-demo',
      role: 'assistant',
      content: 'Tap Start Recording to speak, or enter a message below.',
      timestamp: formatCurrentTime(),
      language: voiceSettings.language,
      emotion: 'Calm',
      isDemo: true,
    },
  ])

  const audioPlayerRef = useRef<HTMLAudioElement | null>(null)
  const speakingTimerRef = useRef<number | null>(null)
  const feedbackTimerRef = useRef<number | null>(null)
  const transcriptEndRef = useRef<HTMLDivElement | null>(null)

  const showFeedback = (message: string) => {
    setFeedbackNotice(message)
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current)
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      feedbackTimerRef.current = null
      setFeedbackNotice(null)
    }, 3200)
  }

  useEffect(() => {
    setSelectedLanguage(voiceSettings.language)
  }, [voiceSettings.language])

  useEffect(() => {
    if (messages.length > 1) {
      transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }, [messages])

  useEffect(() => {
    return () => {
      if (speakingTimerRef.current !== null) {
        window.clearTimeout(speakingTimerRef.current)
      }
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current)
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
      audioPlayerRef.current?.pause()
    }
  }, [])

  const handleLanguageChange = (lang: SupportedLanguage) => {
    setSelectedLanguage(lang)
    setVoiceSettings({ ...voiceSettings, language: lang })
  }

  const stopSpeakingOutput = () => {
    if (speakingTimerRef.current !== null) {
      window.clearTimeout(speakingTimerRef.current)
      speakingTimerRef.current = null
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    if (interactionState === 'speaking') {
      setInteractionState('idle')
    }
  }

  const speakDemoReply = (text: string, forceSpeak = false) => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause()
      setPlayingAudioId(null)
    }
    if (speakingTimerRef.current !== null) {
      window.clearTimeout(speakingTimerRef.current)
      speakingTimerRef.current = null
    }
    setInteractionState('speaking')

    if (
      (forceSpeak || appPreferences.autoPlayDemoVoice) &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window
    ) {
      try {
        window.speechSynthesis.cancel()
        const utterance = new SpeechSynthesisUtterance(text)
        utterance.lang = selectedLanguage === 'Hindi' ? 'hi-IN' : 'en-US'
        utterance.pitch = voiceSettings.pitch
        utterance.rate = voiceSettings.speakingSpeed
        const finishSpeaking = () => {
          if (speakingTimerRef.current !== null) {
            window.clearTimeout(speakingTimerRef.current)
            speakingTimerRef.current = null
          }
          setInteractionState('idle')
        }
        utterance.onend = finishSpeaking
        utterance.onerror = finishSpeaking
        speakingTimerRef.current = window.setTimeout(finishSpeaking, 6500)
        window.speechSynthesis.speak(utterance)
        return
      } catch {
        // Fall through to playback timer
      }
    }

    speakingTimerRef.current = window.setTimeout(() => {
      speakingTimerRef.current = null
      setInteractionState('idle')
    }, 2600)
  }

  const runDemoTurn = async (params: {
    userText?: string
    localAudioUrl?: string
    audioDurationSec?: number
  }) => {
    setInteractionState('processing')
    setTurnError(null)
    try {
      const turnIndex = Math.floor(messages.length / 2)
      const { userMessage, assistantMessage } = await emogenApi.simulateDemoVoiceTurn({
        userText: params.userText,
        localAudioUrl: params.localAudioUrl,
        audioDurationSec: params.audioDurationSec,
        language: selectedLanguage,
        turnIndex,
      })

      setMessages((prev) => [...prev, userMessage, assistantMessage])
      addLiveDemoConversationTurn(userMessage, assistantMessage)
      showFeedback(
        params.localAudioUrl
          ? `Recorded clip (${params.audioDurationSec?.toFixed(1) ?? '0.0'}s) added to conversation.`
          : 'Message sent.'
      )
      speakDemoReply(assistantMessage.content)
    } catch (err) {
      setTurnError(
        err instanceof Error ? err.message : 'Unable to process conversation turn.'
      )
      setInteractionState('idle')
    }
  }

  const handleToggleRecording = async () => {
    if (interactionState === 'speaking') {
      stopSpeakingOutput()
      if (!voiceSettings.interruptible) return
    }

    if (interactionState === 'processing') return

    if (recorder.isRecording) {
      const clip = await recorder.stopRecording()
      if (clip) {
        await runDemoTurn({
          localAudioUrl: clip.url,
          audioDurationSec: clip.durationSec,
        })
      } else {
        setInteractionState('idle')
      }
    } else {
      const started = await recorder.startRecording()
      if (started) {
        setInteractionState('listening')
      }
    }
  }

  const handleSendTextDemo = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!textInput.trim() || interactionState === 'processing' || recorder.isRecording) return
    const prompt = textInput
    setTextInput('')
    await runDemoTurn({ userText: prompt })
  }

  const handlePlayLocalRecording = (msg: ConversationMessage) => {
    if (!msg.localAudioUrl) return

    if (playingAudioId === msg.id) {
      audioPlayerRef.current?.pause()
      setPlayingAudioId(null)
      return
    }

    stopSpeakingOutput()

    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause()
    }

    const audio = new Audio(msg.localAudioUrl)
    audioPlayerRef.current = audio
    setPlayingAudioId(msg.id)
    audio.onended = () => setPlayingAudioId(null)
    audio.onerror = () => setPlayingAudioId(null)
    audio.play().catch(() => setPlayingAudioId(null))
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[#EFE2E6] pb-3.5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#34232E] sm:text-[26px]">
            Voice Studio
          </h1>
          <p className="mt-0.5 text-xs text-[#665260]">Start a conversation with your voice.</p>
        </div>

        <div
          className="inline-flex self-start rounded-xl border border-[#EFE2E6] bg-white p-0.5 shadow-sm sm:self-auto"
          role="group"
          aria-label="Session language"
        >
          {(['English', 'Hindi', 'Hinglish'] as SupportedLanguage[]).map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => handleLanguageChange(lang)}
              className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                selectedLanguage === lang
                  ? 'bg-[#D95F86] text-white'
                  : 'text-[#665260] hover:text-[#34232E]'
              }`}
            >
              {lang}
            </button>
          ))}
        </div>
      </div>

      {(recorder.error || turnError) && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-2xl border border-[#F2BCC8] bg-[#FCECEF] px-4 py-3 text-xs text-[#9D2A46]"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#D14D6F]" />
            <span>{recorder.error || turnError}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              recorder.clearError()
              setTurnError(null)
            }}
            className="shrink-0 text-xs font-semibold underline hover:opacity-80"
          >
            Dismiss
          </button>
        </div>
      )}

      {feedbackNotice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-[#DFD5F2] bg-[#F7F4FC] px-4 py-2 text-xs font-medium text-[#5B4296]"
        >
          <Check className="h-3.5 w-3.5 shrink-0 text-[#8B6FC9]" />
          <span>{feedbackNotice}</span>
        </div>
      )}

      {/* Centered Recording Stage */}
      <StudioWaveform
        state={interactionState}
        audioLevel={recorder.audioLevel}
        elapsedSec={recorder.elapsedSec}
        isRecording={recorder.isRecording}
        isRequestingPermission={recorder.isRequestingPermission}
        permissionState={recorder.permissionState}
        lastClip={recorder.lastClip}
        reducedMotion={appPreferences.reducedMotion}
        onToggleRecording={handleToggleRecording}
        onInterrupt={stopSpeakingOutput}
      />

      {/* Conversation Section */}
      <section aria-label="Conversation" className="soft-card overflow-hidden rounded-2xl">
        <div className="flex items-center justify-between border-b border-[#EFE2E6] bg-[#FAF2F4] px-4 py-3">
          <h2 className="font-display text-sm font-semibold text-[#34232E]">Conversation</h2>
          <div className="flex items-center gap-3">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  stopSpeakingOutput()
                  audioPlayerRef.current?.pause()
                  setPlayingAudioId(null)
                  setMessages([])
                }}
                className="text-[11px] font-medium text-[#8C7885] transition-colors hover:text-[#9E3357] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E7C6D2]"
              >
                Clear
              </button>
            )}
            <span className="text-xs font-medium text-[#8C7885]">
              {messages.length} {messages.length === 1 ? 'message' : 'messages'}
            </span>
          </div>
        </div>

        <div className="space-y-2 bg-white px-4 py-3">
          {messages.length === 0 && interactionState !== 'processing' ? (
            <div className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-[#EFE2E6] bg-[#FDF8F5]/70 px-4 py-7 text-center">
              <MessageSquare className="h-5 w-5 text-[#CBBBE8]" />
              <p className="text-xs font-medium text-[#665260]">
                No messages yet. Record your voice or write a message below.
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user'
              const msgLang = msg.language ?? selectedLanguage
              return (
                <article
                  key={msg.id}
                  data-simulated={msg.isDemo ? 'true' : undefined}
                  className={`rounded-2xl border px-3.5 py-2.5 ${
                    isUser
                      ? 'border-[#EFE2E6] border-l-[3px] border-l-[#D95F86] bg-[#FDF8F5]'
                      : 'border-[#E7DCF5] border-l-[3px] border-l-[#8B6FC9] bg-[#F7F4FC]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[11px]">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                          isUser
                            ? 'bg-[#FCECF1] text-[#9E3357]'
                            : 'bg-[#EFE9FA] text-[#5B4296]'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isUser ? 'bg-[#D95F86]' : 'bg-[#8B6FC9]'
                          }`}
                        />
                        {isUser ? 'YOU' : 'EMOSPEAK'}
                      </span>
                      <span className="font-mono text-[#8C7885] tabular-nums">{msg.timestamp}</span>
                      <span className="text-[#DFC7D0]">·</span>
                      <span className="text-[#8C7885]">{msgLang}</span>
                    </div>

                    {appPreferences.showEmotionBadges && msg.emotion && (
                      <EmotionBadge
                        emotion={msg.emotion}
                        confidence={msg.emotionConfidence}
                        isSimulated={Boolean(msg.isDemo)}
                      />
                    )}
                  </div>

                  <p className="mt-1.5 text-sm leading-snug text-[#34232E]">{msg.content}</p>

                  {(msg.localAudioUrl || !isUser) && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-3">
                      {msg.localAudioUrl && (
                        <button
                          type="button"
                          onClick={() => handlePlayLocalRecording(msg)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#665260] transition-colors hover:text-[#9E3357] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E7C6D2]"
                        >
                          {playingAudioId === msg.id ? (
                            <>
                              <Pause className="h-3 w-3 text-[#D95F86]" />
                              <span>Pause Clip</span>
                            </>
                          ) : (
                            <>
                              <Play className="h-3 w-3 text-[#D95F86]" />
                              <span>
                                Play Recording ({msg.audioDurationSec?.toFixed(1) ?? '0.0'}s)
                              </span>
                            </>
                          )}
                        </button>
                      )}

                      {!isUser && (
                        <button
                          type="button"
                          onClick={() => speakDemoReply(msg.content, true)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5B4296] transition-colors hover:text-[#8B6FC9] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DFD5F2]"
                        >
                          <Volume2 className="h-3 w-3" />
                          <span>Listen</span>
                        </button>
                      )}
                    </div>
                  )}
                </article>
              )
            })
          )}

          {interactionState === 'processing' && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-2xl border border-[#E7DCF5] bg-[#F7F4FC] px-3.5 py-2.5 text-xs font-medium text-[#5B4296]"
            >
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#8B6FC9]" />
              <span>Preparing response...</span>
            </div>
          )}
          <div ref={transcriptEndRef} />
        </div>

        {/* Compact Message Input */}
        <form
          onSubmit={handleSendTextDemo}
          className="flex items-center gap-2 border-t border-[#EFE2E6] bg-[#FAF2F4] px-4 py-3"
        >
          <input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            aria-label="Message input"
            placeholder="Write a message..."
            className="flex-1 rounded-xl border border-[#E6D9DF] bg-white px-3.5 py-2 text-sm text-[#34232E] placeholder-[#9B8291] focus:border-[#D95F86] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!textInput.trim() || interactionState === 'processing' || recorder.isRecording}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D95F86] bg-[#D95F86] px-4 py-2 text-xs font-semibold tracking-wide text-white shadow-sm transition hover:bg-[#C24B72] disabled:cursor-not-allowed disabled:border-[#EFE2E6] disabled:bg-[#F3EBF0] disabled:text-[#9E8795] disabled:shadow-none"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Send</span>
          </button>
        </form>
      </section>

      {/* Collapsible Session Settings */}
      <section aria-label="Session Settings" className="soft-card overflow-hidden rounded-2xl">
        <button
          type="button"
          onClick={() => setSettingsOpen((prev) => !prev)}
          aria-expanded={settingsOpen}
          className={`flex w-full items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#E7C6D2] ${
            settingsOpen ? 'rounded-b-none bg-[#FAF2F4]/70' : 'hover:bg-[#FAF2F4]/60'
          }`}
        >
          <div className="flex items-center gap-2">
            {settingsOpen ? (
              <ChevronDown className="h-4 w-4 shrink-0 text-[#8B6FC9]" />
            ) : (
              <ChevronRight className="h-4 w-4 shrink-0 text-[#8B6FC9]" />
            )}
            <span className="font-display text-xs font-semibold uppercase tracking-wider text-[#34232E]">
              Session Settings
            </span>
          </div>

          <span className="text-[11px] font-medium text-[#8C7885]">
            {selectedLanguage} · {voiceSettings.pitch.toFixed(2)}x ·{' '}
            {voiceSettings.speakingSpeed.toFixed(2)}x
          </span>
        </button>

        {settingsOpen && (
          <div className="border-t border-[#EFE2E6] bg-[#FAF2F4]/45 px-4 py-3.5">
            <div className="grid items-center gap-3.5 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#665260]">Language</label>
                <select
                  aria-label="Audio and session language"
                  value={selectedLanguage}
                  onChange={(e) => handleLanguageChange(e.target.value as SupportedLanguage)}
                  className="w-full rounded-xl border border-[#EFE2E6] bg-white px-3 py-1.5 text-xs text-[#34232E] focus:border-[#E7C6D2] focus:outline-none"
                >
                  <option value="English">English</option>
                  <option value="Hindi">Hindi</option>
                  <option value="Hinglish">Hinglish</option>
                </select>
              </div>

              <div className="rounded-xl border border-[#EFE2E6] bg-white px-3 py-2">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-medium text-[#665260]">Pitch</span>
                  <span className="font-mono text-[#8B6FC9] tabular-nums">
                    {voiceSettings.pitch.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Voice pitch"
                  min={0.7}
                  max={1.3}
                  step={0.05}
                  value={voiceSettings.pitch}
                  onChange={(e) =>
                    setVoiceSettings({ ...voiceSettings, pitch: parseFloat(e.target.value) })
                  }
                  className="block w-full accent-[#8B6FC9] focus:outline-none"
                />
              </div>

              <div className="rounded-xl border border-[#EFE2E6] bg-white px-3 py-2">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-medium text-[#665260]">Speed</span>
                  <span className="font-mono text-[#8B6FC9] tabular-nums">
                    {voiceSettings.speakingSpeed.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Voice speed"
                  min={0.75}
                  max={1.35}
                  step={0.05}
                  value={voiceSettings.speakingSpeed}
                  onChange={(e) =>
                    setVoiceSettings({
                      ...voiceSettings,
                      speakingSpeed: parseFloat(e.target.value),
                    })
                  }
                  className="block w-full accent-[#8B6FC9] focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFE2E6] pt-3">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                <div className="flex items-center gap-2.5">
                  <span className="text-xs font-medium text-[#34232E]">Interruptible Voice</span>
                  <button
                    type="button"
                    role="switch"
                    aria-label="Interruptible Voice"
                    aria-checked={voiceSettings.interruptible}
                    onClick={() => {
                      const nextInterruptible = !voiceSettings.interruptible
                      setVoiceSettings({
                        ...voiceSettings,
                        interruptible: nextInterruptible,
                      })
                      setAppPreferences({
                        ...appPreferences,
                        interruptibleMode: nextInterruptible,
                      })
                    }}
                    className={`relative h-5 w-9 shrink-0 rounded-full transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E7C6D2] ${
                      voiceSettings.interruptible ? 'bg-[#D95F86]' : 'bg-[#DFC7D0]'
                    }`}
                  >
                    <span
                      className={`block h-4 w-4 translate-y-0.5 rounded-full bg-white shadow-sm transition ${
                        voiceSettings.interruptible ? 'translate-x-4' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center gap-2.5">
                  <span className="text-xs font-medium text-[#34232E]">Auto-Play Replies</span>
                  <button
                    type="button"
                    role="switch"
                    aria-label="Auto-Play Replies"
                    aria-checked={appPreferences.autoPlayDemoVoice}
                    onClick={() =>
                      setAppPreferences({
                        ...appPreferences,
                        autoPlayDemoVoice: !appPreferences.autoPlayDemoVoice,
                      })
                    }
                    className={`relative h-5 w-9 shrink-0 rounded-full transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DFD5F2] ${
                      appPreferences.autoPlayDemoVoice ? 'bg-[#8B6FC9]' : 'bg-[#DFC7D0]'
                    }`}
                  >
                    <span
                      className={`block h-4 w-4 translate-y-0.5 rounded-full bg-white shadow-sm transition ${
                        appPreferences.autoPlayDemoVoice ? 'translate-x-4' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>
              </div>

              <Link
                to="/voice-settings"
                className="text-[11px] font-medium text-[#8C7885] transition-colors hover:text-[#9E3357]"
              >
                All Voice Settings →
              </Link>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
