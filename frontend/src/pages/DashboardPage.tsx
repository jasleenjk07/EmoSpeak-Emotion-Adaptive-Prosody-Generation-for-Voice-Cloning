import { useCallback, useEffect, useState } from 'react'
import { Activity, AlertCircle, ArrowUpRight, History, Mic, RefreshCw, Sliders } from 'lucide-react'
import { Link } from 'react-router-dom'
import { GlassCard } from '../components/common/GlassCard'
import { LoadingState } from '../components/common/LoadingState'
import { EmotionBadge } from '../components/voice/EmotionBadge'
import { useAppState } from '../hooks/useAppState'
import { emogenApi } from '../services/emogenApi'
import { EMOTION_META } from '../services/mockData'
import type { ConversationRecord, DashboardSummary, EmotionCategory } from '../types/emogen'

const QUICK_ACTIONS = [
  {
    to: '/voice-chat',
    title: 'Voice Studio',
    meta: 'Capture & conversation',
    icon: Mic,
  },
  {
    to: '/emotions',
    title: 'Emotion Analysis',
    meta: 'Tone & prosody cues',
    icon: Activity,
  },
  {
    to: '/voice-settings',
    title: 'Voice Settings',
    meta: 'Personas & pacing',
    icon: Sliders,
  },
  {
    to: '/history',
    title: 'Conversation History',
    meta: 'Saved transcripts',
    icon: History,
  },
]

function formatActivityTimestamp(startedAt: string): string {
  return startedAt.replace(/^Ref\.\s*Log\s*\d+\s*·\s*/i, '').trim()
}

function derivePrimaryEmotion(
  conversations: ConversationRecord[],
  summary: DashboardSummary
): EmotionCategory {
  if (conversations.length === 0) {
    const topFromSummary = [...summary.emotionDistribution].sort(
      (a, b) => b.confidence - a.confidence
    )[0]
    return topFromSummary?.emotion ?? summary.mostFrequentEmotion
  }

  const counts = new Map<EmotionCategory, number>()
  for (const conv of conversations) {
    counts.set(conv.dominantEmotion, (counts.get(conv.dominantEmotion) ?? 0) + 1)
  }

  const distributionRank = new Map<EmotionCategory, number>()
  summary.emotionDistribution.forEach((entry) => {
    distributionRank.set(entry.emotion, entry.confidence)
  })

  let bestEmotion = conversations[0].dominantEmotion
  let bestScore = -1

  for (const [emotion, count] of counts.entries()) {
    const rankScore = count * 10 + (distributionRank.get(emotion) ?? 0)
    if (rankScore > bestScore) {
      bestScore = rankScore
      bestEmotion = emotion
    }
  }

  return bestEmotion
}

export function DashboardPage() {
  const { userProfile, voiceSettings, conversations } = useAppState()
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const loadSummary = useCallback(() => {
    let active = true
    setLoading(true)
    setLoadError(null)
    emogenApi
      .getDashboardSummary()
      .then((data) => {
        if (active) setSummary(data)
      })
      .catch((err) => {
        if (active) {
          setLoadError(
            err instanceof Error ? err.message : 'Unable to load workspace overview.'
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

  useEffect(() => {
    return loadSummary()
  }, [loadSummary])

  const profileName = userProfile.displayName.trim()
  const hasLiveSession = conversations.some((c) => c.id === 'conv-live-session')
  const visibleConversations = conversations.slice(0, 5)
  const allVisibleIllustrative =
    visibleConversations.length > 0 &&
    visibleConversations.every((c) => Boolean(c.isDemo) && c.id !== 'conv-live-session')
  const isMockMode = emogenApi.isMockMode()

  return (
    <div
      data-mode={isMockMode ? 'mock' : 'api'}
      className="space-y-5"
    >
      {/* Workspace Header */}
      <div className="flex flex-col gap-3 border-b border-[#EFE2E6] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#34232E] sm:text-[26px]">
            Workspace Overview
          </h1>
          <p className="mt-1 text-xs text-[#665260]">
            {profileName ? `Welcome back, ${profileName}.` : 'Welcome to your workspace.'}
          </p>
        </div>

        <Link
          to="/voice-chat"
          className="inline-flex items-center gap-2 self-start whitespace-nowrap rounded-xl bg-[#D95F86] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#C24B72] sm:self-auto"
        >
          <Mic className="h-3.5 w-3.5" />
          <span>New Voice Session</span>
        </Link>
      </div>

      {/* Quick Access */}
      <section className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {QUICK_ACTIONS.map(({ to, title, meta, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="soft-card group flex items-center justify-between rounded-2xl px-4 py-3.5 transition-colors hover:border-[#F5C7D6] hover:bg-[#FAF2F4]/60"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E7DCF5] bg-[#F4F0FA] text-[#8B6FC9]">
                <Icon className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#34232E]">{title}</p>
                <p className="text-[11px] text-[#8C7885]">{meta}</p>
              </div>
            </div>
            <ArrowUpRight className="h-4 w-4 shrink-0 text-[#B89FAD] transition-colors group-hover:text-[#D95F86]" />
          </Link>
        ))}
      </section>

      {loadError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F5C7D6] bg-[#FCECF1] px-4 py-3 text-xs text-[#9E3357]">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-[#D95F86]" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={loadSummary}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5C7D6] bg-white px-3 py-1.5 text-xs font-semibold text-[#9E3357] hover:bg-[#FAF2F4]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : loading || !summary ? (
        <GlassCard>
          <LoadingState label="Loading workspace overview..." />
        </GlassCard>
      ) : (
        <>
          {/* Summary Metrics */}
          <section className="grid gap-3.5 sm:grid-cols-3">
            <div
              data-mock={!hasLiveSession && allVisibleIllustrative ? 'true' : undefined}
              className="soft-card rounded-2xl p-4"
            >
              <p className="text-[11px] font-medium text-[#8C7885]">Sessions</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#34232E] tabular-nums">
                {conversations.length}
              </p>
              <p className="mt-1 text-[11px] text-[#8C7885]">
                {hasLiveSession ? 'Includes active session' : 'Saved conversation history'}
              </p>
            </div>

            <div
              data-mock={allVisibleIllustrative || summary.isDemo ? 'true' : undefined}
              className="soft-card rounded-2xl p-4"
            >
              <p className="text-[11px] font-medium text-[#8C7885]">Primary Emotion</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#34232E]">
                {derivePrimaryEmotion(conversations, summary)}
              </p>
              <p className="mt-1 text-[11px] text-[#8C7885]">Derived across sessions</p>
            </div>

            <div className="soft-card rounded-2xl p-4">
              <p className="text-[11px] font-medium text-[#8C7885]">Language</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#34232E]">
                {voiceSettings.language}
              </p>
              <p className="mt-1 text-[11px] text-[#8C7885]">
                Auto-detect {voiceSettings.autoDetectLanguage ? 'on' : 'off'}
              </p>
            </div>
          </section>

          {/* Activity & Emotion Overview */}
          <section className="grid items-start gap-5 lg:grid-cols-12">
            {/* Recent Conversation Activity */}
            <div
              data-mock={allVisibleIllustrative ? 'true' : undefined}
              className="soft-card overflow-hidden rounded-2xl lg:col-span-7"
            >
              <div className="flex items-center justify-between gap-2 border-b border-[#EFE2E6] bg-[#FAF2F4] px-4 py-3">
                <h2 className="font-display text-sm font-semibold text-[#34232E]">
                  Recent Conversations
                </h2>
                <Link
                  to="/history"
                  className="text-xs font-semibold text-[#D95F86] hover:text-[#9E3357]"
                >
                  View All
                </Link>
              </div>

              {conversations.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#665260]">
                  No conversations yet. Start a session in Voice Studio to see activity here.
                </div>
              ) : (
                <>
                  {/* Compact Stacked List on Mobile (< 640px) */}
                  <div className="divide-y divide-[#F5EAEF] sm:hidden">
                    {visibleConversations.map((conv) => (
                      <Link
                        key={conv.id}
                        to={`/history?id=${encodeURIComponent(conv.id)}`}
                        data-mock={conv.isDemo && conv.id !== 'conv-live-session' ? 'true' : undefined}
                        className="block px-4 py-3 transition-colors hover:bg-[#FAF2F4]/60"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-semibold text-[#34232E]">{conv.title}</p>
                          <EmotionBadge emotion={conv.dominantEmotion} />
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#8C7885]">
                          <span>{conv.language}</span>
                          <span>·</span>
                          <span>{formatActivityTimestamp(conv.startedAt)}</span>
                          <span>·</span>
                          <span>{conv.turnCount} turns</span>
                        </div>
                      </Link>
                    ))}
                  </div>

                  {/* Clean Table on Tablet & Desktop (>= 640px) */}
                  <div className="hidden overflow-x-auto sm:block">
                    <table className="w-full border-collapse text-left">
                      <thead>
                        <tr className="border-b border-[#EFE2E6] bg-[#FDF8F5] text-[10px] font-semibold uppercase tracking-wider text-[#8C7885]">
                          <th className="px-4 py-2.5">Session</th>
                          <th className="px-4 py-2.5">Language</th>
                          <th className="px-4 py-2.5">Emotion</th>
                          <th className="px-4 py-2.5 text-right">Turns</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F5EAEF] text-xs">
                        {visibleConversations.map((conv) => (
                          <tr
                            key={conv.id}
                            data-mock={
                              conv.isDemo && conv.id !== 'conv-live-session' ? 'true' : undefined
                            }
                            className="hover:bg-[#FAF2F4]/50"
                          >
                            <td className="px-4 py-3">
                              <Link
                                to={`/history?id=${encodeURIComponent(conv.id)}`}
                                className="font-semibold text-[#34232E] hover:text-[#D95F86]"
                              >
                                {conv.title}
                              </Link>
                              <p className="mt-0.5 text-[11px] text-[#8C7885]">
                                {formatActivityTimestamp(conv.startedAt)} · {conv.durationLabel}
                              </p>
                            </td>
                            <td className="px-4 py-3 text-xs text-[#665260]">{conv.language}</td>
                            <td className="px-4 py-3">
                              <EmotionBadge emotion={conv.dominantEmotion} />
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-[#665260] tabular-nums">
                              {conv.turnCount}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>

            {/* Emotion Overview */}
            <div
              data-mock={summary.isDemo ? 'true' : undefined}
              className="soft-card overflow-hidden rounded-2xl lg:col-span-5"
            >
              <div className="flex items-center justify-between border-b border-[#EFE2E6] bg-[#FAF2F4] px-4 py-3">
                <h2 className="font-display text-sm font-semibold text-[#34232E]">
                  Emotion Overview
                </h2>
                <Link
                  to="/emotions"
                  className="text-xs font-semibold text-[#8B6FC9] hover:text-[#5B4296]"
                >
                  Inspect
                </Link>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#EFE2E6] bg-[#FDF8F5] text-[10px] font-semibold uppercase tracking-wider text-[#8C7885]">
                      <th className="px-4 py-2.5">Category</th>
                      <th className="px-4 py-2.5">Share</th>
                      <th className="px-4 py-2.5 text-right">%</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F5EAEF] text-xs">
                    {summary.emotionDistribution.map((item) => {
                      const meta = EMOTION_META[item.emotion]
                      const pct = Math.round(item.confidence * 100)
                      return (
                        <tr key={item.emotion} className="hover:bg-[#FAF2F4]/50">
                          <td className="px-4 py-2.5 font-semibold text-[#34232E]">
                            {item.emotion}
                          </td>
                          <td className="w-1/2 px-4 py-2.5">
                            <div className="h-2 overflow-hidden rounded-full bg-[#FAF2F4]">
                              <div
                                className={`h-full rounded-full ${meta.barClass}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-medium text-[#665260] tabular-nums">
                            {pct}%
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  )
}
