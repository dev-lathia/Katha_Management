import React from 'react'

function getBarColor(occupied, capacity) {
  if (capacity === 0) return 'bg-gray-300'
  const pct = occupied / capacity
  if (pct >= 1) return 'bg-green-500'
  if (pct > 0) return 'bg-amber-400'
  return 'bg-red-300'
}

export default function CapacityBar({
  occupied,
  capacity,
  showLabel = true,
  size = 'default',
}) {
  const pct = capacity > 0 ? Math.min((occupied / capacity) * 100, 100) : 0
  const barHeight = size === 'small' ? 'h-1.5' : 'h-2.5'
  const color = getBarColor(occupied, capacity)

  return (
    <div className="flex items-center gap-2 w-full">
      {/* Bar track */}
      <div className={`flex-1 ${barHeight} rounded-full bg-gray-200 overflow-hidden`}>
        <div
          className={`${barHeight} rounded-full capacity-bar-fill ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Label */}
      {showLabel && (
        <span className={`font-medium text-gray-600 whitespace-nowrap ${size === 'small' ? 'text-xs' : 'text-xs'}`}>
          {occupied}/{capacity}
        </span>
      )}
    </div>
  )
}
