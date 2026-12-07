export type EmotionCategory =
  | 'Happy'
  | 'Sad'
  | 'Angry'
  | 'Worried'
  | 'Excited'
  | 'Calm'

export type SupportedLanguage = 'English' | 'Hindi' | 'Hinglish'

export type VoiceInteractionState = 'idle' | 'listening' | 'processing' | 'speaking'

export interface EmotionScore {
  emotion: EmotionCategory
  confidence: number // 0 to 1
}

export interface ProsodyProfile {
  pitch: string
  speed: string
  energy: string
  pausePattern: string
}

export interface EmotionAnalysisResult {
  id: string
  sourceLabel: string
  dominantEmotion: EmotionCategory
  scores: EmotionScore[]
  detectedLanguage: SupportedLanguage
  prosody: ProsodyProfile
  summary: string
  timestamp: string
  isDemo: true
}

export interface ConversationMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: string
  language?: SupportedLanguage
  emotion?: EmotionCategory
  emotionConfidence?: number
  localAudioUrl?: string
  audioDurationSec?: number
  isDemo?: boolean
}

export interface ConversationRecord {
  id: string
  title: string
  startedAt: string
  durationLabel: string
  language: SupportedLanguage
  dominantEmotion: EmotionCategory
  turnCount: number
  summary: string
  messages: ConversationMessage[]
  isDemo: true
}

export interface VoicePersona {
  id: string
  name: string
  subtitle: string
  accent: string
  languages: SupportedLanguage[]
  styleTag: string
  description: string
  samplePitchHint: number
  sampleRateHint: number
}

export interface VoiceSettings {
  language: SupportedLanguage
  autoDetectLanguage: boolean
  selectedVoiceId: string
  pitch: number // 0.5 - 1.5
  speakingSpeed: number // 0.7 - 1.4
  expressiveness: number // 0 - 100
  pauseSensitivity: number // 0 - 100
  interruptible: boolean
}

export interface UserProfile {
  displayName: string
  handle: string
  email: string
  role: string
  preferredLanguage: SupportedLanguage
  bio: string
}

export interface AppPreferences {
  autoPlayDemoVoice: boolean
  showEmotionBadges: boolean
  interruptibleMode: boolean
  reducedMotion: boolean
  saveLocalHistory: boolean
}

export interface DashboardSummary {
  totalSessions: number
  avgResponseLatencyMs: number
  mostFrequentEmotion: EmotionCategory
  activeLanguageMix: Record<SupportedLanguage, number>
  emotionDistribution: EmotionScore[]
  isDemo: true
}

export interface BackendHealthStatus {
  reachable: boolean
  mode: 'demo-mock' | 'connected'
  baseUrl: string
  checkedAt: string
  message: string
}
