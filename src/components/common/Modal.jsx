import React, { useEffect, useRef, useCallback } from 'react'
import { X } from 'lucide-react'
import useScrollLock from '../../hooks/useScrollLock'

const sizeClasses = {
  default: 'md:max-w-md',
  large: 'md:max-w-lg',
  full: 'md:max-w-2xl',
}

export default function Modal({ isOpen, onClose, title, children, size = 'default' }) {
  const overlayRef = useRef(null)
  const contentRef = useRef(null)
  const previousFocusRef = useRef(null)

  // Bulletproof lock on body scroll
  useScrollLock(isOpen)

  // Focus management (never steal focus from inputs/textareas)
  useEffect(() => {
    if (isOpen) {
      previousFocusRef.current = document.activeElement
      const timer = setTimeout(() => {
        const active = document.activeElement
        const tag = active?.tagName?.toUpperCase()
        const isEditing =
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          active?.isContentEditable === true
        const alreadyInside = contentRef.current?.contains(active)
        if (!isEditing && !alreadyInside) {
          contentRef.current?.focus({ preventScroll: true })
        }
      }, 100)
      return () => clearTimeout(timer)
    } else {
      const prev = previousFocusRef.current
      const prevTag = prev?.tagName?.toUpperCase()
      if (prev && prevTag !== 'INPUT' && prevTag !== 'TEXTAREA' && prevTag !== 'SELECT') {
        prev.focus?.({ preventScroll: true })
      }
    }
  }, [isOpen])

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  // Trap focus inside modal
  const handleKeyDown = useCallback(
    (e) => {
      if (e.key !== 'Tab') return
      const focusable = contentRef.current?.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
      if (!focusable || focusable.length === 0) return

      const first = focusable[0]
      const last = focusable[focusable.length - 1]

      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault()
          last.focus()
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    },
    []
  )

  // Handle backdrop click
  const handleOverlayClick = (e) => {
    if (e.target === overlayRef.current) {
      onClose()
    }
  }

  if (!isOpen) return null

  return (
    <div
      ref={overlayRef}
      onClick={handleOverlayClick}
      className="modal-backdrop fixed inset-0 z-50 flex items-end md:items-center md:justify-center bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        ref={contentRef}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className={`modal-content relative w-full bg-white rounded-t-2xl md:rounded-2xl max-h-[85vh] flex flex-col outline-none ${sizeClasses[size]}`}
      >
        {/* Drag handle (mobile only) */}
        <div className="flex justify-center pt-3 md:hidden">
          <div className="w-10 h-1 bg-gray-300 rounded-full" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-4 pt-3 pb-2 md:pt-4">
          <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
          <button
            onClick={onClose}
            className="flex items-center justify-center w-8 h-8 rounded-full hover:bg-gray-100 transition-all duration-200 text-gray-400 hover:text-gray-600"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto px-4 pb-6 scroll-smooth scrollbar-hide">
          {children}
        </div>
      </div>
    </div>
  )
}
