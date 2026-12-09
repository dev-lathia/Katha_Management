import React, { useState, useRef, useEffect } from 'react'
import { Phone, MessageCircle, Copy, Check, ExternalLink, X } from 'lucide-react'
import { playTap, playSuccess } from '../../utils/audio'

export function getCleanIndianPhone(phone) {
  if (!phone) return ''
  const digits = String(phone).replace(/\D/g, '')
  if (digits.length === 10) return `91${digits}`
  if (digits.length === 12 && digits.startsWith('91')) return digits
  return digits
}

export function getTelLink(phone) {
  const clean = getCleanIndianPhone(phone)
  return clean ? `tel:+${clean}` : `tel:${phone}`
}

export function getWhatsAppLink(phone, message = 'Jay Swaminarayan') {
  const clean = getCleanIndianPhone(phone)
  const encoded = encodeURIComponent(message)
  return clean ? `https://wa.me/${clean}?text=${encoded}` : '#'
}

/**
 * Interactive Contact Button:
 * - Shows phone number with quick phone & WhatsApp triggers
 * - Clicking opens a sleek action menu offering:
 *    1. Phone Call (Primary default)
 *    2. WhatsApp Chat
 *    3. Copy Number
 */
export default function ContactButton({
  phone,
  name = 'Guest',
  className = '',
  size = 'sm', // 'xs' | 'sm'
}) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    function handleClickOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setOpen(false)
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleClickOutside)
      document.addEventListener('touchstart', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('touchstart', handleClickOutside)
    }
  }, [open])

  if (!phone) return null

  const cleanPhone = getCleanIndianPhone(phone)
  const telHref = getTelLink(phone)
  const waHref = getWhatsAppLink(phone, `Jay Swaminarayan ${name ? name : ''}`)

  const handleCopy = (e) => {
    e.stopPropagation()
    e.preventDefault()
    try {
      navigator.clipboard.writeText(phone)
      setCopied(true)
      playSuccess()
      setTimeout(() => setCopied(false), 1800)
    } catch {}
  }

  const handleToggle = (e) => {
    e.stopPropagation()
    e.preventDefault()
    playTap()
    setOpen((prev) => !prev)
  }

  return (
    <div
      ref={menuRef}
      className={`relative inline-flex items-center gap-1 ${className}`}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Primary Phone Button */}
      <button
        type="button"
        onClick={handleToggle}
        className={`inline-flex items-center gap-1 font-semibold rounded-lg transition-all ${
          size === 'xs'
            ? 'text-[11px] px-1.5 py-0.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200/80'
            : 'text-xs px-2 py-0.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200'
        }`}
        title="Contact Options: Phone Call or WhatsApp"
      >
        <Phone size={size === 'xs' ? 11 : 12} className="text-amber-700 shrink-0" />
        <span className="font-mono">{phone}</span>
      </button>

      {/* Direct 1-Tap WhatsApp Icon Button */}
      <a
        href={waHref}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => {
          e.stopPropagation()
          playTap()
        }}
        className="p-1 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 hover:text-emerald-800 border border-emerald-200 transition-colors"
        title="Open WhatsApp Chat directly"
      >
        <MessageCircle size={size === 'xs' ? 12 : 13} />
      </a>

      {/* Action Popup Menu */}
      {open && (
        <div className="absolute left-0 top-full mt-1.5 z-40 w-52 max-w-[calc(100vw-2.5rem)] bg-white rounded-xl shadow-xl border border-gray-200 p-1.5 space-y-1 animate-fade-in text-xs font-medium">
          <div className="px-2 py-1 text-[10px] uppercase font-bold text-gray-400 tracking-wider flex items-center justify-between border-b border-gray-100 pb-1">
            <span>Contact {name ? name.split(' ')[0] : 'Guest'}</span>
            <button
              onClick={() => setOpen(false)}
              className="text-gray-400 hover:text-gray-600"
            >
              <X size={12} />
            </button>
          </div>

          {/* 1. Primary Phone Call (tel:) */}
          <a
            href={telHref}
            onClick={() => {
              playTap()
              setOpen(false)
            }}
            className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold transition-colors"
          >
            <div className="w-6 h-6 rounded-md bg-amber-600 text-white flex items-center justify-center shrink-0">
              <Phone size={13} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs">Phone Call (Default)</div>
              <div className="text-[10px] text-amber-700 font-mono truncate">{phone}</div>
            </div>
          </a>

          {/* 2. Direct WhatsApp */}
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              playTap()
              setOpen(false)
            }}
            className="flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-emerald-50 text-emerald-950 font-bold transition-colors"
          >
            <div className="w-6 h-6 rounded-md bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <MessageCircle size={13} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs">Chat on WhatsApp</div>
              <div className="text-[10px] text-emerald-700 font-normal">Direct message without saving</div>
            </div>
            <ExternalLink size={12} className="text-emerald-500 shrink-0" />
          </a>

          {/* 3. Copy Phone Number */}
          <button
            type="button"
            onClick={handleCopy}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-gray-100 text-gray-700 transition-colors text-left"
          >
            <div className="w-6 h-6 rounded-md bg-gray-100 text-gray-600 flex items-center justify-center shrink-0">
              {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
            </div>
            <span className="text-[11px]">{copied ? 'Copied to Clipboard!' : 'Copy Phone Number'}</span>
          </button>
        </div>
      )}
    </div>
  )
}
