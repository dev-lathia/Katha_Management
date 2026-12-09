import { useMemo } from 'react'
import { Sparkles, ArrowRight, CheckCircle2 } from 'lucide-react'
import { suggestGuestsForRoom, getRoomAvailability } from '../../utils/allocation-engine'
import { findUnallocatedGuests } from '../../utils/allocation-engine'

export default function Suggestions({
  rooms,
  guests,
  allocations,
  occupancyMap,
  selectedDay,
  onAllocate,
}) {
  const suggestions = useMemo(() => {
    const result = []

    // For each room with available capacity, find best-fit guests
    rooms.forEach((room) => {
      const available = getRoomAvailability(room, selectedDay, occupancyMap)
      if (available <= 0) return

      const guestSuggestions = suggestGuestsForRoom(
        room,
        selectedDay,
        guests,
        allocations,
        occupancyMap
      )

      // Take the top suggestion for each room
      if (guestSuggestions.length > 0) {
        const best = guestSuggestions[0]
        result.push({
          room,
          guest: best.guest,
          fitScore: best.fitScore,
          available,
          fromDay: Math.max(best.guest.arrivalDay, selectedDay),
          toDay: best.guest.departureDay,
        })
      }
    })

    // Sort by fit score descending
    result.sort((a, b) => b.fitScore - a.fitScore)
    return result
  }, [rooms, guests, allocations, occupancyMap, selectedDay])

  const unallocated = useMemo(
    () => findUnallocatedGuests(guests, allocations),
    [guests, allocations]
  )

  if (unallocated.length === 0) {
    return (
      <div className="bg-green-50 rounded-xl p-4 text-center">
        <CheckCircle2 size={32} className="mx-auto text-green-500 mb-2" />
        <p className="text-green-700 font-semibold">All Guests Allocated!</p>
        <p className="text-green-600 text-sm mt-1">
          Every guest has a room assignment. Great job! 🎉
        </p>
      </div>
    )
  }

  if (suggestions.length === 0) {
    return (
      <div className="bg-gray-50 rounded-xl p-4 text-center">
        <Sparkles size={24} className="mx-auto text-gray-400 mb-2" />
        <p className="text-gray-600 font-medium">No Matching Suggestions</p>
        <p className="text-gray-500 text-sm mt-1">
          No unallocated guests fit the available rooms on this day.
          Try checking other days.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 mb-3">
        <Sparkles size={16} className="text-amber-500" />
        <h3 className="text-sm font-semibold text-gray-700">
          Smart Suggestions
        </h3>
        <span className="text-xs text-gray-400">({suggestions.length})</span>
      </div>

      <div className="space-y-2 max-h-64 overflow-y-auto">
        {suggestions.map(({ room, guest, fitScore, available, fromDay, toDay }) => (
          <div
            key={`${room.id}-${guest.id}`}
            className="bg-white border border-amber-200 rounded-xl p-3 flex items-center gap-3"
          >
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 text-sm">
                <span className="font-semibold text-gray-800 truncate">
                  {guest.name}
                </span>
                <span className="text-gray-400 text-xs">
                  ({guest.memberCount})
                </span>
                <ArrowRight size={14} className="text-amber-500 flex-shrink-0" />
                <span className="font-semibold text-gray-800">
                  Room {room.number}
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                {fitScore >= 0.9
                  ? '⭐ Perfect fit — fills the room exactly!'
                  : fitScore >= 0.7
                  ? '👍 Great fit — minimal wasted space'
                  : fitScore >= 0.5
                  ? '👌 Good fit'
                  : 'Possible fit'}
                {' · '}
                {available} spots available
              </p>
            </div>

            <button
              onClick={() => onAllocate(guest.id, room.id, fromDay, toDay)}
              className="flex-shrink-0 px-3 py-1.5 bg-amber-600 text-white text-xs font-semibold rounded-lg hover:bg-amber-700 active:scale-95 transition-all"
            >
              Assign
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
