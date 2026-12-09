import React, { useState } from 'react'
import { Clock, X, Check } from 'lucide-react'
import useScrollLock from '../../hooks/useScrollLock'

const TIME_CATEGORIES = [
  {
    title: '🌅 Morning',
    times: ['06:00 AM', '07:00 AM', '08:00 AM', '09:00 AM', '10:00 AM', '11:00 AM'],
  },
  {
    title: '🌞 Afternoon',
    times: ['12:00 PM', '01:00 PM', '02:00 PM', '03:00 PM', '04:00 PM', '05:00 PM'],
  },
  {
    title: '🌙 Evening & Night',
    times: ['06:00 PM', '07:00 PM', '08:00 PM', '09:00 PM', '10:00 PM', '11:00 PM'],
  },
]

export default function HourPicker({ label, value, onChange, placeholder = 'Select Hour (Optional)' }) {
  const [isOpen, setIsOpen] = useState(false)
  useScrollLock(isOpen)

  const handleSelect = (timeStr) => {
    onChange(timeStr)
    setIsOpen(false)
  }

  const handleClear = (e) => {
    e.stopPropagation()
    onChange('')
  }

  return (
    <div className="relative">
      {label && (
        <label className="block text-xs font-bold text-gray-700 mb-1">
          {label} <span className="text-[10px] font-normal text-gray-400">(Optional)</span>
        </label>
      )}

      {/* Trigger Button */}
      <div
        onClick={() => setIsOpen(true)}
        className={`w-full px-3 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between cursor-pointer transition-all ${
          value
            ? 'bg-amber-50/70 border-amber-300 text-amber-900 shadow-2xs'
            : 'bg-gray-50 border-gray-200 text-gray-500 hover:bg-gray-100'
        }`}
      >
        <div className="flex items-center gap-2 truncate">
          <Clock size={14} className={value ? 'text-amber-600' : 'text-gray-400'} />
          <span className="truncate">{value || placeholder}</span>
        </div>

        {value && (
          <button
            type="button"
            onClick={handleClear}
            className="p-1 text-gray-400 hover:text-gray-600 rounded-full hover:bg-amber-100/50"
            title="Clear time"
          >
            <X size={12} />
          </button>
        )}
      </div>

      {/* Interactive Hour Picker Modal Sheet */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-2xs flex items-center justify-center p-4"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-4 py-3 bg-gradient-to-r from-amber-600 to-amber-700 text-white flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-bold text-xs">
                <Clock size={15} />
                <span>{label || 'Select Approximate Time'}</span>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1 rounded-full text-white/80 hover:text-white hover:bg-white/10"
              >
                <X size={16} />
              </button>
            </div>

            {/* Time Grid */}
            <div className="p-4 space-y-3 max-h-[65vh] overflow-y-auto">
              {TIME_CATEGORIES.map((cat) => (
                <div key={cat.title} className="space-y-1.5">
                  <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                    {cat.title}
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {cat.times.map((timeStr) => {
                      const isSelected = value === timeStr
                      return (
                        <button
                          key={timeStr}
                          type="button"
                          onClick={() => handleSelect(timeStr)}
                          className={`py-2 px-1 text-xs font-bold rounded-xl border text-center transition-all active:scale-95 flex items-center justify-center gap-1 ${
                            isSelected
                              ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                              : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-amber-50 hover:border-amber-300'
                          }`}
                        >
                          {isSelected && <Check size={11} />}
                          <span>{timeStr}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Footer with Unspecified button */}
            <div className="p-3 bg-gray-50 border-t border-gray-100 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handleSelect('')}
                className="text-xs text-gray-500 hover:text-gray-700 font-semibold px-2 py-1"
              >
                Clear / Not Specified
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-xs"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
