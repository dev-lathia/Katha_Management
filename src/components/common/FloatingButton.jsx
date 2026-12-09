import React, { useState, useRef, useCallback } from 'react'

export default function FloatingButton({ onClick, icon: Icon, label }) {
  const [showTooltip, setShowTooltip] = useState(false)
  const pressTimerRef = useRef(null)

  const handlePointerDown = useCallback(() => {
    pressTimerRef.current = setTimeout(() => {
      if (label) setShowTooltip(true)
    }, 500)
  }, [label])

  const handlePointerUp = useCallback(() => {
    clearTimeout(pressTimerRef.current)
    // Hide tooltip after a short delay
    if (showTooltip) {
      setTimeout(() => setShowTooltip(false), 1500)
    }
  }, [showTooltip])

  const handlePointerCancel = useCallback(() => {
    clearTimeout(pressTimerRef.current)
    setShowTooltip(false)
  }, [])

  return (
    <div className="fixed bottom-24 right-4 z-40 flex flex-col items-end">
      {/* Tooltip */}
      {showTooltip && label && (
        <div className="mb-2 px-3 py-1.5 bg-gray-800 text-white text-xs font-medium rounded-lg shadow-lg whitespace-nowrap animate-fade-in">
          {label}
        </div>
      )}

      {/* FAB */}
      <button
        onClick={onClick}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onPointerLeave={handlePointerCancel}
        className="flex items-center justify-center w-14 h-14 rounded-full bg-amber-600 text-white shadow-lg hover:bg-amber-700 active:scale-90 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2"
        aria-label={label || 'Action button'}
      >
        {Icon && <Icon size={24} />}
      </button>
    </div>
  )
}
