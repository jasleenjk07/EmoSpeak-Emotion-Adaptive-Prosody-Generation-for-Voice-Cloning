import { useEffect, useRef, useState } from 'react'
import { AlertCircle, Check, Loader2, RefreshCw, RotateCcw, X } from 'lucide-react'
import { PageHeader } from '../components/common/PageHeader'
import { envConfig } from '../config/env'
import { useAppState } from '../hooks/useAppState'
import { emogenApi } from '../services/emogenApi'
import type { BackendHealthStatus, SupportedLanguage } from '../types/emogen'

export function ProfileSettingsPage() {
  const {
    userProfile,
    setUserProfile,
    voiceSettings,
    setVoiceSettings,
    appPreferences,
    setAppPreferences,
    resetDemoData,
  } = useAppState()

  const [profileDraft, setProfileDraft] = useState(userProfile)
  const [savedNotice, setSavedNotice] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [confirmResetOpen, setConfirmResetOpen] = useState(false)
  const [checkingHealth, setCheckingHealth] = useState(false)
  const [healthStatus, setHealthStatus] = useState<BackendHealthStatus | null>(null)
  const noticeTimerRef = useRef<number | null>(null)

  const showTemporaryNotice = (message: string) => {
    setSavedNotice(message)
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current)
    }
    noticeTimerRef.current = window.setTimeout(() => {
      noticeTimerRef.current = null
      setSavedNotice(null)
    }, 3500)
  }

  useEffect(() => {
    setProfileDraft(userProfile)
  }, [userProfile])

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
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current)
      }
    }
  }, [])

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmedName = profileDraft.displayName.trim()
    const rawHandle = profileDraft.handle.trim()
    const normalizedHandle = rawHandle ? (rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`) : '@workspace'
    const trimmedEmail = profileDraft.email.trim()

    if (!trimmedName) {
      setFormError('Please enter your full name before saving.')
      return
    }
    if (!/^@[a-zA-Z0-9._-]+$/.test(normalizedHandle)) {
      setFormError('Username may only use letters, numbers, dots, underscores, and hyphens.')
      return
    }
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFormError('Please enter a valid email address.')
      return
    }

    setFormError(null)
    const cleaned = {
      ...profileDraft,
      displayName: trimmedName,
      handle: normalizedHandle,
      email: trimmedEmail || userProfile.email,
      bio: profileDraft.bio.trim(),
    }
    setProfileDraft(cleaned)
    setUserProfile(cleaned)
    showTemporaryNotice('Profile changes saved.')
  }

  const handleTogglePreference = (key: keyof typeof appPreferences) => {
    const nextValue = !appPreferences[key]
    setAppPreferences({
      ...appPreferences,
      [key]: nextValue,
    })
    if (key === 'interruptibleMode') {
      setVoiceSettings({ ...voiceSettings, interruptible: nextValue })
    }
    showTemporaryNotice('Workspace preference updated.')
  }

  const handleCheckBackend = async () => {
    setCheckingHealth(true)
    try {
      const status = await emogenApi.checkBackendHealth()
      setHealthStatus(status)
    } finally {
      setCheckingHealth(false)
    }
  }

  const handleConfirmResetAll = () => {
    resetDemoData()
    setHealthStatus(null)
    setConfirmResetOpen(false)
    showTemporaryNotice('Workspace settings and conversation history restored to defaults.')
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Profile & Settings"
        subtitle="Manage account details and workspace preferences."
      />

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-[#DFD5F2] bg-[#F7F4FC] px-4 py-2.5 text-xs font-medium text-[#5B4296]">
          <Check className="h-4 w-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Account Profile Form */}
        <section className="soft-card overflow-hidden lg:col-span-7">
          <div className="border-b border-[#EFE2E6] bg-[#FAF2F4] px-5 py-3.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#34232E]">
              Account Profile
            </h2>
          </div>

          <form onSubmit={handleSaveProfile} noValidate className="space-y-4 p-5">
            {formError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-[#F5C7D6] bg-[#FCECF1] px-3.5 py-2.5 text-xs font-medium text-[#9E3357]"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-[#D95F86]" />
                <span>{formError}</span>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#665260]">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter your name"
                  value={profileDraft.displayName}
                  onChange={(e) => {
                    setFormError(null)
                    setProfileDraft({ ...profileDraft, displayName: e.target.value })
                  }}
                  className="w-full rounded-xl border border-[#EFE2E6] bg-[#FDF8F5]/60 px-3.5 py-2 text-sm text-[#34232E] placeholder-[#9B8291] focus:border-[#D95F86] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#665260]">Username</label>
                <input
                  type="text"
                  value={profileDraft.handle}
                  onChange={(e) => {
                    setFormError(null)
                    setProfileDraft({ ...profileDraft, handle: e.target.value })
                  }}
                  className="w-full rounded-xl border border-[#EFE2E6] bg-[#FDF8F5]/60 px-3.5 py-2 text-sm text-[#34232E] focus:border-[#D95F86] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#665260]">
                  Email Address{' '}
                  <span className="font-normal text-[#8C7885]">(editable local demo)</span>
                </label>
                <input
                  type="email"
                  placeholder="you@example.com"
                  value={profileDraft.email}
                  onChange={(e) => {
                    setFormError(null)
                    setProfileDraft({ ...profileDraft, email: e.target.value })
                  }}
                  className="w-full rounded-xl border border-[#EFE2E6] bg-[#FDF8F5]/60 px-3.5 py-2 text-sm text-[#34232E] placeholder-[#9B8291] focus:border-[#D95F86] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#665260]">
                  Default Profile Language
                </label>
                <select
                  value={profileDraft.preferredLanguage}
                  onChange={(e) =>
                    setProfileDraft({
                      ...profileDraft,
                      preferredLanguage: e.target.value as SupportedLanguage,
                    })
                  }
                  className="w-full rounded-xl border border-[#EFE2E6] bg-[#FDF8F5]/60 px-3.5 py-2 text-sm text-[#34232E] focus:border-[#D95F86] focus:bg-white focus:outline-none"
                >
                  <option value="English">English</option>
                  <option value="Hindi">Hindi</option>
                  <option value="Hinglish">Hinglish</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#665260]">
                Role &amp; Workspace Notes
              </label>
              <textarea
                rows={3}
                value={profileDraft.bio}
                onChange={(e) => setProfileDraft({ ...profileDraft, bio: e.target.value })}
                className="w-full rounded-xl border border-[#EFE2E6] bg-[#FDF8F5]/60 px-3.5 py-2 text-sm text-[#34232E] focus:border-[#D95F86] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D95F86] bg-[#D95F86] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#C24B72] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E7C6D2]"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Save Profile</span>
              </button>
            </div>
          </form>
        </section>

        {/* Workspace Connection & Reset */}
        <section className="soft-card overflow-hidden lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#EFE2E6] bg-[#FAF2F4] px-5 py-3.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#34232E]">
              Connection &amp; Data
            </h2>
          </div>

          <div className="space-y-4 p-5">
            <dl className="divide-y divide-[#F3E8EC] rounded-xl border border-[#EFE2E6] bg-[#FDF8F5] text-xs">
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                <dt className="text-[#8C7885]">API Endpoint</dt>
                <dd className="font-mono font-medium text-[#34232E]">{envConfig.apiBaseUrl}</dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                <dt className="text-[#8C7885]">Workspace Mode</dt>
                <dd className="font-medium text-[#8B6FC9]">
                  {envConfig.useMockData ? 'Standalone Preview' : 'Connected API'}
                </dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={handleCheckBackend}
              disabled={checkingHealth}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#E7DCF5] bg-[#F7F4FC] px-4 py-2.5 text-xs font-semibold text-[#5B4296] transition-colors hover:bg-[#EFE9FA] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DFD5F2] disabled:opacity-60"
            >
              {checkingHealth ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span>Check API Connection</span>
            </button>

            {healthStatus && (
              <div
                className={`rounded-xl border px-3.5 py-3 text-xs ${
                  healthStatus.reachable
                    ? 'border-[#D5EADB] bg-[#EEF8F2] text-[#2F6846]'
                    : 'border-[#F1D5B3] bg-[#FDF2E6] text-[#8E5724]'
                }`}
              >
                <p className="font-semibold">
                  {healthStatus.reachable ? 'Service Reachable' : 'No Active Server Found'}
                </p>
                <p className="mt-1">{healthStatus.message}</p>
                <p className="mt-1 font-mono text-[10px] opacity-80">
                  Checked at {healthStatus.checkedAt}
                </p>
              </div>
            )}

            <div className="border-t border-[#EFE2E6] pt-4">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#EFE2E6] bg-white px-4 py-2.5 text-xs font-semibold text-[#34232E] transition-colors hover:bg-[#FAF2F4] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E7C6D2]"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#8C7885]" />
                <span>Reset Workspace Data</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Application Preferences */}
      <section className="soft-card overflow-hidden">
        <div className="border-b border-[#EFE2E6] bg-[#FAF2F4] px-5 py-3.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#34232E]">
            Workspace Preferences
          </h2>
        </div>

        <div className="grid gap-3 p-5 sm:grid-cols-2">
          {[
            { key: 'autoPlayDemoVoice' as const, title: 'Auto-Play Voice Replies' },
            { key: 'showEmotionBadges' as const, title: 'Show Emotion Badges' },
            { key: 'interruptibleMode' as const, title: 'Interruptible Replies' },
            { key: 'reducedMotion' as const, title: 'Reduced Waveform Motion' },
            { key: 'saveLocalHistory' as const, title: 'Save Session History' },
          ].map((item) => {
            const enabled = appPreferences[item.key]
            return (
              <div
                key={item.key}
                className="flex items-center justify-between gap-4 rounded-xl border border-[#EFE2E6] bg-[#FDF8F5]/60 p-4"
              >
                <p className="text-xs font-semibold text-[#34232E]">{item.title}</p>
                <button
                  type="button"
                  role="switch"
                  aria-label={item.title}
                  aria-checked={enabled}
                  onClick={() => handleTogglePreference(item.key)}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E7C6D2] ${
                    enabled ? 'bg-[#D95F86]' : 'bg-[#E2D4D9]'
                  }`}
                >
                  <span
                    className={`block h-5 w-5 translate-y-0.5 rounded-full bg-white shadow-sm transition ${
                      enabled ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
            )
          })}
        </div>
      </section>

      {/* Reset Workspace Confirmation Dialog */}
      {confirmResetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-workspace-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#34232E]/30 px-4"
        >
          <div className="soft-card w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-[#EFE2E6] bg-[#FAF2F4] px-5 py-3.5">
              <h3
                id="reset-workspace-title"
                className="font-display text-sm font-semibold text-[#34232E]"
              >
                Reset Workspace Data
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
                Restore profile fields, workspace preferences, voice settings, and conversation
                history to their default values?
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
                onClick={handleConfirmResetAll}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#D95F86] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#C24B72] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E7C6D2]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Data</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
