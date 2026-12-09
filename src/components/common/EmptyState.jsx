import React from 'react'

export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
      {/* Icon */}
      {Icon && (
        <div className="flex items-center justify-center w-16 h-16 rounded-full bg-gray-100 mb-4">
          <Icon size={28} className="text-gray-400" />
        </div>
      )}

      {/* Title */}
      <h3 className="text-base font-semibold text-gray-800 mb-1">{title}</h3>

      {/* Description */}
      {description && (
        <p className="text-sm text-gray-500 max-w-xs leading-relaxed mb-4">
          {description}
        </p>
      )}

      {/* Optional action button */}
      {action && (
        <button
          onClick={action.onClick}
          className="h-10 px-5 rounded-xl bg-amber-600 text-white text-sm font-medium hover:bg-amber-700 transition-all duration-200 active:scale-95 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2"
        >
          {action.label}
        </button>
      )}
    </div>
  )
}
