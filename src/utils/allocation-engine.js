import { isRoomMatchingOrganizer } from './helpers'
import { isRoomActiveOnDay, roomStatusOnDay, roomsForDay } from './roomAvailability'

/**
 * Allocation engine — smart room allocation suggestions with multi-room, family split,
 * and deliberate Extra Mattress (floor bedding) support.
 *
 * Given rooms, guests, and current allocations, suggests optimal placements
 * to maximise room utilisation, respect elderly bed needs, and support extra floor mattresses.
 */

/**
 * Calculate room occupancy for every day.
 * Tracks regular bed occupancy and deliberate extra mattress (floor bedding) count separately.
 * @returns Map<roomId, Map<dayNum, { occupants: Guest[], total: number, regularTotal: number, extraTotal: number }>>
 */
export function buildOccupancyMap(rooms = [], guests = [], allocations = [], totalDays = 7) {
  const safeRooms = Array.isArray(rooms) ? rooms : []
  const safeGuests = Array.isArray(guests) ? guests : []
  const safeAllocations = Array.isArray(allocations) ? allocations : []

  const map = new Map()

  const maxDay = Math.max(
    Number(totalDays) || 7,
    ...safeAllocations.map((a) => Number(a?.toDay) || 1),
    ...safeGuests.map((g) => Number(g?.departureDay) || 1),
    7
  )

  safeRooms.forEach((room) => {
    if (!room?.id) return
    const dayMap = new Map()
    for (let d = 1; d <= maxDay; d++) {
      dayMap.set(d, { occupants: [], total: 0, regularTotal: 0, extraTotal: 0 })
    }
    map.set(room.id, dayMap)
  })

  safeAllocations.forEach((alloc) => {
    if (!alloc?.roomId) return
    const dayMap = map.get(alloc.roomId)
    if (!dayMap) return
    const guest = safeGuests.find((g) => g?.id === alloc.guestId)
    if (!guest) return

    // Explicit allocated count per room, falling back to guest's total memberCount
    const count =
      alloc.memberCount !== undefined && alloc.memberCount !== null && alloc.memberCount !== ''
        ? Math.max(1, Number(alloc.memberCount))
        : guest.memberCount

    const extraBeds = Number(alloc.extraBeds || 0)
    const regularCount = Math.max(0, count - extraBeds)

    for (let d = alloc.fromDay; d <= alloc.toDay; d++) {
      const entry = dayMap.get(d)
      if (entry) {
        entry.occupants.push({
          ...guest,
          allocatedCount: count,
          extraBeds,
          regularCount,
          allocationId: alloc.id,
          splitLabel: alloc.splitLabel || '',
        })
        entry.regularTotal += regularCount
        entry.extraTotal += extraBeds
        entry.total += count
      }
    }
  })

  return map
}

/**
 * Get available regular beds of a room on a specific day.
 */
export function getRoomAvailability(room, dayNum, occupancyMap) {
  if (!room) return 0
  // Rooms not yet added on this day, or blocked, have no free beds
  if (!isRoomActiveOnDay(room, dayNum)) return 0
  const dayMap = occupancyMap.get(room.id)
  if (!dayMap) return room.capacity
  const entry = dayMap.get(dayNum)
  if (!entry) return room.capacity
  const regularUsed = entry.regularTotal !== undefined ? entry.regularTotal : entry.total
  return Math.max(0, room.capacity - regularUsed)
}

/**
 * Get extra mattress count currently in use for a room on a day.
 */
export function getRoomExtraBeds(room, dayNum, occupancyMap) {
  const dayMap = occupancyMap.get(room.id)
  if (!dayMap) return 0
  const entry = dayMap.get(dayNum)
  return entry?.extraTotal || 0
}

/**
 * Find unallocated or partially allocated guests.
 * A guest is considered unallocated if on any day of their stay,
 * total allocated beds across all rooms is less than their total memberCount.
 */
export function findUnallocatedGuests(guests, allocations) {
  return guests.filter((guest) => {
    if (guest.status === 'cancelled' || guest.status === 'checked_out') return false
    const guestAllocations = allocations.filter((a) => a.guestId === guest.id)
    if (guestAllocations.length === 0) return true

    // Check if every day of their stay has enough beds allocated
    for (let d = guest.arrivalDay; d <= guest.departureDay; d++) {
      const dayAllocations = guestAllocations.filter((a) => d >= a.fromDay && d <= a.toDay)
      const allocatedToday = dayAllocations.reduce((sum, a) => {
        const count =
          a.memberCount !== undefined && a.memberCount !== null && a.memberCount !== ''
            ? Number(a.memberCount)
            : guest.memberCount
        return sum + count
      }, 0)

      if (allocatedToday < guest.memberCount) {
        return true
      }
    }
    return false
  })
}

/**
 * Get comprehensive allocation summary for a guest (including multi-room splits & extra beds).
 */
export function getGuestAllocationSummary(guest, allocations = [], rooms = []) {
  if (!guest) {
    return { isFullyAllocated: false, totalAllocated: 0, remaining: 0, rooms: [] }
  }

  const guestAllocs = allocations.filter((a) => a.guestId === guest.id)
  if (guestAllocs.length === 0) {
    return {
      isFullyAllocated: false,
      isPartiallyAllocated: false,
      totalAllocated: 0,
      remaining: guest.memberCount,
      rooms: [],
    }
  }

  const roomSummaries = guestAllocs.map((a) => {
    const room = rooms.find((r) => r.id === a.roomId)
    const count =
      a.memberCount !== undefined && a.memberCount !== null && a.memberCount !== ''
        ? Number(a.memberCount)
        : guest.memberCount

    return {
      allocationId: a.id,
      roomId: a.roomId,
      roomNumber: room?.number || '?',
      roomCapacity: room?.capacity || 0,
      floor: room?.floor || '',
      memberCount: count,
      extraBeds: Number(a.extraBeds || 0),
      regularCount: Math.max(0, count - Number(a.extraBeds || 0)),
      splitLabel: a.splitLabel || '',
      fromDay: a.fromDay,
      toDay: a.toDay,
    }
  })

  // Calculate concurrent allocated beds per day to prevent overcounting across room shifts
  let maxAllocatedOnStay = 0
  const arr = guest.arrivalDay || 1
  const dep = guest.departureDay || arr

  for (let d = arr; d <= dep; d++) {
    const dayAllocs = roomSummaries.filter((r) => d >= r.fromDay && d <= r.toDay)
    const sumForDay = dayAllocs.reduce((s, r) => s + r.memberCount, 0)
    if (sumForDay > maxAllocatedOnStay) maxAllocatedOnStay = sumForDay
  }

  // If there are no stay days, fallback to sum
  const effectiveAllocated =
    arr <= dep ? maxAllocatedOnStay : roomSummaries.reduce((sum, r) => sum + r.memberCount, 0)
  const remaining = Math.max(0, guest.memberCount - effectiveAllocated)

  return {
    isFullyAllocated: remaining === 0 && effectiveAllocated >= guest.memberCount,
    isPartiallyAllocated: remaining > 0 && effectiveAllocated > 0,
    totalAllocated: effectiveAllocated,
    remaining,
    rooms: roomSummaries,
  }
}

/**
 * Get the unallocated days for a specific guest.
 */
export function getUnallocatedDays(guest, allocations) {
  const guestAllocations = allocations.filter((a) => a.guestId === guest.id)
  const unallocatedDays = []

  for (let d = guest.arrivalDay; d <= guest.departureDay; d++) {
    const dayAllocations = guestAllocations.filter((a) => d >= a.fromDay && d <= a.toDay)
    const allocatedToday = dayAllocations.reduce((sum, a) => {
      const count =
        a.memberCount !== undefined && a.memberCount !== null && a.memberCount !== ''
          ? Number(a.memberCount)
          : guest.memberCount
      return sum + count
    }, 0)

    if (allocatedToday < guest.memberCount) {
      unallocatedDays.push(d)
    }
  }

  return unallocatedDays
}

/**
 * Suggest rooms for a guest on specific days.
 * PRIORITIZES REGULAR BEDS FIRST!
 * Excludes rooms reserved exclusively for Core Organizers (મુખ્ય આયોજક પરિવાર).
 *
 * @param {object} guest
 * @param {number[]} days
 * @param {Array} rooms
 * @param {Map} occupancyMap
 * @param {number|null} neededMembers
 * @param {Set|Array} reservedRooms - Set of room numbers or IDs reserved for organizers
 * @returns {Array} Suggestions
 */
export function suggestRoomsForGuest(guest, days, rooms, occupancyMap, neededMembers = null, reservedRooms = null) {
  const suggestions = []
  const countToPlace =
    neededMembers !== null && neededMembers !== undefined
      ? Math.max(1, Number(neededMembers))
      : guest.memberCount

  const reservedSet =
    reservedRooms instanceof Set
      ? reservedRooms
      : new Set(Array.isArray(reservedRooms) ? reservedRooms.map(String) : [])

  rooms.forEach((room) => {
    // Exclude rooms reserved for Core Organizers from general smart suggestions
    if (reservedSet.has(String(room.number).trim()) || reservedSet.has(String(room.id))) {
      return
    }

    // Check available regular capacity across all requested stay days
    const minRegularAvailable = Math.min(
      ...days.map((d) => getRoomAvailability(room, d, occupancyMap))
    )

    // Option A: Room fits entirely in regular beds (Highest priority!)
    if (minRegularAvailable >= countToPlace && countToPlace > 0) {
      suggestions.push({
        room,
        availableCapacity: minRegularAvailable,
        canFitRegular: true,
        needsExtraBed: false,
        extraBedsNeeded: 0,
        wastedCapacity: minRegularAvailable - countToPlace,
        fitScore: 1 - (minRegularAvailable - countToPlace) / (room.capacity || 1),
      })
    } else if (
      // Option B: Room can fit with +1 Extra Floor Mattress (Deliberate option!)
      // Room has at least 1 regular bed free, and regular beds are 1 short of needed group
      minRegularAvailable > 0 &&
      minRegularAvailable + 1 === countToPlace
    ) {
      suggestions.push({
        room,
        availableCapacity: minRegularAvailable,
        canFitRegular: false,
        needsExtraBed: true,
        extraBedsNeeded: 1,
        wastedCapacity: 0,
        // Lower fitScore so regular bed matches always appear higher in the list
        fitScore: 0.45,
      })
    }
  })

  // Sort: Pure regular bed matches first (fitScore desc), extra mattress options second
  suggestions.sort((a, b) => b.fitScore - a.fitScore)
  return suggestions
}

/**
 * Suggest guests that could fill remaining capacity in a room on a day.
 */
export function suggestGuestsForRoom(room, dayNum, guests, allocations, occupancyMap) {
  const available = getRoomAvailability(room, dayNum, occupancyMap)
  if (available <= 0) return []

  const unallocated = findUnallocatedGuests(guests, allocations)
  const suggestions = []

  unallocated.forEach((guest) => {
    if (dayNum < guest.arrivalDay || dayNum > guest.departureDay) return

    const guestAllocations = allocations.filter((a) => a.guestId === guest.id)
    const dayAllocations = guestAllocations.filter((a) => dayNum >= a.fromDay && dayNum <= a.toDay)
    const alreadyAllocatedToday = dayAllocations.reduce((sum, a) => {
      const count =
        a.memberCount !== undefined && a.memberCount !== null && a.memberCount !== ''
          ? Number(a.memberCount)
          : guest.memberCount
      return sum + count
    }, 0)

    const neededToday = Math.max(0, guest.memberCount - alreadyAllocatedToday)
    if (neededToday <= 0 || neededToday > available) return

    const alreadyInRoom = allocations.some(
      (a) =>
        a.guestId === guest.id &&
        a.roomId === room.id &&
        dayNum >= a.fromDay &&
        dayNum <= a.toDay
    )
    if (alreadyInRoom) return

    const unallocDays = getUnallocatedDays(guest, allocations)
    suggestions.push({
      guest,
      neededCount: neededToday,
      unallocatedDays: unallocDays,
      fitScore: neededToday / available,
    })
  })

  suggestions.sort((a, b) => b.fitScore - a.fitScore)
  return suggestions
}

/**
 * Check if assigning a guest to a room for given days would cause capacity overflow.
 */
export function checkConflict(guest, room, fromDay, toDay, occupancyMap, memberCount = null, extraBeds = 0) {
  const conflicts = []
  const count =
    memberCount !== null && memberCount !== undefined
      ? Number(memberCount)
      : guest.memberCount

  const regularRequired = Math.max(0, count - Number(extraBeds || 0))

  for (let d = fromDay; d <= toDay; d++) {
    const status = roomStatusOnDay(room, d)
    if (status !== 'active') {
      // 'notYet' = room added later; 'blocked' = room returned / blocked
      conflicts.push({ day: d, available: 0, needed: regularRequired, overflow: regularRequired, unavailable: status })
      continue
    }
    const available = getRoomAvailability(room, d, occupancyMap)
    if (regularRequired > available) {
      conflicts.push({
        day: d,
        available,
        needed: regularRequired,
        overflow: regularRequired - available,
      })
    }
  }

  return conflicts
}

/**
 * Get room utilisation stats for a specific day.
 */
export function getDayStats(dayNum, rooms, occupancyMap, organizers = []) {
  let totalCapacity = 0
  let totalOccupied = 0
  let totalRegularOccupied = 0
  let totalExtraBeds = 0
  let fullRooms = 0
  let partialRooms = 0
  let emptyRooms = 0
  let reservedRooms = 0

  // Only rooms that exist & are not blocked on this day (plus any still holding guests)
  const safeRooms = roomsForDay(rooms, dayNum, occupancyMap)
  const safeOrganizers = (Array.isArray(organizers) ? organizers : []).filter(
    (o) => o?.status !== 'checked_out'
  )

  safeRooms.forEach((room) => {
    totalCapacity += room.capacity
    const isReserved = safeOrganizers.some((o) => isRoomMatchingOrganizer(room.number, o.roomNumbers))
    if (isReserved) reservedRooms++

    const dayMap = occupancyMap?.get ? occupancyMap.get(room.id) : null
    const entry = dayMap?.get ? dayMap.get(dayNum) : null
    const occupied = entry?.total || 0
    const regular = entry?.regularTotal !== undefined ? entry.regularTotal : occupied
    const extra = entry?.extraTotal || 0

    totalOccupied += occupied
    totalRegularOccupied += regular
    totalExtraBeds += extra

    if (regular >= room.capacity && room.capacity > 0) fullRooms++
    else if (occupied > 0) partialRooms++
    else emptyRooms++
  })

  const guestRoomsInUse = fullRooms + partialRooms
  const vacantForGuests = Math.max(0, emptyRooms - reservedRooms)
  const organizerMembers = safeOrganizers.reduce((sum, o) => sum + (Number(o.memberCount) || 1), 0)

  return {
    totalCapacity,
    totalOccupied,
    totalGuests: totalOccupied,
    totalRegularOccupied,
    totalExtraBeds,
    occupancyPct: totalCapacity > 0 ? Math.round((totalRegularOccupied / totalCapacity) * 100) : 0,
    fullRooms,
    partialRooms,
    emptyRooms,
    totalRooms: safeRooms.length,
    roomsInUse: guestRoomsInUse,
    reservedRooms,
    vacantForGuests,
    organizerFamilies: safeOrganizers.length,
    organizerMembers,
  }
}
