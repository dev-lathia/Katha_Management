import React, { useRef, useEffect } from 'react'

export default function DaySelector({ days, selectedDay, onSelectDay }) {
  const scrollRef = useRef(null)
  const selectedRef = useRef(null)

  // Auto-scroll to selected day
  useEffect(() => {
    if (selectedRef.current && scrollRef.current) {
      const container = scrollRef.current
      const element = selectedRef.current
      const containerRect = container.getBoundingClientRect()
      const elementRect = element.getBoundingClientRect()

      // Center the selected element in the scroll container
      const scrollLeft =
        element.offsetLeft -
        container.offsetLeft -
        containerRect.width / 2 +
        elementRect.width / 2

      container.scrollTo({ left: scrollLeft, behavior: 'smooth' })
    }
  }, [selectedDay])

  return (
    <div
      ref={scrollRef}
      style={{ touchAction: 'pan-x' }}
      className="flex gap-2 overflow-x-auto scrollbar-hide py-1 px-0.5 scroll-smooth overscroll-x-contain"
    >
      {days.map((day) => {
        const isSelected = day.dayNum === selectedDay
        return (
          <button
            key={day.dayNum}
            ref={isSelected ? selectedRef : null}
            onClick={() => onSelectDay(day.dayNum)}
            className={`flex-shrink-0 relative flex flex-col items-center px-4 py-2 rounded-xl transition-all duration-200 min-w-[80px] ${
              isSelected
                ? 'bg-amber-600 text-white shadow-sm ring-2 ring-amber-600/30'
                : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
            }`}
          >
            {day.isToday && (
              <span
                className={`text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.2 rounded-full mb-0.5 ${
                  isSelected
                    ? 'bg-amber-700 text-amber-100'
                    : 'bg-amber-100 text-amber-700'
                }`}
              >
                Today
              </span>
            )}
            <span className={`text-sm font-bold ${isSelected ? 'text-white' : 'text-gray-800'}`}>
              {day.shortLabel}
            </span>
            <span className={`text-[10px] mt-0.5 font-medium ${isSelected ? 'text-amber-100' : 'text-gray-500'}`}>
              {day.label}
            </span>
          </button>
        )
      })}
    </div>
  )
}
