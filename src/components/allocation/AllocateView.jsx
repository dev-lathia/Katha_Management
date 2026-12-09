import { useState, useContext, useMemo } from 'react'
import { ChevronDown, ChevronUp, Users, Plus, X, Sparkles } from 'lucide-react'
import { DataContext, ToastContext } from '../../App'
import RoomSlot from './RoomSlot'
import Suggestions from './Suggestions'
import {
  buildOccupancyMap,
  getRoomAvailability,
  findUnallocatedGuests,
  getUnallocatedDays,
  suggestRoomsForGuest,
  checkConflict,
} from '../../utils/allocation-engine'
import { isGuestPresentOnDay, isRoomMatchingOrganizer } from '../../utils/helpers'
import AllocateGuestModal from '../guests/AllocateGuestModal'

export default function AllocateView({ rooms, guests, allocations, selectedDay, days }) {
  const { allocateGuest, deallocateGuest, occupancyMap, organizers = [] } = useContext(DataContext)
  const { showToast } = useContext(ToastContext)

  const [activeSection, setActiveSection] = useState('rooms') // 'rooms' | 'guests' | 'suggest'
  const [expandedGuest, setExpandedGuest] = useState(null)
  const [dayPickerGuest, setDayPickerGuest] = useState(null)
  const [dayPickerRoom, setDayPickerRoom] = useState(null)
  const [modalGuest, setModalGuest] = useState(null)

  // Helper to check if a room is reserved for a core organizer
  const getOrganizerForRoom = (roomNum) => {
    if (!roomNum || !Array.isArray(organizers)) return null
    return organizers.find((org) => isRoomMatchingOrganizer(roomNum, org?.roomNumbers))
  }

  // Rooms with space on selected day (all rooms included, organizers can host close guests)
  const roomsWithSpace = useMemo(() => {
    return rooms
      .map((room) => {
        const avail = getRoomAvailability(room, selectedDay, occupancyMap)
        return { room, available: avail }
      })
      .filter((r) => r.available > 0)
      .sort((a, b) => b.available - a.available)
  }, [rooms, selectedDay, occupancyMap])

  // Unallocated guests present on selected day
  const unallocatedGuests = useMemo(() => {
    const unalloc = findUnallocatedGuests(guests, allocations)
    return unalloc.filter((g) => isGuestPresentOnDay(g, selectedDay))
  }, [guests, allocations, selectedDay])

  // Stats
  const totalUnallocated = unallocatedGuests.length
  const totalRoomsWithSpace = roomsWithSpace.length

  const handleAllocate = async (guestId, roomId, fromDay, toDay) => {
    const guest = guests.find((g) => g.id === guestId)
    const room = rooms.find((r) => r.id === roomId)
    if (!guest || !room) return

    // Check conflicts
    const conflicts = checkConflict(guest, room, fromDay, toDay, occupancyMap)
    if (conflicts.length > 0) {
      const c = conflicts[0]
      const reason =
        c.unavailable === 'blocked'
          ? 'is blocked'
          : c.unavailable === 'notYet'
          ? 'is not available yet'
          : 'is over capacity'
      showToast(`Cannot allocate: Room ${room.number} ${reason} on Day ${c.day}`, 'error')
      return
    }

    try {
      await allocateGuest(guestId, roomId, fromDay, toDay)
      const isHostRoom = Boolean(getOrganizerForRoom(room.number))
      showToast(`${guest.name} → Room ${room.number}${isHostRoom ? ' (Host Room)' : ''} ✓`, 'success')
      setExpandedGuest(null)
      setDayPickerGuest(null)
      setDayPickerRoom(null)
    } catch {
      showToast('Allocation failed', 'error')
    }
  }

  const handleDeallocate = async (allocId) => {
    try {
      await deallocateGuest(allocId)
      showToast('Allocation removed', 'success')
    } catch {
      showToast('Error removing allocation', 'error')
    }
  }

  // Day picker for allocating a guest to a room
  const DayRangePicker = ({ guest, roomId, onAllocate, onCancel }) => {
    const unallocDays = getUnallocatedDays(guest, allocations).filter(
      (d) => getRoomAvailability(rooms.find((r) => r.id === roomId), d, occupancyMap) >= guest.memberCount
    )
    const [fromDay, setFromDay] = useState(unallocDays[0] || guest.arrivalDay)
    const [toDay, setToDay] = useState(unallocDays[unallocDays.length - 1] || guest.departureDay)

    if (unallocDays.length === 0) {
      return (
        <div className="p-3 bg-red-50 rounded-lg text-sm text-red-600">
          No available days for this room
          <button type="button" onClick={onCancel} className="ml-2 text-xs underline">
            Close
          </button>
        </div>
      )
    }

    return (
      <div className="p-3 bg-amber-50 rounded-lg space-y-2">
        <p className="text-xs font-medium text-amber-800">Select day range:</p>
        <div className="flex items-center gap-2">
          <select
            value={fromDay}
            onChange={(e) => {
              const v = parseInt(e.target.value, 10)
              setFromDay(v)
              if (toDay < v) setToDay(v)
            }}
            className="flex-1 px-2 py-1.5 rounded border border-amber-200 text-sm bg-white"
          >
            {unallocDays.map((d) => (
              <option key={d} value={d}>
                Day {d}
              </option>
            ))}
          </select>
          <span className="text-xs text-gray-500">→</span>
          <select
            value={toDay}
            onChange={(e) => setToDay(parseInt(e.target.value, 10))}
            className="flex-1 px-2 py-1.5 rounded border border-amber-200 text-sm bg-white"
          >
            {unallocDays
              .filter((d) => d >= fromDay)
              .map((d) => (
                <option key={d} value={d}>
                  Day {d}
                </option>
              ))}
          </select>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onAllocate(guest.id, roomId, fromDay, toDay)}
            className="flex-1 py-1.5 bg-amber-600 text-white text-sm rounded-lg font-medium hover:bg-amber-700 transition-all duration-200"
          >
            Allocate
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1.5 bg-gray-200 text-gray-700 text-sm rounded-lg hover:bg-gray-300 transition-all duration-200"
          >
            Cancel
          </button>
        </div>
      </div>
    )
  }

  // Guest suggestions for expanded guest (computed outside the render loop)
  const expandedGuestSuggestions = useMemo(() => {
    if (!expandedGuest) return []
    const guest = unallocatedGuests.find((g) => g.id === expandedGuest)
    if (!guest) return []
    const unallocDays = getUnallocatedDays(guest, allocations)
    return suggestRoomsForGuest(guest, unallocDays, rooms, occupancyMap)
  }, [expandedGuest, unallocatedGuests, allocations, rooms, occupancyMap])

  return (
    <div className="pb-24">
      {/* Section toggle */}
      <div className="pt-2 pb-3">
        <div className="flex rounded-lg bg-gray-100 p-1">
          <button
            type="button"
            onClick={() => setActiveSection('rooms')}
            className={`flex-1 py-2 text-xs sm:text-sm font-bold rounded-xl transition-all duration-200 ${
              activeSection === 'rooms'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            🏠 Rooms ({totalRoomsWithSpace})
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('guests')}
            className={`flex-1 py-2 text-xs sm:text-sm font-bold rounded-xl transition-all duration-200 ${
              activeSection === 'guests'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            👥 Unallocated ({totalUnallocated})
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('suggest')}
            className={`flex-1 py-2 text-xs sm:text-sm font-bold rounded-xl transition-all duration-200 ${
              activeSection === 'suggest'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Sparkles size={14} className="inline mr-1" />
            Smart
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="space-y-3">
        {/* Section A: Rooms with space */}
        {activeSection === 'rooms' && (
          <>
            {roomsWithSpace.length === 0 ? (
              <div className="text-center py-12 text-gray-400">
                <p className="text-4xl mb-2">🎉</p>
                <p className="text-sm">All rooms are full for Day {selectedDay}!</p>
              </div>
            ) : (
              roomsWithSpace.map(({ room }) => (
                <RoomSlot
                  key={room.id}
                  room={room}
                  occupancyMap={occupancyMap}
                  selectedDay={selectedDay}
                  guests={guests}
                  allocations={allocations}
                  onAllocate={handleAllocate}
                  onDeallocate={handleDeallocate}
                />
              ))
            )}
          </>
        )}

        {/* Section B: Unallocated guests */}
        {activeSection === 'guests' && (
          <>
            {unallocatedGuests.length === 0 ? (
              <div className="text-center py-12 text-gray-400">
                <p className="text-4xl mb-2">✅</p>
                <p className="text-sm">All guests allocated for Day {selectedDay}!</p>
              </div>
            ) : (
              unallocatedGuests.map((guest) => {
                const isExpanded = expandedGuest === guest.id
                const unallocDays = getUnallocatedDays(guest, allocations)

                return (
                  <div
                    key={guest.id}
                    className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedGuest(isExpanded ? null : guest.id)
                      }
                      className="w-full p-4 text-left flex items-center justify-between"
                    >
                      <div>
                        <p className="text-sm font-semibold text-gray-900">
                          {guest.name}
                        </p>
                        <p className="text-xs text-gray-500">
                          👥 {guest.memberCount} · Day {guest.arrivalDay}–{guest.departureDay}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-orange-600 bg-orange-50 px-2 py-0.5 rounded-full">
                          {unallocDays.length} day{unallocDays.length !== 1 ? 's' : ''}
                        </span>
                        {isExpanded ? (
                          <ChevronUp size={18} className="text-gray-400" />
                        ) : (
                          <ChevronDown size={18} className="text-gray-400" />
                        )}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="px-4 pb-4 space-y-2 border-t border-gray-50 pt-3">
                        <div className="flex items-center justify-between mb-2">
                          <p className="text-xs text-gray-500">
                            Suggested rooms ({expandedGuestSuggestions.length}):
                          </p>
                          <button
                            type="button"
                            onClick={() => setModalGuest(guest)}
                            className="text-xs font-bold text-amber-700 hover:underline flex items-center gap-1"
                          >
                            <Sparkles size={12} />
                            Smart Split / Allocate →
                          </button>
                        </div>
                        {expandedGuestSuggestions.length === 0 ? (
                          <div className="bg-amber-50 p-3 rounded-xl border border-amber-200 space-y-2">
                            <p className="text-xs text-amber-800 font-semibold">
                              No single room has capacity for all {guest.memberCount} members.
                            </p>
                            <button
                              type="button"
                              onClick={() => setModalGuest(guest)}
                              className="w-full py-2 bg-amber-600 text-white text-xs font-bold rounded-xl shadow-xs hover:bg-amber-700 flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                            >
                              <Sparkles size={13} />
                              <span>Split Across 2+ Rooms</span>
                            </button>
                          </div>
                        ) : (
                          expandedGuestSuggestions.slice(0, 5).map(({ room, fitScore }) => (
                            <div
                              key={room.id}
                              className="flex items-center justify-between bg-gray-50 rounded-lg p-2.5"
                            >
                              <div>
                                <p className="text-sm font-medium text-gray-800">
                                  Room {room.number}
                                </p>
                                <p className="text-xs text-gray-500">
                                  {fitScore >= 0.9
                                    ? '⭐ Perfect fit'
                                    : fitScore >= 0.6
                                    ? '👍 Good fit'
                                    : '🔹 Fits'}
                                </p>
                              </div>
                              {dayPickerGuest?.id === guest.id &&
                              dayPickerRoom === room.id ? (
                                <DayRangePicker
                                  guest={guest}
                                  roomId={room.id}
                                  onAllocate={handleAllocate}
                                  onCancel={() => {
                                    setDayPickerGuest(null)
                                    setDayPickerRoom(null)
                                  }}
                                />
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDayPickerGuest(guest)
                                    setDayPickerRoom(room.id)
                                  }}
                                  className="px-3 py-1.5 bg-amber-600 text-white text-xs rounded-lg font-medium hover:bg-amber-700 transition-all duration-200"
                                >
                                  Assign
                                </button>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </>
        )}

        {/* Section C: Smart suggestions */}
        {activeSection === 'suggest' && (
          <Suggestions
            rooms={rooms}
            guests={guests}
            allocations={allocations}
            occupancyMap={occupancyMap}
            selectedDay={selectedDay}
            onAllocate={handleAllocate}
          />
        )}
      </div>

      {/* Day picker modal overlay */}
      {dayPickerGuest && dayPickerRoom && activeSection === 'rooms' && (
        <div className="fixed inset-0 z-50 modal-backdrop bg-black/40 flex items-end sm:items-center justify-center">
          <div className="modal-content bg-white w-full sm:max-w-sm sm:rounded-xl rounded-t-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-gray-900">
                {dayPickerGuest.name} → Room{' '}
                {rooms.find((r) => r.id === dayPickerRoom)?.number}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setDayPickerGuest(null)
                  setDayPickerRoom(null)
                }}
                className="p-1 text-gray-400"
              >
                <X size={20} />
              </button>
            </div>
            <DayRangePicker
              guest={dayPickerGuest}
              roomId={dayPickerRoom}
              onAllocate={handleAllocate}
              onCancel={() => {
                setDayPickerGuest(null)
                setDayPickerRoom(null)
              }}
            />
          </div>
        </div>
      )}

      {/* Bottom summary bar */}
      <div className="fixed bottom-16 left-0 right-0 bg-white/95 backdrop-blur border-t border-gray-200 px-4 py-2.5 z-20">
        <div className="flex items-center justify-between text-xs">
          <span className="text-gray-600">
            {totalUnallocated > 0 ? (
              <span className="text-orange-600 font-medium">
                ⚠️ {totalUnallocated} guest{totalUnallocated !== 1 ? 's' : ''} unallocated
              </span>
            ) : (
              <span className="text-green-600 font-medium">✅ All allocated</span>
            )}
          </span>
          <span className="text-gray-500">
            {totalRoomsWithSpace} room{totalRoomsWithSpace !== 1 ? 's' : ''} with space
          </span>
        </div>
      </div>

      {/* Smart Allocate / Split Modal */}
      {modalGuest && (
        <AllocateGuestModal
          isOpen={!!modalGuest}
          guest={modalGuest}
          onClose={() => setModalGuest(null)}
          onAllocateSuccess={() => setModalGuest(null)}
        />
      )}
    </div>
  )
}
