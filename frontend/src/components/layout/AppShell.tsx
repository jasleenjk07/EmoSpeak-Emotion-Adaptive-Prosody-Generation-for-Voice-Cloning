import { useState, type ReactNode } from 'react'
import {
  Activity,
  AudioWaveform,
  History,
  Home,
  LayoutDashboard,
  Menu,
  Mic,
  Settings,
  Sliders,
  X,
} from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { useAppState } from '../../hooks/useAppState'

const WORKSPACE_NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/voice-chat', label: 'Voice Studio', icon: Mic },
  { to: '/emotions', label: 'Emotion Analysis', icon: Activity },
  { to: '/history', label: 'Conversation History', icon: History },
]

const CONFIG_NAV = [
  { to: '/voice-settings', label: 'Voice Settings', icon: Sliders },
  { to: '/settings', label: 'Profile & Settings', icon: Settings },
]

export function AppShell({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const { userProfile, voiceSettings } = useAppState()

  const renderLink = ({
    to,
    label,
    icon: Icon,
  }: {
    to: string
    label: string
    icon: typeof LayoutDashboard
  }) => (
    <NavLink
      key={to}
      to={to}
      onClick={() => setMobileOpen(false)}
      className={({ isActive }) =>
        `flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E7C6D2] ${
          isActive
            ? 'border border-[#F5C7D6] bg-[#FCECF1] font-semibold text-[#9E3357]'
            : 'border border-transparent font-medium text-[#665260] hover:bg-[#FAF2F4] hover:text-[#34232E]'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon
            className={`h-4 w-4 shrink-0 ${
              isActive ? 'text-[#D95F86]' : 'text-[#8B6FC9]'
            }`}
          />
          <span>{label}</span>
        </>
      )}
    </NavLink>
  )

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white px-3.5 py-4">
      <div className="space-y-6">
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 rounded-xl border-b border-[#EFE2E6] px-1.5 pb-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E7C6D2]"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#D95F86] text-white shadow-sm">
            <AudioWaveform className="h-4 w-4" />
          </div>
          <div>
            <p className="font-display text-sm font-bold tracking-tight text-[#34232E]">EmoSpeak</p>
            <p className="text-[10px] font-medium tracking-wide text-[#8C7885]">
              Voice Intelligence
            </p>
          </div>
        </Link>

        <div>
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-widest text-[#8C7885]">
            Workspace
          </p>
          <nav className="space-y-1" aria-label="Primary Sidebar">
            {WORKSPACE_NAV.map(renderLink)}
          </nav>
        </div>

        <div>
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-widest text-[#8C7885]">
            Configuration
          </p>
          <nav className="space-y-1" aria-label="Configuration Sidebar">
            {CONFIG_NAV.map(renderLink)}
          </nav>
        </div>
      </div>

      <div className="space-y-3 border-t border-[#EFE2E6] pt-4">
        <div className="flex items-center justify-between rounded-xl border border-[#EFE2E6] bg-[#FDF8F5] px-3 py-2 text-[11px] text-[#665260]">
          <span>Language</span>
          <span className="font-semibold text-[#34232E]">{voiceSettings.language}</span>
        </div>

        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#665260] transition hover:bg-[#FAF2F4] hover:text-[#34232E] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E7C6D2]"
        >
          <Home className="h-3.5 w-3.5 text-[#8B6FC9]" />
          <span>Home</span>
        </Link>

        <div className="flex items-center gap-2.5 border-t border-[#EFE2E6] px-1.5 pt-3">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#DFD5F2] bg-[#F4F0FA] text-[11px] font-semibold text-[#5B4296]">
            {(userProfile.displayName.trim() || 'Workspace')
              .replace(/^@/, '')
              .slice(0, 2)
              .toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-[#34232E]">
              {userProfile.displayName.trim() || 'Workspace Account'}
            </p>
            <p className="truncate text-[11px] text-[#8C7885]">{userProfile.handle}</p>
          </div>
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#FDF8F5] text-[#34232E]">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-[#EFE2E6] bg-white lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile / Tablet header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#EFE2E6] bg-white px-4 py-3 lg:hidden">
        <Link to="/dashboard" className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#D95F86] text-white">
            <AudioWaveform className="h-4 w-4" />
          </div>
          <span className="font-display text-sm font-bold tracking-tight text-[#34232E]">
            EmoSpeak
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="rounded-xl border border-[#EFE2E6] bg-[#FAF2F4] p-1.5 text-[#34232E] hover:bg-[#FCECF1] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E7C6D2]"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* Mobile / Tablet slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-[#34232E]/25"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-64 border-r border-[#EFE2E6] bg-white shadow-lg">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main content */}
      <main className="min-h-screen lg:pl-60">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">{children}</div>
      </main>
    </div>
  )
}
