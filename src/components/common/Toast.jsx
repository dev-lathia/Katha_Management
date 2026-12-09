import React, { useState, useEffect } from 'react'
import { CheckCircle, XCircle, Info } from 'lucide-react'

const typeConfig = {
  success: {
    bg: 'bg-green-600',
    icon: CheckCircle,
  },
  error: {
    bg: 'bg-red-600',
    icon: XCircle,
  },
  info: {
    bg: 'bg-blue-600',
    icon: Info,
  },
}

export default function Toast({ toast }) {
  const [visible, setVisible] = useState(false)
  const [exiting, setExiting] = useState(false)

  useEffect(() => {
    if (toast) {
      setExiting(false)
      setVisible(true)

      const dismissTimer = setTimeout(() => {
        setExiting(true)
      }, 2700)

      const hideTimer = setTimeout(() => {
        setVisible(false)
        setExiting(false)
      }, 3000)

      return () => {
        clearTimeout(dismissTimer)
        clearTimeout(hideTimer)
      }
    } else {
      setVisible(false)
      setExiting(false)
    }
  }, [toast])

  if (!visible || !toast) return null

  const config = typeConfig[toast.type] || typeConfig.info
  const Icon = config.icon

  return (
    <div className="fixed bottom-24 left-4 right-4 z-[60] flex justify-center pointer-events-none">
      <div
        className={`${exiting ? 'toast-exit' : 'toast-enter'} ${config.bg} text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-3 max-w-sm w-full pointer-events-auto`}
        role="alert"
      >
        <Icon size={20} className="flex-shrink-0" />
        <span className="text-sm font-medium">{toast.message}</span>
      </div>
    </div>
  )
}
