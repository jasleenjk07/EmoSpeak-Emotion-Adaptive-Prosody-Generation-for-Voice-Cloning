import { Loader2 } from 'lucide-react'

interface LoadingStateProps {
  label?: string
  className?: string
}

export function LoadingState({ label = 'Loading...', className = '' }: LoadingStateProps) {
  return (
    <div className={`flex flex-col items-center justify-center gap-2.5 py-10 text-[#8C7885] ${className}`}>
      <Loader2 className="h-5 w-5 animate-spin text-[#D95F86]" />
      <p className="text-xs font-medium tracking-wide">{label}</p>
    </div>
  )
}
