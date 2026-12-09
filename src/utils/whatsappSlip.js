import { whatsappLink, formatPhone } from './helpers'

export const DEFAULT_WHATSAPP_SLIP_TEMPLATE = `જય શ્રી સ્વામિનારાયણ {guestName}!
શ્રીમદ્ ભાગવત કથા - સાળંગપુરમાં આપનું હાર્દિક સ્વાગત છે.

🏠 {roomDetails}
👥 કુલ સભ્યો: {members} વ્યક્તિ
📅 રોકાણ: {stayDates}
🍽️ ભોજન સમય: સવારે નાસ્તો {breakfastTime} | બપોરે {lunchTime} | સાંજે {dinnerTime}

📞 આયોજક સંપર્ક:
* અશોક લાઠિયા: 9825195907
* ધવલ લાઠિયા: 8866345543`

/**
 * Format intelligent allocated rooms breakdown for single or multi-room split.
 * Strictly uses `+1` without writing the words "extra bed" or "mattress".
 * Bifurcation/split tags (e.g. ladies/gents) are excluded from the guest message to avoid misunderstanding.
 * Uses `*` bullets matching WhatsApp bold bullet format.
 */
export function formatAllocatedRoomsDetails(roomsList) {
  if (!roomsList || roomsList.length === 0) {
    return {
      isSplit: false,
      roomDetails: 'ફાળવેલ રૂમ:\n* રૂમ ફાળવણી બાકી છે',
      roomNumberStr: 'Pending',
      floorStr: '',
    }
  }

  const lines = roomsList.map((r) => {
    const floorStr = r.floor ? `(${r.floor})` : ''
    const regular = r.regularCount !== undefined ? r.regularCount : (r.memberCount - (r.extraBeds || 0))
    const countStr =
      r.extraBeds > 0
        ? `${regular}+${r.extraBeds} વ્યક્તિ`
        : `${r.memberCount} વ્યક્તિ`
    return `* રૂમ ${r.roomNumber} ${floorStr}: ${countStr}`.replace(/\s+/g, ' ')
  })

  return {
    isSplit: roomsList.length > 1,
    roomDetails: `ફાળવેલ રૂમ:\n${lines.join('\n')}`,
    roomNumberStr: roomsList.map((r) => r.roomNumber).join(', '),
    floorStr: roomsList[0]?.floor ? `(${roomsList[0].floor})` : '',
  }
}

/**
 * Format the WhatsApp room slip with placeholders.
 */
export function formatWhatsAppSlip({
  template,
  guest,
  room,
  allocSummary,
  days = [],
  config = {},
  coordinatorName = '',
}) {
  const tmpl = template || config.whatsappSlipTemplate || DEFAULT_WHATSAPP_SLIP_TEMPLATE

  // Extract rooms list
  let roomsList = []
  if (allocSummary?.rooms?.length > 0) {
    roomsList = allocSummary.rooms
  } else if (room) {
    roomsList = [
      {
        roomNumber: room.number,
        floor: room.floor || '',
        memberCount: guest.memberCount || 1,
        extraBeds: 0,
        regularCount: guest.memberCount || 1,
      },
    ]
  }

  const roomInfo = formatAllocatedRoomsDetails(roomsList)

  // Format dates cleanly (e.g. "10 Nov થી 14 Nov") instead of just "Day 1 થી Day 5"
  const arrDayObj = Array.isArray(days) ? days.find((d) => d.dayNum === guest.arrivalDay) : null
  const depDayObj = Array.isArray(days) ? days.find((d) => d.dayNum === guest.departureDay) : null

  const formatDateDisplay = (dayObj, fallbackDayNum) => {
    if (!dayObj?.date) return `Day ${fallbackDayNum}`
    const d = new Date(dayObj.date)
    if (isNaN(d.getTime())) return dayObj.shortLabel || `Day ${fallbackDayNum}`
    const dayOfMonth = d.getDate()
    const month = d.toLocaleDateString('en-IN', { month: 'short' })
    return `${dayOfMonth} ${month}`
  }

  const arrDateStr = formatDateDisplay(arrDayObj, guest.arrivalDay)
  const depDateStr = formatDateDisplay(depDayObj, guest.departureDay)
  const stayDatesStr =
    guest.arrivalDay === guest.departureDay
      ? arrDateStr
      : `${arrDateStr} થી ${depDateStr}`

  // Hardcoded Ayojak Sampark (both in Gujarati)
  const hardcodedAyojakContacts = `\n* અશોક લાઠિયા: 9825195907\n* ધવલ લાઠિયા: 8866345543`

  const replacements = {
    '{guestName}': guest.name || 'અતિથિ',
    '{headOfGroup}': guest.headOfGroup || guest.name || '',
    '{roomDetails}': roomInfo.roomDetails,
    '{roomNumber}': roomInfo.roomNumberStr,
    '{floor}': roomInfo.floorStr,
    '{members}': guest.memberCount || 1,
    '{stayDates}': stayDatesStr,
    '{kathaTitle}': config.name || 'શ્રીમદ્ ભાગવત કથા',
    '{venue}': config.venue || 'સાળંગપુરધામ',
    '{coordinatorContact}': hardcodedAyojakContacts,
    '{coordinatorName}': 'અશોક લાઠિયા / ધવલ લાઠિયા',
    '{coordinatorPhone}': '9825195907 / 8866345543',
    '{breakfastTime}': config.breakfastTime || '07:00 થી 08:00 AM',
    '{lunchTime}': config.lunchTime || '11:30 થી 12:30 PM',
    '{dinnerTime}': config.dinnerTime || '06:30 થી 07:30 PM',
  }

  let text = tmpl
  // Normalize old greetings and single coordinator lines if stored in config
  if (text.includes('જય શ્રી કૃષ્ણ')) {
    text = text.replace(/જય શ્રી કૃષ્ણ/g, 'જય શ્રી સ્વામિનારાયણ')
  }

  // Normalize old phone numbers or bullets if still stored in custom template
  if (text.includes('81408') || text.includes('80008')) {
    text = text
      .replace(/[•*]?\s*અશોક લાઠિયા:\s*81408\s*44555/g, '* અશોક લાઠિયા: 9825195907')
      .replace(/[•*]?\s*ધવલ લાઠિયા:\s*80008\s*44555/g, '* ધવલ લાઠિયા: 8866345543')
  }

  // Normalize meal wording if template had old "નાસ્તો ... | વાળુ ..."
  if (text.includes('વાળુ') || text.includes('નાસ્તો {breakfastTime}')) {
    text = text.replace(
      /🍽️ ભોજન સમય:.*વાળુ\s*\{dinnerTime\}/g,
      '🍽️ ભોજન સમય: સવારે નાસ્તો {breakfastTime} | બપોરે {lunchTime} | સાંજે {dinnerTime}'
    )
  }

  Object.entries(replacements).forEach(([key, val]) => {
    text = text.replaceAll(key, String(val))
  })

  // Prevent duplicate "ફાળવેલ રૂમ:" heading if template already had it before {roomDetails}
  text = text.replace(/🏠\s*ફાળવેલ રૂમ:\s*\n\s*ફાળવેલ રૂમ:/g, '🏠 ફાળવેલ રૂમ:')

  // Clean up any double spaces or empty floor brackets
  text = text.replace(/  +/g, ' ').replace(/\(\s*\)/g, '')

  return text
}

/**
 * Open WhatsApp directly for a guest with the formatted slip.
 */
export function openGuestWhatsAppSlip({
  guest,
  room,
  allocSummary,
  days,
  config,
  coordinatorName,
}) {
  const message = formatWhatsAppSlip({
    template: config?.whatsappSlipTemplate,
    guest,
    room,
    allocSummary,
    days,
    config,
    coordinatorName,
  })

  if (guest.phone) {
    const url = whatsappLink(guest.phone, message)
    window.open(url, '_blank', 'noopener,noreferrer')
  } else {
    // If no phone, open general WhatsApp share
    const encoded = encodeURIComponent(message)
    window.open(`https://api.whatsapp.com/send?text=${encoded}`, '_blank', 'noopener,noreferrer')
  }
}
