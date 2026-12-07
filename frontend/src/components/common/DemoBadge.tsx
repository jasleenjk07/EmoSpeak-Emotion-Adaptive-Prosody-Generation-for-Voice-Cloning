import { Info } from 'lucide-react'

interface DemoBadgeProps {
  label?: string
  tooltip?: string
  className?: string
}

export function DemoBadge({
  label = 'Demo',
  tooltip,
  className = '',
}: DemoBadgeProps) {
  return (
    <span
      title={tooltip}
      className={`inline-flex items-center gap-1 rounded-full border border-[#E6D9DF] bg-[#FAF4F6] px-2 py-0.5 text-[10px] font-medium text-[#7A6271] ${className}`}
    >
      <span>{label}</span>
      {tooltip && <Info className="h-3 w-3 shrink-0 text-[#9B8291]" aria-hidden="true" />}
    </span>
  )
}

interface DemoBannerProps {
  title: string
  description: string
  className?: string
}

export function DemoBanner({ title, description, className = '' }: DemoBannerProps) {
  return (
    <div
      className={`flex items-start gap-2.5 rounded-2xl border border-[#E7DCF5] bg-[#F7F4FC] px-4 py-3 text-xs text-[#594769] shadow-[0_2px_8px_rgba(139,111,201,0.05)] ${className}`}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#8B6FC9]" aria-hidden="true" />
      <div className="leading-relaxed">
        <span className="font-semibold text-[#34232E]">{title}: </span>
        <span>{description}</span>
      </div>
    </div>
  )
}
