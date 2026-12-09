/**
 * Day-wise room availability.
 *
 * A room counts on a day only when:
 *  - the day is on/after the day the room was added (`fromDay`), and
 *  - the room is not blocked on that day (`blocked` + `blockedFromDay`).
 *
 * Rooms saved before this feature have no `fromDay`; for those it is worked out
 * from `createdAt` (rooms created before the event starts count from Day 1).
 * Blocking never deletes anything: the room, its details and its allocations stay.
 */

let eventStartDate = '2026-11-10'

/** Called by App whenever the event start date (config) is known. */
export function setRoomEventStart(startDate) {
  if (startDate) eventStartDate = startDate
}

function toDate(v) {
  if (!v) return null
  if (typeof v.toDate === 'function') return v.toDate()
  if (typeof v.seconds === 'number') return new Date(v.seconds * 1000)
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? null : d
}

/** Event day number (1-based) for a calendar date; dates before the event give <= 0. */
export function eventDayForDate(date) {
  const [y, m, d] = String(eventStartDate).split('-').map(Number)
  const start = new Date(y, (m || 1) - 1, d || 1)
  const local = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  return Math.round((local - start) / 86400000) + 1
}

/** Event day number for "today" (at least Day 1). */
export function todayEventDay() {
  return Math.max(1, eventDayForDate(new Date()))
}

/** First day this room counts. */
export function roomFromDay(room) {
  const explicit = Number(room?.fromDay)
  if (explicit >= 1) return explicit
  const created = toDate(room?.createdAt)
  if (!created) return 1
  return Math.max(1, eventDayForDate(created))
}

/** Day the block starts, or null when the room is not blocked. */
export function roomBlockedFromDay(room) {
  if (!room?.blocked) return null
  return Math.max(1, Number(room.blockedFromDay) || 1)
}

/** 'active' | 'notYet' (added later) | 'blocked' */
export function roomStatusOnDay(room, dayNum) {
  if (dayNum < roomFromDay(room)) return 'notYet'
  const blockedFrom = roomBlockedFromDay(room)
  if (blockedFrom !== null && dayNum >= blockedFrom) return 'blocked'
  return 'active'
}

export function isRoomActiveOnDay(room, dayNum) {
  return roomStatusOnDay(room, dayNum) === 'active'
}

/** True when any guest is allocated to this room on this day. */
export function isRoomOccupiedOnDay(room, dayNum, occupancyMap) {
  const entry = occupancyMap?.get?.(room?.id)?.get?.(dayNum)
  return (entry?.total || 0) > 0
}

/**
 * Rooms to show / count for a day: active rooms, plus any inactive room that
 * still has guests on that day (so no allocation is ever hidden).
 */
export function roomsForDay(rooms = [], dayNum, occupancyMap = null) {
  return (Array.isArray(rooms) ? rooms : []).filter(
    (r) => isRoomActiveOnDay(r, dayNum) || isRoomOccupiedOnDay(r, dayNum, occupancyMap)
  )
}

/** Short status text for badges, e.g. "From Day 3", "Blocked from Day 5". */
export function roomStatusLabel(room, dayNum) {
  const status = roomStatusOnDay(room, dayNum)
  if (status === 'notYet') return `Available from Day ${roomFromDay(room)}`
  if (status === 'blocked') return `Blocked from Day ${roomBlockedFromDay(room)}`
  return ''
}
