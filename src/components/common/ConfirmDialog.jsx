import React from 'react'
import { AlertTriangle } from 'lucide-react'
import Modal from './Modal'

const colorClasses = {
  red: 'bg-red-600 hover:bg-red-700 focus:ring-red-500',
  amber: 'bg-amber-600 hover:bg-amber-700 focus:ring-amber-500',
  blue: 'bg-blue-600 hover:bg-blue-700 focus:ring-blue-500',
}

export default function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title = 'Are you sure?',
  message,
  confirmText = 'Delete',
  confirmColor = 'red',
}) {
  const handleConfirm = () => {
    onConfirm()
    onClose()
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="default">
      <div className="flex flex-col items-center text-center pt-2 pb-2">
        {/* Warning icon */}
        <div className="flex items-center justify-center w-14 h-14 rounded-full bg-red-50 mb-4">
          <AlertTriangle size={28} className="text-red-500" />
        </div>

        {/* Message */}
        <p className="text-gray-600 text-sm leading-relaxed mb-6 max-w-xs">
          {message}
        </p>

        {/* Action buttons */}
        <div className="flex w-full gap-3">
          <button
            onClick={onClose}
            className="flex-1 h-11 rounded-xl border border-gray-300 text-gray-700 font-medium text-sm hover:bg-gray-50 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-gray-300"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            className={`flex-1 h-11 rounded-xl text-white font-medium text-sm transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 ${colorClasses[confirmColor] || colorClasses.red}`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </Modal>
  )
}
