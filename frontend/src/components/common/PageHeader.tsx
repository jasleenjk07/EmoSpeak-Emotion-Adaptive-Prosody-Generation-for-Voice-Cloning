import type { ReactNode } from 'react'
import { DemoBadge } from './DemoBadge'

interface PageHeaderProps {
  title: string
  subtitle: string
  demoLabel?: string
  actions?: ReactNode
}

export function PageHeader({ title, subtitle, demoLabel, actions }: PageHeaderProps) {
  return (
    <div className="mb-5 flex flex-col gap-3 border-b border-[#EFE2E6] pb-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#34232E] sm:text-[26px]">
            {title}
          </h1>
          {demoLabel && <DemoBadge label={demoLabel} />}
        </div>
        <p className="mt-1 text-sm text-[#665260]">{subtitle}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  )
}
