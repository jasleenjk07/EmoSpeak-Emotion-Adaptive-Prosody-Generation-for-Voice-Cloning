import type { ReactNode } from 'react'

interface GlassCardProps {
  children: ReactNode
  className?: string
  hover?: boolean
}

export function GlassCard({ children, className = '', hover = false }: GlassCardProps) {
  return (
    <div
      className={`soft-card rounded-2xl p-5 ${
        hover ? 'transition-colors duration-150 hover:border-[#DFB8C7]' : ''
      } ${className}`}
    >
      {children}
    </div>
  )
}
