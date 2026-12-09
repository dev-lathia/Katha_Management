import { useState, useMemo, useContext } from 'react'
import { ChevronDown, ChevronUp, Plus, X, Users, Crown } from 'lucide-react'
import CapacityBar from '../common/CapacityBar'
import { getRoomAvailability, suggestGuestsForRoom } from '../../utils/allocation-engine'
import { findUnallocatedGuests, getUnallocatedDays } from '../../utils/allocation-engine'
import { isGuestPresentOnDay, formatFloor, isRoomMatchingOrganizer } from '../../utils/helpers'
import { DataContext } from '../../App'

export default function RoomSlot({
  room,
  occupancyMap,
  selectedDay,
  guests,
  allocations,
  onAllocate,
  onDeallocate,
}) {
  const [expanded, setExpanded] = useState(false)

  const { organizers = [] } = useContext(DataContext) || {}
  const organizerInfo = useMemo(() => {
    if (!room?.number || !Array.isArray(organizers)) return null
    return organizers.find((org) => isRoomMatchingOrganizer(room.number, org?.roomNumbers))
  }, [organizers, room?.number])

  const dayMap = occupancyMap.get(room.id)
  const dayEntry = dayMap?.get(selectedDay) || { occupants: [], total: 0 }
  const available = getRoomAvailability(room, selectedDay, occupancyMap)
  const occupied = dayEntry.total

  // Find compatible unallocated guests for this room on this day
  const compatibleGuests = useMemo(() => {
    return suggestGuestsForRoom(room, selectedDay, guests, allocations, occupancyMap)
  }, [room, selectedDay, guests, allocations, occupancyMap])

  // Get allocations for this room on this day (for deallocate)
  const roomAllocations = useMemo(() => {
    return allocations.filter(
      (a) => a.roomId === room.id && selectedDay >= a.fromDay && selectedDay <= a.toDay
    )
  }, [allocations, room.id, selectedDay])

  const borderColor =
    occupied >= room.capacity
      ? 'border-green-500'
      : occupied > 0
      ? 'border-amber-400'
      : 'border-gray-200 border-dashed'

  return (
    <div
      className={`bg-white rounded-xl shadow-sm border-2 ${borderColor} overflow-hidden transition-all duration-200`}
    >
      {/* Header — always visible */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full p-3 flex items-center justify-between text-left active:bg-gray-50"
      >
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className="flex-shrink-0">
            <div
              className={`w-10 h-10 rounded-lg flex items-center justify-center text-sm font-bold ${
                occupied >= room.capacity
                  ? 'bg-green-100 text-green-700'
                  : occupied > 0
                  ? 'bg-amber-100 text-amber-700'
                  : 'bg-gray-100 text-gray-500'
              }`}
            >
              {room.number}
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-semibold text-sm">Room {room.number}</span>
              {room.floor && (
                <span className="text-[10px] font-semibold bg-gray-100 text-gray-600 px-1.5 py-0.2 rounded">
                  {formatFloor(room.floor)}
                </span>
              )}
              {organizerInfo && (
                <span className="text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 px-1.5 py-0.2 rounded flex items-center gap-0.5">
                  <Crown size={10} className="text-amber-700" />
                  <span>Host: {organizerInfo.name}</span>
                </span>
              )}
            </div>
            <CapacityBar occupied={occupied} capacity={room.capacity} size="small" />
          </div>
          <div className="flex-shrink-0 text-right">
            <div className="text-xs text-gray-500">
              {available > 0 ? (
                <span className="text-amber-600 font-bold">{available} free</span>
              ) : (
                <span className="text-green-600 font-bold">Full</span>
              )}
            </div>
          </div>
        </div>
        <div className="ml-2 text-gray-400">
          {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </div>
      </button>

      {/* Expanded content */}
      {expanded && (
        <div className="border-t border-gray-100 px-3 pb-3">
          {/* Current occupants */}
          {dayEntry.occupants.length > 0 && (
            <div className="mt-3">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
                Current Occupants
              </p>
              <div className="space-y-2">
                {dayEntry.occupants.map((guest) => {
                  const alloc = roomAllocations.find((a) => a.guestId === guest.id)
                  return (
                    <div
                      key={guest.id}
                      className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Users size={14} className="text-gray-400 flex-shrink-0" />
                        <span className="text-sm font-medium truncate">
                          {guest.name}
                        </span>
                        <span className="text-xs text-gray-500 flex-shrink-0">
                          ({guest.memberCount})
                        </span>
                      </div>
                      {alloc && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            onDeallocate(alloc.id)
                          }}
                          className="ml-2 p-1 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-full flex-shrink-0"
                          title="Remove from room"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Add guest section */}
          {available > 0 && compatibleGuests.length > 0 && (
            <div className="mt-3">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
                Add Guest ({available} spots available)
              </p>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {compatibleGuests.map(({ guest, fitScore }) => {
                  const unallocDays = getUnallocatedDays(guest, allocations)
                  // Determine the days to allocate: overlap between guest's unallocated days and their stay
                  const daysInRoom = unallocDays.filter(
                    (d) => d >= guest.arrivalDay && d <= guest.departureDay
                  )
                  const fromDay = daysInRoom.length > 0 ? Math.min(...daysInRoom) : guest.arrivalDay
                  const toDay = daysInRoom.length > 0 ? Math.max(...daysInRoom) : guest.departureDay

                  return (
                    <button
                      key={guest.id}
                      onClick={(e) => {
                        e.stopPropagation()
                        onAllocate(guest.id, room.id, fromDay, toDay)
                      }}
                      className="w-full flex items-center justify-between bg-amber-50 hover:bg-amber-100 rounded-lg px-3 py-2 text-left transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Plus size={14} className="text-amber-600 flex-shrink-0" />
                        <span className="text-sm font-medium truncate">
                          {guest.name}
                        </span>
                        <span className="text-xs text-gray-500 flex-shrink-0">
                          ({guest.memberCount} members)
                        </span>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        {fitScore >= 0.9 ? (
                          <span className="text-xs text-green-600">⭐ Perfect</span>
                        ) : fitScore >= 0.5 ? (
                          <span className="text-xs text-amber-600">👍 Good</span>
                        ) : (
                          <span className="text-xs text-gray-500">OK</span>
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* No guests available message */}
          {available > 0 && compatibleGuests.length === 0 && (
            <div className="mt-3 text-center py-2">
              <p className="text-xs text-gray-400">
                No unallocated guests fit this room today
              </p>
            </div>
          )}

          {/* Full message */}
          {available <= 0 && (
            <div className="mt-3 text-center py-2">
              <p className="text-xs text-green-600 font-medium">
                ✅ Room is at full capacity
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
