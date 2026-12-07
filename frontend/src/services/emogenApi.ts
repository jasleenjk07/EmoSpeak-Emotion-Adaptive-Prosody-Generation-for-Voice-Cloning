import { envConfig } from '../config/env'
import { apiClient, normalizeApiError } from './apiClient'
import { generateDemoEmotionResponse } from './mockResponseEngine'
import {
  DEFAULT_USER_PROFILE,
  DEMO_AI_REPLIES,
  EMOTION_CATEGORIES,
  MOCK_CONVERSATIONS,
  MOCK_DASHBOARD_SUMMARY,
  MOCK_EMOTION_SAMPLES,
} from './mockData'
import type {
  BackendHealthStatus,
  ConversationMessage,
  ConversationRecord,
  DashboardSummary,
  EmotionAnalysisResult,
  EmotionCategory,
  SupportedLanguage,
  UserProfile,
  VoiceSettings,
} from '../types/emogen'

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * Clean service boundary for EmoSpeak.
 *
 * IMPORTANT: The Python repository does not expose an HTTP/FastAPI server yet.
 * When `VITE_USE_MOCK_DATA` is true (the default), these methods return clearly
 * labeled demo/mock data without inventing or faking real backend inference.
 * Once a FastAPI backend is implemented, flip `VITE_USE_MOCK_DATA=false` and
 * wire the commented Axios calls below to your real FastAPI routes.
 */
export const emogenApi = {
  isMockMode(): boolean {
    return envConfig.useMockData
  },

  async checkBackendHealth(): Promise<BackendHealthStatus> {
    const checkedAt = new Date().toLocaleTimeString()

    try {
      // Attempts a real GET check to the configured base URL root when explicitly requested
      const response = await apiClient.get('/', { timeout: 2500 })
      const contentType = String(response.headers?.['content-type'] ?? '')
      if (
        contentType.includes('text/html') ||
        (typeof response.data === 'string' && response.data.includes('<html'))
      ) {
        throw new Error('Endpoint returned HTML instead of a FastAPI JSON response.')
      }
      return {
        reachable: true,
        mode: 'connected',
        baseUrl: envConfig.apiBaseUrl,
        checkedAt,
        message: 'Server responded at configured API URL.',
      }
    } catch (error) {
      const normalized = normalizeApiError(error)
      return {
        reachable: false,
        mode: 'demo-mock',
        baseUrl: envConfig.apiBaseUrl,
        checkedAt,
        message: normalized.message,
      }
    }
  },

  async getUserProfile(): Promise<UserProfile> {
    await delay(150)
    // Future FastAPI integration:
    // const { data } = await apiClient.get<UserProfile>('/api/profile')
    return DEFAULT_USER_PROFILE
  },

  async getDashboardSummary(): Promise<DashboardSummary> {
    await delay(250)
    // Future FastAPI integration:
    // const { data } = await apiClient.get<DashboardSummary>('/api/dashboard')
    return MOCK_DASHBOARD_SUMMARY
  },

  async getConversations(): Promise<ConversationRecord[]> {
    await delay(250)
    // Future FastAPI integration:
    // const { data } = await apiClient.get<ConversationRecord[]>('/api/conversations')
    return MOCK_CONVERSATIONS
  },

  async getEmotionSamples(): Promise<EmotionAnalysisResult[]> {
    await delay(200)
    // Future FastAPI integration:
    // const { data } = await apiClient.get<EmotionAnalysisResult[]>('/api/emotion/samples')
    return MOCK_EMOTION_SAMPLES
  },

  async simulateDemoEmotionAnalysis(params: {
    label: string
    language: SupportedLanguage
    presetEmotion?: EmotionCategory
  }): Promise<EmotionAnalysisResult> {
    await delay(650)
    // Future FastAPI integration:
    // const formData = new FormData()
    // formData.append('audio', audioBlob)
    // const { data } = await apiClient.post<EmotionAnalysisResult>('/api/emotion/analyze', formData)

    const matched = params.presetEmotion
      ? MOCK_EMOTION_SAMPLES.find((s) => s.dominantEmotion === params.presetEmotion)
      : undefined

    const baseSample =
      matched ?? MOCK_EMOTION_SAMPLES[Math.floor(Math.random() * MOCK_EMOTION_SAMPLES.length)]

    // Ensure all 6 categories are present and normalized
    const orderedScores = EMOTION_CATEGORIES.map((category) => {
      const found = baseSample.scores.find((s) => s.emotion === category)
      return {
        emotion: category,
        confidence: found ? found.confidence : 0.02,
      }
    }).sort((a, b) => b.confidence - a.confidence)

    return {
      ...baseSample,
      id: `demo-${Date.now()}`,
      sourceLabel: params.label,
      detectedLanguage: params.language,
      scores: orderedScores,
      timestamp: new Date().toISOString(),
      summary: `Vocal tone and pacing profile for "${params.label}" (${params.language}).`,
      isDemo: true,
    }
  },

  async simulateDemoVoiceTurn(params: {
    userText?: string
    localAudioUrl?: string
    audioDurationSec?: number
    language: SupportedLanguage
    turnIndex: number
  }): Promise<{
    userMessage: ConversationMessage
    assistantMessage: ConversationMessage
  }> {
    await delay(850)
    // Future FastAPI integration:
    // Send recorded audio Blob via multipart/form-data or WebSocket stream to FastAPI
    // pipeline (VAD -> Whisper STT -> EmotionCNN -> LLM -> Kokoro TTS).

    const nowLabel = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })

    const hasUserText = Boolean(params.userText?.trim())

    if (hasUserText) {
      const userContent = params.userText!.trim()
      const analyzed = generateDemoEmotionResponse(userContent, params.language)

      const userMessage: ConversationMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        content: userContent,
        timestamp: nowLabel,
        language: params.language,
        emotion: analyzed.emotion,
        emotionConfidence: analyzed.simulatedConfidence,
        localAudioUrl: params.localAudioUrl,
        audioDurationSec: params.audioDurationSec,
        isDemo: true,
      }

      const assistantMessage: ConversationMessage = {
        id: `ai-${Date.now() + 1}`,
        role: 'assistant',
        content: analyzed.reply,
        timestamp: nowLabel,
        language: params.language,
        emotion: analyzed.responseEmotion,
        isDemo: true,
      }

      return { userMessage, assistantMessage }
    }

    // Voice-only local recording fallback (simulated transcript rotating across sample categories)
    const template = DEMO_AI_REPLIES[params.turnIndex % DEMO_AI_REPLIES.length]
    const userContent = `${template.userTranscript}${
      params.audioDurationSec ? ` (${params.audioDurationSec.toFixed(1)}s recording)` : ''
    }`

    const userMessage: ConversationMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: userContent,
      timestamp: nowLabel,
      language: params.language,
      emotion: template.emotion,
      emotionConfidence: 0.65,
      localAudioUrl: params.localAudioUrl,
      audioDurationSec: params.audioDurationSec,
      isDemo: true,
    }

    const assistantMessage: ConversationMessage = {
      id: `ai-${Date.now() + 1}`,
      role: 'assistant',
      content: template.aiReply,
      timestamp: nowLabel,
      language: params.language,
      emotion: template.emotion === 'Worried' || template.emotion === 'Sad' || template.emotion === 'Angry' ? 'Calm' : template.emotion,
      isDemo: true,
    }

    return { userMessage, assistantMessage }
  },

  async saveVoiceSettings(settings: VoiceSettings): Promise<{ savedLocally: boolean; message: string }> {
    await delay(200)
    // Future FastAPI integration:
    // await apiClient.put('/api/voice-settings', settings)
    void settings
    return {
      savedLocally: true,
      message: 'Voice settings saved.',
    }
  },
}
