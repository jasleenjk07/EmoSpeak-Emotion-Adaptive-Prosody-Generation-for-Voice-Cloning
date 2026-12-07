import { EMOTION_META } from '../../services/mockData'
import type { EmotionCategory } from '../../types/emogen'

interface EmotionBadgeProps {
  emotion: EmotionCategory
  confidence?: number
  isSimulated?: boolean
  size?: 'sm' | 'md'
}

export function EmotionBadge({
  emotion,
  confidence,
  isSimulated = false,
  size = 'sm',
}: EmotionBadgeProps) {
  const meta = EMOTION_META[emotion]
  const sizeClass = size === 'md' ? 'px-3 py-1 text-xs' : 'px-2.5 py-0.5 text-[11px]'

  return (
    <span
      data-simulated={isSimulated ? 'true' : undefined}
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium tabular-nums ${meta.bgClass} ${meta.borderClass} ${meta.color} ${sizeClass}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      <span>{emotion}</span>
      {confidence !== undefined && (
        <span className="font-mono text-[10px] opacity-80">
          {Math.round(confidence * 100)}%
        </span>
      )}
    </span>
  )
}
