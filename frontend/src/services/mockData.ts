import type {
  AppPreferences,
  ConversationRecord,
  DashboardSummary,
  EmotionAnalysisResult,
  EmotionCategory,
  UserProfile,
  VoicePersona,
  VoiceSettings,
} from '../types/emogen'

export const EMOTION_CATEGORIES: EmotionCategory[] = [
  'Happy',
  'Sad',
  'Angry',
  'Worried',
  'Excited',
  'Calm',
]

export const EMOTION_META: Record<
  EmotionCategory,
  {
    color: string
    bgClass: string
    borderClass: string
    barClass: string
    glowColor: string
    guidance: string
  }
> = {
  Happy: {
    color: 'text-[#9A422B]',
    bgClass: 'bg-[#FFF1EC]',
    borderClass: 'border-[#F6CEC0]',
    barClass: 'bg-[#E27D60]',
    glowColor: '#E27D60',
    guidance: 'Supports an affirmative, engaging cadence with natural conversational brightness.',
  },
  Sad: {
    color: 'text-[#3B518B]',
    bgClass: 'bg-[#EEF2FB]',
    borderClass: 'border-[#CBD6F2]',
    barClass: 'bg-[#738ED9]',
    glowColor: '#738ED9',
    guidance: 'Adapts toward softer vocal energy, unhurried pacing, and measured pauses.',
  },
  Angry: {
    color: 'text-[#9D2A46]',
    bgClass: 'bg-[#FCECEF]',
    borderClass: 'border-[#F2BCC8]',
    barClass: 'bg-[#D14D6F]',
    glowColor: '#D14D6F',
    guidance: 'Applies a steady, neutral, de-escalating delivery with balanced intensity.',
  },
  Worried: {
    color: 'text-[#8A5B19]',
    bgClass: 'bg-[#FDF5E7]',
    borderClass: 'border-[#F0D7A8]',
    barClass: 'bg-[#D49A42]',
    glowColor: '#D49A42',
    guidance: 'Uses a clear, reassuring cadence with structured phrasing to reduce friction.',
  },
  Excited: {
    color: 'text-[#9E2D62]',
    bgClass: 'bg-[#FCECF3]',
    borderClass: 'border-[#F2C2D8]',
    barClass: 'bg-[#D95F86]',
    glowColor: '#D95F86',
    guidance: 'Permits wider pitch variation and brisk conversational pacing.',
  },
  Calm: {
    color: 'text-[#5B4296]',
    bgClass: 'bg-[#F4F0FA]',
    borderClass: 'border-[#DDD2F2]',
    barClass: 'bg-[#8B6FC9]',
    glowColor: '#8B6FC9',
    guidance: 'Maintains a balanced, even delivery suited for extended dialogue.',
  },
}

export const MOCK_VOICE_PERSONAS: VoicePersona[] = [
  {
    id: 'emogen-heart',
    name: 'Aria',
    subtitle: 'Balanced Conversational Profile',
    accent: 'Neutral English',
    languages: ['English', 'Hinglish'],
    styleTag: 'Standard',
    description: 'Even, articulate delivery configured for general customer and assistant dialogue.',
    samplePitchHint: 1.02,
    sampleRateHint: 0.98,
  },
  {
    id: 'emogen-kavya',
    name: 'Kavya',
    subtitle: 'Multilingual Switch Profile',
    accent: 'Indian English & Hindi',
    languages: ['Hindi', 'Hinglish', 'English'],
    styleTag: 'Bilingual',
    description: 'Configured for natural code-switching across Hindi, Hinglish, and English.',
    samplePitchHint: 1.0,
    sampleRateHint: 1.0,
  },
  {
    id: 'emogen-arjun',
    name: 'Arjun',
    subtitle: 'Measured Low-Register Profile',
    accent: 'Indian English & Hindi',
    languages: ['English', 'Hindi', 'Hinglish'],
    styleTag: 'Measured',
    description: 'Lower-register profile suited for support escalation and structured briefings.',
    samplePitchHint: 0.9,
    sampleRateHint: 0.95,
  },
  {
    id: 'emogen-nova',
    name: 'Nora',
    subtitle: 'Crisp High-Clarity Profile',
    accent: 'International English',
    languages: ['English'],
    styleTag: 'Articulate',
    description: 'High-intelligibility profile optimized for technical walkthroughs and training.',
    samplePitchHint: 1.06,
    sampleRateHint: 1.03,
  },
]

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  language: 'English',
  autoDetectLanguage: true,
  selectedVoiceId: 'emogen-heart',
  pitch: 1.0,
  speakingSpeed: 1.0,
  expressiveness: 75,
  pauseSensitivity: 60,
  interruptible: true,
}

export const DEFAULT_USER_PROFILE: UserProfile = {
  displayName: '',
  handle: '@workspace',
  email: 'workspace@emospeak.app',
  role: 'Voice Workspace',
  preferredLanguage: 'English',
  bio: 'Multilingual voice workspace for emotion-aware conversations and expressive pacing.',
}

export const DEFAULT_APP_PREFERENCES: AppPreferences = {
  autoPlayDemoVoice: true,
  showEmotionBadges: true,
  interruptibleMode: true,
  reducedMotion: false,
  saveLocalHistory: true,
}

export const MOCK_DASHBOARD_SUMMARY: DashboardSummary = {
  totalSessions: 24,
  avgResponseLatencyMs: 640,
  mostFrequentEmotion: 'Calm',
  activeLanguageMix: {
    English: 52,
    Hinglish: 31,
    Hindi: 17,
  },
  emotionDistribution: [
    { emotion: 'Calm', confidence: 0.34 },
    { emotion: 'Happy', confidence: 0.24 },
    { emotion: 'Excited', confidence: 0.16 },
    { emotion: 'Worried', confidence: 0.13 },
    { emotion: 'Sad', confidence: 0.08 },
    { emotion: 'Angry', confidence: 0.05 },
  ],
  isDemo: true,
}

export const MOCK_EMOTION_SAMPLES: EmotionAnalysisResult[] = [
  {
    id: 'sample-worried',
    sourceLabel: 'Schedule Review Call (English)',
    dominantEmotion: 'Worried',
    detectedLanguage: 'English',
    timestamp: '2026-12-06T18:15:00Z',
    summary: 'Elevated hesitation and downward mid-phrase contours align with a worried tone.',
    prosody: {
      pitch: '212 Hz mean',
      speed: '142 WPM (variable)',
      energy: 'Moderate-low',
      pausePattern: '450 ms intermittent pauses',
    },
    scores: [
      { emotion: 'Worried', confidence: 0.61 },
      { emotion: 'Sad', confidence: 0.18 },
      { emotion: 'Calm', confidence: 0.11 },
      { emotion: 'Angry', confidence: 0.05 },
      { emotion: 'Happy', confidence: 0.03 },
      { emotion: 'Excited', confidence: 0.02 },
    ],
    isDemo: true,
  },
  {
    id: 'sample-excited',
    sourceLabel: 'Launch Readiness Briefing (Hinglish)',
    dominantEmotion: 'Excited',
    detectedLanguage: 'Hinglish',
    timestamp: '2026-12-06T17:40:00Z',
    summary: 'Wider pitch excursion and brisk cadence align with an excited tone.',
    prosody: {
      pitch: '185–290 Hz range',
      speed: '176 WPM (brisk)',
      energy: 'High',
      pausePattern: 'Short breath intervals',
    },
    scores: [
      { emotion: 'Excited', confidence: 0.68 },
      { emotion: 'Happy', confidence: 0.21 },
      { emotion: 'Calm', confidence: 0.05 },
      { emotion: 'Angry', confidence: 0.03 },
      { emotion: 'Worried', confidence: 0.02 },
      { emotion: 'Sad', confidence: 0.01 },
    ],
    isDemo: true,
  },
  {
    id: 'sample-calm',
    sourceLabel: 'Daily Summary (Hindi)',
    dominantEmotion: 'Calm',
    detectedLanguage: 'Hindi',
    timestamp: '2026-12-06T16:10:00Z',
    summary: 'Steady fundamental frequency and even cadence reflect a calm tone.',
    prosody: {
      pitch: '155 Hz mean',
      speed: '128 WPM (even)',
      energy: 'Balanced',
      pausePattern: '600 ms phrase boundaries',
    },
    scores: [
      { emotion: 'Calm', confidence: 0.72 },
      { emotion: 'Happy', confidence: 0.14 },
      { emotion: 'Sad', confidence: 0.06 },
      { emotion: 'Worried', confidence: 0.04 },
      { emotion: 'Excited', confidence: 0.03 },
      { emotion: 'Angry', confidence: 0.01 },
    ],
    isDemo: true,
  },
  {
    id: 'sample-sad',
    sourceLabel: 'End-of-Day Check-In (English)',
    dominantEmotion: 'Sad',
    detectedLanguage: 'English',
    timestamp: '2026-12-06T14:55:00Z',
    summary: 'Reduced speaking rate and lowered pitch register align with a sad tone.',
    prosody: {
      pitch: '138 Hz mean',
      speed: '108 WPM (slow)',
      energy: 'Low',
      pausePattern: '850 ms extended pauses',
    },
    scores: [
      { emotion: 'Sad', confidence: 0.66 },
      { emotion: 'Worried', confidence: 0.17 },
      { emotion: 'Calm', confidence: 0.1 },
      { emotion: 'Angry', confidence: 0.04 },
      { emotion: 'Happy', confidence: 0.02 },
      { emotion: 'Excited', confidence: 0.01 },
    ],
    isDemo: true,
  },
  {
    id: 'sample-angry',
    sourceLabel: 'Support Escalation Call (Hinglish)',
    dominantEmotion: 'Angry',
    detectedLanguage: 'Hinglish',
    timestamp: '2026-12-06T13:20:00Z',
    summary: 'Sharp onset energy and elevated vocal intensity suggest frustration.',
    prosody: {
      pitch: '240 Hz peak',
      speed: '164 WPM (emphatic)',
      energy: 'High intensity',
      pausePattern: 'Abrupt stops',
    },
    scores: [
      { emotion: 'Angry', confidence: 0.64 },
      { emotion: 'Worried', confidence: 0.15 },
      { emotion: 'Excited', confidence: 0.11 },
      { emotion: 'Calm', confidence: 0.05 },
      { emotion: 'Sad', confidence: 0.03 },
      { emotion: 'Happy', confidence: 0.02 },
    ],
    isDemo: true,
  },
  {
    id: 'sample-happy',
    sourceLabel: 'Status Confirmation (English)',
    dominantEmotion: 'Happy',
    detectedLanguage: 'English',
    timestamp: '2026-12-06T11:05:00Z',
    summary: 'Consistent vocal brightness and rising phrase endings indicate a happy tone.',
    prosody: {
      pitch: '205 Hz mean',
      speed: '150 WPM (steady)',
      energy: 'Moderate-high',
      pausePattern: 'Regular rhythmic breaks',
    },
    scores: [
      { emotion: 'Happy', confidence: 0.71 },
      { emotion: 'Excited', confidence: 0.16 },
      { emotion: 'Calm', confidence: 0.09 },
      { emotion: 'Worried', confidence: 0.02 },
      { emotion: 'Sad', confidence: 0.01 },
      { emotion: 'Angry', confidence: 0.01 },
    ],
    isDemo: true,
  },
]

export const MOCK_CONVERSATIONS: ConversationRecord[] = [
  {
    id: 'conv-101',
    title: 'Project Review Preparation',
    startedAt: 'Yesterday · 21:42',
    durationLabel: '3m 18s',
    language: 'Hinglish',
    dominantEmotion: 'Worried',
    turnCount: 4,
    summary: 'Speaker raised timeline concerns prior to a review; response delivery used steady pacing.',
    isDemo: true,
    messages: [
      {
        id: 'm-1',
        role: 'user',
        content: 'Kal review meeting hai aur kuch integration items abhi pending lag rahe hain.',
        timestamp: '21:42',
        language: 'Hinglish',
        emotion: 'Worried',
        emotionConfidence: 0.64,
        isDemo: true,
      },
      {
        id: 'm-2',
        role: 'assistant',
        content: 'Let us prioritize the remaining items step by step. Which section needs verification first.',
        timestamp: '21:42',
        language: 'Hinglish',
        emotion: 'Calm',
        isDemo: true,
      },
      {
        id: 'm-3',
        role: 'user',
        content: 'Bas live audio capture flow verify karna hai, baaki documentation complete hai.',
        timestamp: '21:43',
        language: 'Hinglish',
        emotion: 'Calm',
        emotionConfidence: 0.58,
        isDemo: true,
      },
      {
        id: 'm-4',
        role: 'assistant',
        content: 'Understood. With documentation complete, we can run a short end-to-end capture check now.',
        timestamp: '21:44',
        language: 'Hinglish',
        emotion: 'Calm',
        isDemo: true,
      },
    ],
  },
  {
    id: 'conv-102',
    title: 'Morning Schedule Structuring',
    startedAt: 'Yesterday · 08:15',
    durationLabel: '2m 05s',
    language: 'English',
    dominantEmotion: 'Calm',
    turnCount: 2,
    summary: 'Structured daily planning dialogue with balanced speech rate and neutral prosody.',
    isDemo: true,
    messages: [
      {
        id: 'm-5',
        role: 'user',
        content: 'Help me structure three focused work blocks before midday.',
        timestamp: '08:15',
        language: 'English',
        emotion: 'Calm',
        emotionConfidence: 0.74,
        isDemo: true,
      },
      {
        id: 'm-6',
        role: 'assistant',
        content: 'Block one can cover core implementation, block two for technical review, and block three for pending messages.',
        timestamp: '08:15',
        language: 'English',
        emotion: 'Calm',
        isDemo: true,
      },
    ],
  },
  {
    id: 'conv-103',
    title: 'Pipeline Milestone Verification',
    startedAt: 'Dec 05 · 18:30',
    durationLabel: '4m 12s',
    language: 'English',
    dominantEmotion: 'Excited',
    turnCount: 2,
    summary: 'Post-milestone review covering multilingual speech pipeline latency and clarity.',
    isDemo: true,
    messages: [
      {
        id: 'm-7',
        role: 'user',
        content: 'The multilingual transcription test suite completed within our target latency.',
        timestamp: '18:30',
        language: 'English',
        emotion: 'Excited',
        emotionConfidence: 0.79,
        isDemo: true,
      },
      {
        id: 'm-8',
        role: 'assistant',
        content: 'Session milestone logged. Which language transition performed most reliably during testing.',
        timestamp: '18:30',
        language: 'English',
        emotion: 'Happy',
        isDemo: true,
      },
    ],
  },
  {
    id: 'conv-104',
    title: 'Evening Status Summary (Hindi)',
    startedAt: 'Dec 05 · 20:10',
    durationLabel: '3m 45s',
    language: 'Hindi',
    dominantEmotion: 'Sad',
    turnCount: 2,
    summary: 'Low-energy Hindi session handled with measured cadence and supportive phrasing.',
    isDemo: true,
    messages: [
      {
        id: 'm-9',
        role: 'user',
        content: 'Aaj ka schedule kaafi hectic raha aur kaam plan ke mutabik complete nahi hua.',
        timestamp: '20:10',
        language: 'Hindi',
        emotion: 'Sad',
        emotionConfidence: 0.67,
        isDemo: true,
      },
      {
        id: 'm-10',
        role: 'assistant',
        content: 'Samajh aata hai, kuch din schedule se zyada bhaari lagte hain. Pending items ko kal subah ke liye reschedule kiya ja sakta hai.',
        timestamp: '20:10',
        language: 'Hindi',
        emotion: 'Calm',
        isDemo: true,
      },
    ],
  },
]

export const DEMO_AI_REPLIES: Array<{
  emotion: EmotionCategory
  language: 'English' | 'Hindi' | 'Hinglish'
  userTranscript: string
  aiReply: string
}> = [
  {
    emotion: 'Happy',
    language: 'Hinglish',
    userTranscript: 'Aaj ka voice session smooth chal raha hai, testing Hinglish phrasing.',
    aiReply:
      'It is good to hear things are going smoothly today. Let me know what you would like to test next.',
  },
  {
    emotion: 'Sad',
    language: 'English',
    userTranscript: 'I have been feeling pretty down and low energy today.',
    aiReply:
      "I'm sorry you're feeling this way. Would you like to talk about what's been bothering you? I'm here to listen.",
  },
  {
    emotion: 'Worried',
    language: 'English',
    userTranscript: 'Several action items remain open prior to the upcoming review.',
    aiReply:
      'It makes sense to feel concerned ahead of an important review. We can break down the remaining items one step at a time.',
  },
  {
    emotion: 'Angry',
    language: 'English',
    userTranscript: 'This repeated audio delay is getting really frustrating.',
    aiReply:
      'I hear how frustrating this situation is. Let us slow down for a moment and look at what happened so we can address it constructively.',
  },
  {
    emotion: 'Excited',
    language: 'Hindi',
    userTranscript: 'Audio workflow verification steps complete ho gaye hain.',
    aiReply:
      'That sounds like a meaningful milestone. Tell me more about what you are looking forward to next.',
  },
  {
    emotion: 'Calm',
    language: 'English',
    userTranscript: 'Reviewing calm conversational pacing and audio clarity.',
    aiReply:
      'Good to hear things feel steady. Let me know what topic or task you would like to focus on.',
  },
]
