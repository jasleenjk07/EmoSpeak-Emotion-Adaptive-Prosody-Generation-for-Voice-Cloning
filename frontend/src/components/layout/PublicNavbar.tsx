import { useState } from 'react'
import { ArrowRight, AudioWaveform, Menu, X } from 'lucide-react'
import { Link } from 'react-router-dom'

export function PublicNavbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  return (
    <header className="sticky top-0 z-40 border-b border-[#EFE2E6] bg-[#FDF8F5]/95">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        <Link to="/" className="flex shrink-0 items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#D95F86] text-white shadow-sm">
            <AudioWaveform className="h-4 w-4" />
          </div>
          <div className="flex items-center gap-2">
            <span className="font-display text-base font-bold tracking-tight text-[#34232E]">
              EmoSpeak
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-5 whitespace-nowrap text-sm font-medium text-[#665260] md:flex lg:gap-8">
          <a href="#features" className="transition-colors hover:text-[#34232E]">
            Features
          </a>
          <a href="#how-it-works" className="transition-colors hover:text-[#34232E]">
            Workflow
          </a>
          <Link to="/emotions" className="transition-colors hover:text-[#34232E]">
            Emotion Analysis
          </Link>
          <Link to="/voice-chat" className="transition-colors hover:text-[#34232E]">
            Voice Studio
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-[#D95F86] px-4 py-2 text-xs font-semibold tracking-wide text-white shadow-sm transition hover:bg-[#C24B72]"
          >
            <span>Open Workspace</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle public navigation"
            aria-expanded={mobileMenuOpen}
            className="rounded-xl border border-[#EFE2E6] bg-white p-2 text-[#34232E] hover:bg-[#FAF2F4] md:hidden"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          aria-label="Mobile public navigation"
          className="border-t border-[#EFE2E6] bg-white px-4 py-3 md:hidden"
        >
          <div className="flex flex-col gap-2 text-sm font-medium text-[#665260]">
            <a
              href="#features"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-2 py-1.5 hover:bg-[#FAF2F4] hover:text-[#34232E]"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-2 py-1.5 hover:bg-[#FAF2F4] hover:text-[#34232E]"
            >
              Workflow
            </a>
            <Link
              to="/emotions"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-2 py-1.5 hover:bg-[#FAF2F4] hover:text-[#34232E]"
            >
              Emotion Analysis
            </Link>
            <Link
              to="/voice-chat"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-2 py-1.5 hover:bg-[#FAF2F4] hover:text-[#34232E]"
            >
              Voice Studio
            </Link>
          </div>
        </nav>
      )}
    </header>
  )
}
