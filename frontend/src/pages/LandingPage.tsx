import { ArrowRight, AudioWaveform, Mic } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PublicNavbar } from '../components/layout/PublicNavbar'
import { EmotionBadge } from '../components/voice/EmotionBadge'

const FEATURES = [
  {
    index: '01',
    title: 'Voice Capture',
    detail: 'Record voice clips in your browser with instant playback.',
  },
  {
    index: '02',
    title: 'Tone Analysis',
    detail: 'Explore six conversational emotion profiles per turn.',
  },
  {
    index: '03',
    title: 'Multilingual Modes',
    detail: 'Switch smoothly between English, Hindi, and Hinglish.',
  },
  {
    index: '04',
    title: 'Pacing Controls',
    detail: 'Customize pitch, speaking speed, and pause sensitivity.',
  },
  {
    index: '05',
    title: 'Interruptible Output',
    detail: 'Stop voice playback whenever a new recording starts.',
  },
  {
    index: '06',
    title: 'Session History',
    detail: 'Search, filter, and export conversation logs as JSON.',
  },
]

const WORKFLOW_STEPS = [
  { step: '01', title: 'Capture', detail: 'Record audio or enter a message in Voice Studio.' },
  { step: '02', title: 'Language', detail: 'Select English, Hindi, or Hinglish mode.' },
  { step: '03', title: 'Tone', detail: 'Inspect conversational emotion and pacing cues.' },
  { step: '04', title: 'Reply', detail: 'View contextual responses shaped to speaker tone.' },
  { step: '05', title: 'Playback', detail: 'Listen with tailored pitch and speaking rate.' },
]

export function LandingPage() {
  return (
    <div className="min-h-screen bg-[#FDF8F5] text-[#34232E]">
      <PublicNavbar />

      {/* Hero Section */}
      <section className="blush-grid-bg border-b border-[#EFE2E6]">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            {/* Product Introduction */}
            <div className="lg:col-span-7">
              <span className="inline-flex items-center rounded-full border border-[#F5C7D6] bg-[#FCECF1] px-3 py-1 text-[11px] font-semibold tracking-wide text-[#9E3357]">
                Emotion-Aware Voice Platform
              </span>

              <h1 className="font-display mt-5 max-w-xl text-3xl font-bold leading-[1.14] tracking-tight text-[#34232E] sm:text-4xl lg:text-[44px]">
                Voice Intelligence for{' '}
                <span className="block text-[#D95F86]">Natural Conversations</span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#665260]">
                Voice capture, multilingual support, tone analysis, and configurable speech output
                in one workspace.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#D95F86] px-5 py-3 text-xs font-semibold tracking-wide text-white shadow-sm transition hover:bg-[#C24B72]"
                >
                  <span>Open Workspace</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>

                <Link
                  to="/voice-chat"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#DFD5F2] bg-white px-5 py-3 text-xs font-semibold tracking-wide text-[#34232E] shadow-sm transition hover:bg-[#F7F4FC]"
                >
                  <Mic className="h-3.5 w-3.5 text-[#8B6FC9]" />
                  <span>Open Voice Studio</span>
                </Link>
              </div>

              <div className="soft-card mt-9 grid max-w-lg grid-cols-3 overflow-hidden rounded-2xl">
                <div className="border-r border-[#EFE2E6] px-4 py-3.5">
                  <p className="text-[11px] font-medium text-[#8C7885]">Languages</p>
                  <p className="mt-0.5 font-display text-sm font-semibold text-[#34232E]">
                    EN · HI · HING
                  </p>
                </div>
                <div className="border-r border-[#EFE2E6] px-4 py-3.5">
                  <p className="text-[11px] font-medium text-[#8C7885]">Emotion Profiles</p>
                  <p className="mt-0.5 font-display text-sm font-semibold text-[#34232E]">
                    6 Categories
                  </p>
                </div>
                <div className="px-4 py-3.5">
                  <p className="text-[11px] font-medium text-[#8C7885]">Voice Control</p>
                  <p className="mt-0.5 font-display text-sm font-semibold text-[#34232E]">
                    Pitch &amp; Pacing
                  </p>
                </div>
              </div>
            </div>

            {/* Product Preview Card */}
            <div className="lg:col-span-5">
              <div className="soft-card overflow-hidden rounded-2xl">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE2E6] bg-[#FAF2F4] px-4 py-2">
                  <div className="flex items-center gap-2">
                    <AudioWaveform className="h-3.5 w-3.5 text-[#D95F86]" />
                    <span className="font-display text-xs font-semibold text-[#34232E]">
                      Conversation Insight
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-medium text-[#8C7885]">
                      Example Conversation
                    </span>
                    <span className="rounded-full border border-[#DFD5F2] bg-[#F4F0FA] px-2 py-0.5 text-[10px] font-medium text-[#5B4296]">
                      Hinglish
                    </span>
                  </div>
                </div>

                <div className="border-b border-[#EFE2E6] bg-[#F7F4FC] px-4 py-2">
                  <div className="flex h-8 items-center gap-[3px] rounded-xl border border-[#E7DCF5] bg-white px-2.5">
                    {[
                      18, 28, 45, 72, 60, 88, 52, 34, 65, 92, 76, 48, 30, 58, 82, 64, 42, 70, 54,
                      36, 62, 44, 24, 38, 52, 32, 20, 14,
                    ].map((h, i) => (
                      <div
                        key={i}
                        className="flex-1 rounded-full bg-[#8B6FC9]"
                        style={{ height: `${h}%`, opacity: i > 18 ? 0.45 : 0.9 }}
                      />
                    ))}
                  </div>
                </div>

                <div className="divide-y divide-[#EFE2E6]">
                  <div className="bg-white px-4 py-2.5">
                    <div className="mb-0.5 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#9E3357]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#D95F86]" />
                        Speaker
                      </span>
                      <EmotionBadge emotion="Worried" confidence={0.64} />
                    </div>
                    <p className="text-xs leading-snug text-[#34232E]">
                      &ldquo;Kal review meeting hai aur kuch items abhi pending hain.&rdquo;
                    </p>
                  </div>

                  <div className="bg-[#F7F4FC] px-4 py-2.5">
                    <div className="mb-0.5 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#5B4296]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#8B6FC9]" />
                        EmoSpeak
                      </span>
                      <EmotionBadge emotion="Calm" />
                    </div>
                    <p className="text-xs leading-snug text-[#34232E]">
                      &ldquo;Let&rsquo;s prioritize the remaining items step by step. Which section
                      should we review first?&rdquo;
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-8 border-b border-[#EFE2E6] pb-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#9E3357]">
            Capabilities
          </p>
          <h2 className="font-display mt-1 text-2xl font-bold tracking-tight text-[#34232E] sm:text-3xl">
            Designed for Responsive Dialogue
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <div
              key={feature.index}
              className="soft-card rounded-2xl p-6 transition-colors hover:border-[#DFB8C7]"
            >
              <span className="font-mono text-xs font-semibold text-[#D95F86]">
                {feature.index}
              </span>
              <h3 className="font-display mt-2.5 text-base font-semibold text-[#34232E]">
                {feature.title}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#665260]">{feature.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Workflow Section */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="soft-card overflow-hidden rounded-2xl">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EFE2E6] bg-[#FAF2F4] px-6 py-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#9E3357]">
                Workflow
              </p>
              <h2 className="font-display mt-1 text-xl font-bold text-[#34232E]">
                How EmoSpeak Works
              </h2>
            </div>
            <Link
              to="/emotions"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D95F86] hover:text-[#9E3357]"
            >
              <span>Explore Emotion Analysis</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid divide-y divide-[#F5EAEF] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-5 lg:divide-x">
            {WORKFLOW_STEPS.map((item) => (
              <div key={item.step} className="p-5">
                <span className="font-mono text-xs font-semibold text-[#8B6FC9]">{item.step}</span>
                <h3 className="font-display mt-2 text-sm font-semibold text-[#34232E]">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#665260]">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#EFE2E6] bg-white py-8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div>
              <p className="font-display text-sm font-bold tracking-tight text-[#34232E]">
                EmoSpeak
              </p>
              <p className="mt-1 max-w-lg text-xs leading-relaxed text-[#665260]">
                Emotion-aware voice conversation workspace.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFD5F2] bg-[#F7F4FC] px-4 py-2 text-xs font-semibold text-[#5B4296] transition hover:bg-[#EFE9FA]"
              >
                <span>Dashboard</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                to="/voice-chat"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#D95F86] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#C24B72]"
              >
                <Mic className="h-3.5 w-3.5" />
                <span>Voice Studio</span>
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
