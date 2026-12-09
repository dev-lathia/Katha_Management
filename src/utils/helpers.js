/**
 * Utility / helper functions used across the app.
 */

/**
 * Generate an array of day objects for the event.
 * @param {string} startDate - ISO date string (YYYY-MM-DD)
 * @param {number} totalDays - Number of event days (default 7)
 * @returns {{ dayNum: number, date: Date, label: string, shortLabel: string, isToday: boolean }[]}
 */
export function generateDays(startDate, totalDays = 7) {
  const parts = (startDate || '2026-11-10').split('-').map(Number)
  const start = new Date(parts[0], parts[1] - 1, parts[2])
  const today = new Date()

  return Array.from({ length: totalDays }, (_, i) => {
    const date = new Date(start)
    date.setDate(start.getDate() + i)
    const isToday =
      date.getFullYear() === today.getFullYear() &&
      date.getMonth() === today.getMonth() &&
      date.getDate() === today.getDate()

    return {
      dayNum: i + 1,
      date,
      label: date.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      }),
      shortLabel: `Day ${i + 1}`,
      isToday,
    }
  })
}

/**
 * Determine which event day (1..totalDays) should be selected initially.
 * If today is before the event, defaults to Day 1 (startDate).
 * If today is during the event, automatically returns today's event day number!
 * If after the event, returns the final day.
 *
 * @param {string} startDateStr - ISO string 'YYYY-MM-DD'
 * @param {number} totalDays - Total event duration
 * @returns {number} 1-indexed day number
 */
export function getInitialEventDay(startDateStr = '2026-11-10', totalDays = 7) {
  try {
    const today = new Date()
    const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()

    const parts = (startDateStr || '2026-11-10').split('-').map(Number)
    const startMidnight = new Date(parts[0], parts[1] - 1, parts[2]).getTime()

    const msPerDay = 24 * 60 * 60 * 1000
    const diffDays = Math.floor((todayMidnight - startMidnight) / msPerDay)

    if (diffDays >= 0 && diffDays < totalDays) {
      return diffDays + 1
    }
    if (diffDays >= totalDays) {
      return totalDays
    }
  } catch (err) {
    console.warn('Error in getInitialEventDay:', err)
  }
  return 1 // Default to Day 1 if before event
}

/**
 * Format a phone number for display.
 */
export function formatPhone(phone) {
  if (!phone) return ''
  const cleaned = phone.replace(/\D/g, '')
  if (cleaned.length === 10) {
    return `${cleaned.slice(0, 5)} ${cleaned.slice(5)}`
  }
  return phone
}

/**
 * Create a WhatsApp link for a phone number.
 */
export function whatsappLink(phone, message = '') {
  const cleaned = phone.replace(/\D/g, '')
  const num = cleaned.length === 10 ? `91${cleaned}` : cleaned
  const encoded = encodeURIComponent(message)
  return `https://wa.me/${num}${message ? `?text=${encoded}` : ''}`
}

/**
 * Create a tel: link for calling.
 */
export function telLink(phone) {
  const cleaned = phone.replace(/\D/g, '')
  return `tel:+91${cleaned}`
}

/**
 * Get occupancy color class based on percentage.
 */
export function getOccupancyColor(occupied, capacity) {
  if (capacity === 0) return 'bg-gray-300'
  const pct = occupied / capacity
  if (pct >= 1) return 'bg-green-500'
  if (pct >= 0.5) return 'bg-amber-400'
  if (pct > 0) return 'bg-orange-400'
  return 'bg-red-300'
}

/**
 * Get occupancy status text.
 */
export function getOccupancyStatus(occupied, capacity) {
  if (capacity === 0) return 'N/A'
  if (occupied >= capacity) return 'Full'
  if (occupied > 0) return 'Partial'
  return 'Empty'
}

/**
 * Get status badge color.
 */
export function getStatusBadgeColor(status) {
  switch (status) {
    case 'confirmed': return 'bg-green-100 text-green-800'
    case 'tentative': return 'bg-yellow-100 text-yellow-800'
    case 'cancelled': return 'bg-red-100 text-red-800'
    case 'checked_out': return 'bg-slate-100 text-slate-700'
    default: return 'bg-gray-100 text-gray-800'
  }
}

/**
 * Check if a guest is present on a given day.
 */
export function isGuestPresentOnDay(guest, dayNum) {
  return dayNum >= guest.arrivalDay && dayNum <= guest.departureDay
}

/**
 * Format room allocation info as a sharable text.
 */
export function formatAllocationText(room, guests, allocations, days) {
  let text = `🏠 Room ${room.number} (Capacity: ${room.capacity})\n`
  if (room.floor) text += `📍 ${room.floor}\n`
  text += `\n`

  days.forEach((day) => {
    const dayAllocations = allocations.filter(
      (a) => a.roomId === room.id && day.dayNum >= a.fromDay && day.dayNum <= a.toDay
    )
    const occupants = dayAllocations
      .map((a) => {
        const guest = guests.find((g) => g.id === a.guestId)
        if (!guest) return null
        const count =
          a.memberCount !== undefined && a.memberCount !== null ? Number(a.memberCount) : guest.memberCount
        const extra = Number(a.extraBeds || 0)
        return {
          name: guest.name,
          count,
          extra,
          splitLabel: a.splitLabel || '',
        }
      })
      .filter(Boolean)

    const totalPeople = occupants.reduce((sum, o) => sum + o.count, 0)
    text += `${day.label}: ${totalPeople}/${room.capacity} persons\n`
    occupants.forEach((o) => {
      const extraTxt = o.extra > 0 ? ` (+${o.extra} Extra Bed)` : ''
      const labelTxt = o.splitLabel ? ` [${o.splitLabel}]` : ''
      text += `  • ${o.name} (${o.count} beds${extraTxt}${labelTxt})\n`
    })
  })

  return text
}

/**
 * Copy text to clipboard.
 */
export async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Fallback for older browsers
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    try {
      document.execCommand('copy')
      return true
    } catch {
      return false
    } finally {
      document.body.removeChild(textarea)
    }
  }
}

/**
 * Share text using Native Web Share API (opens WhatsApp, Messages, etc. on mobile).
 * Falls back to clipboard copy if unsupported.
 * @param {{ title?: string, text: string }} options
 * @returns {Promise<'shared' | 'copied' | 'cancelled' | 'error'>}
 */
export async function shareText({ title = 'Shreemad Bhagwat Katha - SalangpurDham', text }) {
  if (navigator.share) {
    try {
      await navigator.share({
        title,
        text,
      })
      return 'shared'
    } catch (err) {
      if (err.name === 'AbortError') return 'cancelled'
      console.warn('Web Share failed, falling back to copy:', err)
    }
  }

  const ok = await copyToClipboard(text)
  return ok ? 'copied' : 'error'
}

/**
 * Open WhatsApp directly with prefilled text.
 */
export function openWhatsAppShare(text) {
  const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`
  window.open(url, '_blank')
}

/**
 * Generate a unique ID.
 */
export function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2)
}

/**
 * Debounce a function.
 */
export function debounce(fn, ms = 300) {
  let timer
  return (...args) => {
    clearTimeout(timer)
    timer = setTimeout(() => fn(...args), ms)
  }
}

/**
 * Parse a 12-hour or 24-hour time string into a 24-hour decimal number (0..23.99).
 * If a range string like '07:30 AM to 08:00 AM' is passed, returns the end hour.
 * Examples: '08:00 AM' -> 8, '01:30 PM' -> 13.5, '12:00 AM' -> 0, '12:00 PM' -> 12.
 * Returns null if not provided or unparseable.
 * @param {string} timeStr
 * @param {string|null} fallbackAmPm
 * @returns {number|null}
 */
export function parseTimeToHour(timeStr, fallbackAmPm = null) {
  if (!timeStr || typeof timeStr !== 'string') return null
  const cleaned = timeStr.trim().replace(/^[:\s]+/, '')
  const match = cleaned.match(/^(\d{1,2})(?::(\d{1,2}))?\s*(AM|PM)?$/i)
  if (!match) {
    const parts = cleaned.split(/\s*(?:to|-|–|થી)\s*/i)
    if (parts.length >= 2) {
      return parseTimeToHour(parts[parts.length - 1], fallbackAmPm)
    }
    return null
  }
  let h = parseInt(match[1], 10)
  const m = parseInt(match[2] || '0', 10)
  const ampm = (match[3] || fallbackAmPm || '').toUpperCase()
  if (ampm === 'PM' && h < 12) h += 12
  if (ampm === 'AM' && h === 12) h = 0
  return h + m / 60
}

/**
 * Parse a meal timing string (single time or time range) into { start, end } hours (0..24).
 * Examples:
 *   '07:30 AM to 08:00 AM' -> { start: 7.5, end: 8 }
 *   '7:30 to 8 am' -> { start: 7.5, end: 8 }
 *   '11:30 to 12:30' -> { start: 11.5, end: 12.5 }
 *   '6:30 to 7:30' (dinner) -> { start: 18.5, end: 19.5 }
 *   '08:00 AM' -> { start: 8, end: 8 }
 * @param {string} timeStr
 * @param {'breakfast'|'lunch'|'dinner'} mealType
 * @param {{start: number, end: number}} fallback
 * @returns {{start: number, end: number}}
 */
export function parseMealRange(timeStr, mealType = 'breakfast', fallback = { start: 8, end: 8 }) {
  if (!timeStr || typeof timeStr !== 'string') return fallback
  const cleaned = timeStr.trim()
  const parts = cleaned.split(/\s*(?:to|-|–|થી)\s*/i)
  if (parts.length >= 2) {
    const p1 = parts[0].trim().replace(/^[:\s]+/, '')
    const p2 = parts[1].trim().replace(/^[:\s]+/, '')
    const m2 = p2.match(/(am|pm)$/i)
    const m1 = p1.match(/(am|pm)$/i)
    let commonAmPm = null
    if (m2 && !m1) {
      commonAmPm = m2[1]
    } else if (!m1 && !m2) {
      if (mealType === 'breakfast') commonAmPm = 'AM'
      else if (mealType === 'dinner') commonAmPm = 'PM'
    }

    const h1 = parseTimeToHour(p1, mealType === 'lunch' && parseInt(p1, 10) === 11 ? 'AM' : commonAmPm)
    const h2 = parseTimeToHour(p2, mealType === 'lunch' && parseInt(p2, 10) >= 12 ? 'PM' : commonAmPm)

    return {
      start: h1 !== null ? h1 : fallback.start,
      end: h2 !== null ? h2 : fallback.end,
    }
  }

  const single = parseTimeToHour(cleaned)
  if (single !== null) {
    return { start: single, end: single }
  }
  return fallback
}

/**
 * Format floor name cleanly for mobile chips and badges.
 * 'Ground Floor' -> 'G Floor', '1st Floor' -> '1st Floor', '2nd Floor' -> '2nd Floor', etc.
 */
export function formatFloor(floorStr) {
  if (!floorStr) return ''
  const s = String(floorStr).trim()
  if (/ground\s*floor|^ground$|^g\s*floor$|^g$/i.test(s)) return 'G Floor'
  if (/1st\s*floor|^1st$|^first\s*floor$|^first$/i.test(s)) return '1st Floor'
  if (/2nd\s*floor|^2nd$|^second\s*floor$|^second$/i.test(s)) return '2nd Floor'
  if (/3rd\s*floor|^3rd$|^third\s*floor$|^third$/i.test(s)) return '3rd Floor'
  if (/4th\s*floor|^4th$|^fourth\s*floor$|^fourth$/i.test(s)) return '4th Floor'
  return s
}

/**
 * Automatically infer floor name from a room number string.
 * e.g., '101' -> '1st Floor', 'A 248' -> '2nd Floor', '52' -> 'Ground Floor'.
 */
export function inferFloorFromRoom(roomNum) {
  if (!roomNum) return 'Ground Floor'
  const digits = String(roomNum).replace(/\D/g, '')
  if (!digits) return 'Ground Floor'
  const n = parseInt(digits, 10)
  if (n < 100) return 'Ground Floor'
  const hundred = Math.floor(n / 100)
  if (hundred === 1) return '1st Floor'
  if (hundred === 2) return '2nd Floor'
  if (hundred === 3) return '3rd Floor'
  if (hundred === 4) return '4th Floor'
  if (hundred === 5) return '5th Floor'
  return `${hundred}th Floor`
}

/**
 * Normalizes a room identifier for robust matching across formats:
 * e.g., 'A 250' -> 'a250', 'A-250' -> 'a250', '250' -> '250'
 */
export function normalizeRoomNumber(val) {
  if (val === null || val === undefined) return ''
  return String(val).toLowerCase().replace(/[^a-z0-9]/g, '').trim()
}

/**
 * Parses an organizer's roomNumbers string into a list of matched tokens:
 * Supports 'A 253, A 250', '101, 102', 'A-248', 'A 250 - A 252', etc.
 */
export function parseOrganizerRoomTokens(roomNumbersStr) {
  if (!roomNumbersStr) return []
  const rawParts = String(roomNumbersStr)
    .split(/[,;\/\+\n]|(?:\band\b)/i)
    .map((s) => s.trim())
    .filter(Boolean)

  const tokens = new Set()
  rawParts.forEach((part) => {
    tokens.add(part)
    tokens.add(part.toLowerCase())
    const compact = normalizeRoomNumber(part)
    if (compact) tokens.add(compact)
    const digits = part.replace(/\D/g, '')
    if (digits) tokens.add(digits)
  })
  return Array.from(tokens)
}

/**
 * Checks if a room number matches an organizer's room specification.
 */
export function isRoomMatchingOrganizer(roomNum, orgRoomNumbersStr) {
  if (!roomNum || !orgRoomNumbersStr) return false
  const tokens = parseOrganizerRoomTokens(orgRoomNumbersStr)
  const targetStr = String(roomNum).trim()
  const targetCompact = normalizeRoomNumber(roomNum)
  const targetDigits = String(roomNum).replace(/\D/g, '')

  return (
    tokens.includes(targetStr) ||
    tokens.includes(targetStr.toLowerCase()) ||
    (Boolean(targetCompact) && tokens.includes(targetCompact)) ||
    (Boolean(targetDigits) && tokens.includes(targetDigits))
  )
}

