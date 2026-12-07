import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { emogenApi } from '../services/emogenApi'
import {
  DEFAULT_APP_PREFERENCES,
  DEFAULT_USER_PROFILE,
  DEFAULT_VOICE_SETTINGS,
  MOCK_CONVERSATIONS,
} from '../services/mockData'
import type {
  AppPreferences,
  ConversationMessage,
  ConversationRecord,
  UserProfile,
  VoiceSettings,
} from '../types/emogen'

const STORAGE_KEYS = {
  voice: 'emogen.voiceSettings.v1',
  profile: 'emogen.userProfile.v1',
  prefs: 'emogen.appPreferences.v1',
  history: 'emogen.demoConversations.v1',
}

function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return { ...fallback, ...JSON.parse(raw) }
  } catch {
    return fallback
  }
}

function readStoredList<T>(key: string, fallback: T[]): T[] {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : fallback
  } catch {
    return fallback
  }
}

interface AppStateContextValue {
  voiceSettings: VoiceSettings
  setVoiceSettings: (next: VoiceSettings) => void
  userProfile: UserProfile
  setUserProfile: (next: UserProfile) => void
  appPreferences: AppPreferences
  setAppPreferences: (next: AppPreferences) => void
  conversations: ConversationRecord[]
  addLiveDemoConversationTurn: (
    userMessage: ConversationMessage,
    assistantMessage: ConversationMessage
  ) => void
  deleteConversation: (id: string) => void
  resetDemoData: () => void
}

const AppStateContext = createContext<AppStateContextValue | null>(null)

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>(() =>
    readStored(STORAGE_KEYS.voice, DEFAULT_VOICE_SETTINGS)
  )
  const [userProfile, setUserProfile] = useState<UserProfile>(() =>
    readStored(STORAGE_KEYS.profile, DEFAULT_USER_PROFILE)
  )
  const [appPreferences, setAppPreferences] = useState<AppPreferences>(() =>
    readStored(STORAGE_KEYS.prefs, DEFAULT_APP_PREFERENCES)
  )
  const [conversations, setConversations] = useState<ConversationRecord[]>(() =>
    readStoredList(STORAGE_KEYS.history, MOCK_CONVERSATIONS)
  )

  useEffect(() => {
    let active = true
    try {
      const hasStoredProfile = Boolean(localStorage.getItem(STORAGE_KEYS.profile))
      if (!hasStoredProfile) {
        emogenApi.getUserProfile().then((loaded) => {
          if (active) setUserProfile(loaded)
        })
      }
    } catch {
      emogenApi.getUserProfile().then((loaded) => {
        if (active) setUserProfile(loaded)
      })
    }
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.voice, JSON.stringify(voiceSettings))
    } catch {
      // Ignore storage quota issues
    }
  }, [voiceSettings])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(userProfile))
    } catch {
      // Ignore storage quota issues
    }
  }, [userProfile])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.prefs, JSON.stringify(appPreferences))
    } catch {
      // Ignore storage quota issues
    }
  }, [appPreferences])

  useEffect(() => {
    if (!appPreferences.saveLocalHistory) {
      try {
        localStorage.removeItem(STORAGE_KEYS.history)
      } catch {
        // Ignore storage access issues
      }
      return
    }
    try {
      // Strip ephemeral blob URLs before saving to localStorage
      const serializable = conversations.map((conv) => ({
        ...conv,
        messages: conv.messages.map(({ localAudioUrl: _omit, ...rest }) => rest),
      }))
      localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(serializable))
    } catch {
      // Ignore storage quota issues
    }
  }, [conversations, appPreferences.saveLocalHistory])

  const addLiveDemoConversationTurn = (
    userMessage: ConversationMessage,
    assistantMessage: ConversationMessage
  ) => {
    const liveId = 'conv-live-session'
    setConversations((prev) => {
      const existing = prev.find((c) => c.id === liveId)
      if (existing) {
        const updatedMessages = [...existing.messages, userMessage, assistantMessage]
        return prev.map((c) =>
          c.id === liveId
            ? {
                ...c,
                startedAt: 'Today · Active',
                language: userMessage.language ?? c.language,
                dominantEmotion: userMessage.emotion ?? c.dominantEmotion,
                turnCount: updatedMessages.length,
                summary: 'Voice conversation captured in Voice Studio.',
                messages: updatedMessages,
              }
            : c
        )
      }

      const newConv: ConversationRecord = {
        id: liveId,
        title: 'Voice Studio Session',
        startedAt: 'Just now',
        durationLabel: 'Live clip',
        language: userMessage.language ?? voiceSettings.language,
        dominantEmotion: userMessage.emotion ?? 'Calm',
        turnCount: 2,
        summary: 'Voice conversation captured in Voice Studio.',
        messages: [userMessage, assistantMessage],
        isDemo: true,
      }
      return [newConv, ...prev]
    })
  }

  const deleteConversation = (id: string) => {
    setConversations((prev) => prev.filter((c) => c.id !== id))
  }

  const resetDemoData = () => {
    setVoiceSettings(DEFAULT_VOICE_SETTINGS)
    setUserProfile(DEFAULT_USER_PROFILE)
    setAppPreferences(DEFAULT_APP_PREFERENCES)
    setConversations(MOCK_CONVERSATIONS)
    Object.values(STORAGE_KEYS).forEach((key) => {
      try {
        localStorage.removeItem(key)
      } catch {
        // Ignore
      }
    })
  }

  return (
    <AppStateContext.Provider
      value={{
        voiceSettings,
        setVoiceSettings,
        userProfile,
        setUserProfile,
        appPreferences,
        setAppPreferences,
        conversations,
        addLiveDemoConversationTurn,
        deleteConversation,
        resetDemoData,
      }}
    >
      {children}
    </AppStateContext.Provider>
  )
}

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext)
  if (!ctx) {
    throw new Error('useAppState must be used inside AppStateProvider')
  }
  return ctx
}
