import { useEffect, useMemo, useState } from 'react'
import { Download, MessageSquare, Search, Trash2, X } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { PageHeader } from '../components/common/PageHeader'
import { EmotionBadge } from '../components/voice/EmotionBadge'
import { useAppState } from '../hooks/useAppState'
import { EMOTION_CATEGORIES } from '../services/mockData'
import type { ConversationRecord, EmotionCategory, SupportedLanguage } from '../types/emogen'

export function ConversationHistoryPage() {
  const { conversations, deleteConversation } = useAppState()
  const [searchParams, setSearchParams] = useSearchParams()

  const [query, setQuery] = useState('')
  const [languageFilter, setLanguageFilter] = useState<SupportedLanguage | 'All'>('All')
  const [emotionFilter, setEmotionFilter] = useState<EmotionCategory | 'All'>('All')
  const [pendingDelete, setPendingDelete] = useState<ConversationRecord | null>(null)

  useEffect(() => {
    if (!pendingDelete) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPendingDelete(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [pendingDelete])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return conversations.filter((conv) => {
      if (languageFilter !== 'All' && conv.language !== languageFilter) return false
      if (emotionFilter !== 'All' && conv.dominantEmotion !== emotionFilter) return false
      if (!q) return true
      return (
        conv.title.toLowerCase().includes(q) ||
        conv.summary.toLowerCase().includes(q) ||
        conv.messages.some((m) => m.content.toLowerCase().includes(q))
      )
    })
  }, [conversations, query, languageFilter, emotionFilter])

  const selectedId = searchParams.get('id') ?? filtered[0]?.id ?? null
  const selectedConversation =
    filtered.find((c) => c.id === selectedId) ?? filtered[0] ?? null

  const handleSelect = (id: string) => {
    setSearchParams({ id })
  }

  const handleExportJson = () => {
    if (!selectedConversation) return
    const blob = new Blob([JSON.stringify(selectedConversation, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${selectedConversation.id}.json`
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const handleConfirmDelete = () => {
    if (!pendingDelete) return
    const deletedId = pendingDelete.id
    deleteConversation(deletedId)
    if (searchParams.get('id') === deletedId) {
      setSearchParams({})
    }
    setPendingDelete(null)
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Conversation History"
        subtitle="Browse and export saved conversations."
      />

      {/* Search & Filter Toolbar */}
      <div className="soft-card p-3.5">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C7885]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search conversations"
              placeholder="Search by session title, summary, or transcript text..."
              className="w-full rounded-xl border border-[#EFE2E6] bg-[#FDF8F5] py-2 pl-9 pr-3 text-sm text-[#34232E] placeholder-[#8C7885] focus:border-[#D95F86] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filter by language"
              value={languageFilter}
              onChange={(e) =>
                setLanguageFilter(e.target.value as SupportedLanguage | 'All')
              }
              className="w-full rounded-xl border border-[#EFE2E6] bg-white px-3 py-2 text-sm text-[#34232E] focus:border-[#D95F86] focus:outline-none"
            >
              <option value="All">All Languages</option>
              <option value="English">English</option>
              <option value="Hindi">Hindi</option>
              <option value="Hinglish">Hinglish</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filter by emotion"
              value={emotionFilter}
              onChange={(e) =>
                setEmotionFilter(e.target.value as EmotionCategory | 'All')
              }
              className="w-full rounded-xl border border-[#EFE2E6] bg-white px-3 py-2 text-sm text-[#34232E] focus:border-[#D95F86] focus:outline-none"
            >
              <option value="All">All Emotions</option>
              {EMOTION_CATEGORIES.map((emotion) => (
                <option key={emotion} value={emotion}>
                  {emotion}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Master-Detail Split */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Session Index */}
        <div className="soft-card overflow-hidden lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#EFE2E6] bg-[#FAF2F4] px-4 py-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#34232E]">
              Sessions ({filtered.length})
            </h2>
          </div>

          {filtered.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#8C7885]">
              {conversations.length === 0
                ? 'No saved sessions yet.'
                : 'No matching sessions found. Clear the search query or adjust filters.'}
            </div>
          ) : (
            <div className="divide-y divide-[#F3E8EC]">
              {filtered.map((conv) => {
                const active = selectedConversation?.id === conv.id
                return (
                  <button
                    key={conv.id}
                    type="button"
                    data-mock={conv.isDemo && conv.id !== 'conv-live-session' ? 'true' : undefined}
                    onClick={() => handleSelect(conv.id)}
                    className={`w-full px-4 py-3.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#E7C6D2] ${
                      active ? 'bg-[#FCECF1]/65' : 'bg-white hover:bg-[#FAF6FA]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-display text-xs font-semibold text-[#34232E]">
                        {conv.title}
                      </p>
                      <EmotionBadge emotion={conv.dominantEmotion} />
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-[#665260]">{conv.summary}</p>
                    <div className="mt-2 flex items-center gap-2 font-mono text-[10px] text-[#8C7885]">
                      <span>{conv.startedAt}</span>
                      <span>·</span>
                      <span>{conv.language}</span>
                      <span>·</span>
                      <span>{conv.turnCount} turns</span>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* Session Transcript Detail */}
        <div className="soft-card overflow-hidden lg:col-span-7">
          {!selectedConversation ? (
            <div className="flex h-full min-h-[300px] flex-col items-center justify-center gap-2 p-8 text-[#8C7885]">
              <MessageSquare className="h-6 w-6 text-[#CBBBE8]" />
              <p className="text-xs font-medium">
                Select a session from the index to inspect its transcript.
              </p>
            </div>
          ) : (
            <div
              data-mock={
                selectedConversation.isDemo && selectedConversation.id !== 'conv-live-session'
                  ? 'true'
                  : undefined
              }
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFE2E6] bg-[#FAF2F4] px-5 py-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#34232E]">
                    {selectedConversation.title}
                  </h2>
                  <p className="mt-1 font-mono text-[11px] text-[#8C7885]">
                    {selectedConversation.startedAt} · {selectedConversation.durationLabel} ·{' '}
                    {selectedConversation.language}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7DCF5] bg-white px-3 py-1.5 text-xs font-medium text-[#5B4296] transition-colors hover:bg-[#F7F4FC] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DFD5F2]"
                  >
                    <Download className="h-3.5 w-3.5 text-[#8B6FC9]" />
                    <span>Export JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDelete(selectedConversation)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5C7D6] bg-[#FCECF1] px-3 py-1.5 text-xs font-medium text-[#9E3357] transition-colors hover:bg-[#F9DDE6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E7C6D2]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>

              <div className="border-b border-[#EFE2E6] bg-[#FDF8F5] px-5 py-3 text-xs text-[#665260]">
                <span className="font-semibold text-[#34232E]">Session Summary: </span>
                {selectedConversation.summary}
              </div>

              <div className="space-y-2.5 bg-white p-4">
                {selectedConversation.messages.map((msg) => {
                  const isUser = msg.role === 'user'
                  return (
                    <div
                      key={msg.id}
                      className={`rounded-2xl border px-4 py-3 ${
                        isUser
                          ? 'border-[#EFE2E6] bg-[#FDF8F5]'
                          : 'border-[#E7DCF5] bg-[#F7F4FC]'
                      }`}
                    >
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                              isUser
                                ? 'bg-[#FCECF1] text-[#9E3357]'
                                : 'bg-[#EFE9FA] text-[#5B4296]'
                            }`}
                          >
                            {isUser ? 'You' : 'EmoSpeak'}
                          </span>
                          <span className="font-mono text-[11px] text-[#8C7885]">
                            {msg.timestamp}
                          </span>
                        </div>
                        {msg.emotion && (
                          <EmotionBadge
                            emotion={msg.emotion}
                            confidence={msg.emotionConfidence}
                            isSimulated={Boolean(msg.isDemo)}
                          />
                        )}
                      </div>
                      <p className="text-sm leading-relaxed text-[#34232E]">{msg.content}</p>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      {pendingDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-session-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#34232E]/30 px-4"
        >
          <div className="soft-card w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-[#EFE2E6] bg-[#FAF2F4] px-5 py-3.5">
              <h3 id="delete-session-title" className="font-display text-sm font-semibold text-[#34232E]">
                Delete Conversation
              </h3>
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                aria-label="Close confirmation dialog"
                className="rounded-lg p-1 text-[#8C7885] transition-colors hover:bg-white hover:text-[#34232E] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E7C6D2]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="px-5 py-4">
              <p className="text-xs leading-relaxed text-[#665260]">
                Remove <span className="font-semibold text-[#34232E]">{pendingDelete.title}</span>{' '}
                from your history list?
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-[#EFE2E6] bg-[#FDF8F5] px-5 py-3">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="rounded-xl border border-[#EFE2E6] bg-white px-3.5 py-1.5 text-xs font-medium text-[#34232E] transition-colors hover:bg-[#FAF2F4] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E7C6D2]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#D95F86] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#C24B72] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E7C6D2]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
