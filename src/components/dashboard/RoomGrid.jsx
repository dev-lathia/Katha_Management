import React, { useState, useMemo } from 'react'
import { useOrganizers } from '../../hooks/useOrganizers'
import { formatFloor, isRoomMatchingOrganizer, parseOrganizerRoomTokens } from '../../utils/helpers'
import { isRoomActiveOnDay, roomStatusLabel } from '../../utils/roomAvailability'

/**
 * Get tile styling based on occupancy.
 */
function getTileStyle(regularOccupied, capacity, extraBeds = 0, isReserved = false) {
  if (isReserved) {
    return {
      bg: 'bg-amber-50/70 hover:bg-amber-100/80',
      border: 'border-amber-300 ring-1 ring-amber-300/40',
      badge: 'bg-amber-100 text-amber-900 border border-amber-300/80',
      label: '👑 Reserved',
    }
  }
  if (capacity === 0) {
    return {
      bg: 'bg-gray-50 hover:bg-gray-100',
      border: 'border-gray-200',
      badge: 'bg-gray-200 text-gray-600',
      label: 'Empty',
    }
  }
  if (extraBeds > 0) {
    return {
      bg: 'bg-amber-50/90 hover:bg-amber-100/90',
      border: 'border-amber-400',
      badge: 'bg-amber-200/90 text-amber-900 font-bold',
      label: `+${extraBeds} Extra`,
    }
  }
  if (regularOccupied >= capacity) {
    return {
      bg: 'bg-emerald-50/70 hover:bg-emerald-100/70',
      border: 'border-emerald-300',
      badge: 'bg-emerald-100 text-emerald-800',
      label: 'Full',
    }
  }
  if (regularOccupied > 0) {
    return {
      bg: 'bg-amber-50/70 hover:bg-amber-100/70',
      border: 'border-amber-300',
      badge: 'bg-amber-100 text-amber-800',
      label: `${capacity - regularOccupied} Left`,
    }
  }
  return {
    bg: 'bg-white hover:bg-gray-50',
    border: 'border-gray-200',
    badge: 'bg-gray-100 text-gray-600',
    label: `${capacity} Free`,
  }
}

/**
 * RoomGrid — Visual grid of all rooms for the selected day with status filter pills.
 */
export default function RoomGrid({ rooms = [], occupancyMap, selectedDay, onRoomClick }) {
  const [filter, setFilter] = useState('all') // 'all' | 'vacant' | 'partial' | 'full' | 'reserved'
  const { organizers = [] } = useOrganizers()

  const safeRooms = Array.isArray(rooms) ? rooms : []

  // Helper to find reserving organizer for a room
  const getOrganizerForRoom = (roomNum) => {
    if (!roomNum || !Array.isArray(organizers)) return null
    return organizers.find(
      (org) => org?.status !== 'checked_out' && isRoomMatchingOrganizer(roomNum, org?.roomNumbers)
    )
  }

  const sortedRooms = useMemo(() => {
    return [...safeRooms].sort((a, b) => {
      const numA = parseInt(a.number, 10) || 0
      const numB = parseInt(b.number, 10) || 0
      if (numA !== numB) return numA - numB
      return String(a.number).localeCompare(String(b.number), undefined, { numeric: true })
    })
  }, [safeRooms])

  // Categorize rooms
  const { fullRooms, partialRooms, vacantRooms, reservedRooms } = useMemo(() => {
    const full = []
    const partial = []
    const vacant = []
    const reserved = []

    sortedRooms.forEach((r) => {
      const org = getOrganizerForRoom(r.number)
      const isReserved = Boolean(org)
      const dayMap = occupancyMap?.get ? occupancyMap.get(r.id) : null
      const entry = dayMap?.get ? dayMap.get(selectedDay) : null
      const regularOccupied = entry?.regularTotal !== undefined ? entry.regularTotal : (entry?.total || 0)
      const totalOccupied = entry?.total || 0

      if (isReserved) {
        reserved.push(r)
      }

      if (regularOccupied >= r.capacity && r.capacity > 0) {
        full.push(r)
      } else if (totalOccupied > 0) {
        partial.push(r)
      } else if (!isReserved) {
        vacant.push(r)
      }
    })

    return { fullRooms: full, partialRooms: partial, vacantRooms: vacant, reservedRooms: reserved }
  }, [sortedRooms, occupancyMap, selectedDay, organizers])

  const displayedRooms = useMemo(() => {
    if (filter === 'full') return fullRooms
    if (filter === 'partial') return partialRooms
    if (filter === 'vacant') return vacantRooms
    if (filter === 'reserved') return reservedRooms
    return sortedRooms
  }, [filter, fullRooms, partialRooms, vacantRooms, reservedRooms, sortedRooms])

  return (
    <div>
      {/* Header and Quick Filter Pills */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="text-sm font-bold text-gray-900">
            🗺️ Room Grid & Status
          </h3>
          <p className="text-[11px] text-gray-500">
            Tap any room to view occupants & manage beds
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-hide">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all shrink-0 ${
              filter === 'all'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
            }`}
          >
            All ({sortedRooms.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('vacant')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all shrink-0 ${
              filter === 'vacant'
                ? 'bg-red-600 text-white shadow-xs'
                : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
            }`}
          >
            🔴 Vacant ({vacantRooms.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('partial')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all shrink-0 ${
              filter === 'partial'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
            }`}
          >
            🟡 Partial ({partialRooms.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('full')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all shrink-0 ${
              filter === 'full'
                ? 'bg-green-600 text-white shadow-xs'
                : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
            }`}
          >
            🟢 Full ({fullRooms.length})
          </button>
          {reservedRooms.length > 0 && (
            <button
              type="button"
              onClick={() => setFilter('reserved')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all shrink-0 ${
                filter === 'reserved'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-white border border-gray-200 text-amber-800 hover:bg-amber-50'
              }`}
            >
              👑 Reserved ({reservedRooms.length})
            </button>
          )}
        </div>
      </div>

      {/* Grid of Room Tiles */}
      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2">
        {displayedRooms.map((room) => {
          const org = getOrganizerForRoom(room.number)
          const isReserved = Boolean(org)
          const dayMap = occupancyMap?.get ? occupancyMap.get(room.id) : null
          const entry = dayMap?.get ? dayMap.get(selectedDay) : null
          const regularOccupied = entry?.regularTotal !== undefined ? entry.regularTotal : (entry?.total || 0)
          const extraBeds = entry?.extraTotal || 0
          const style = getTileStyle(regularOccupied, room.capacity, extraBeds, isReserved)

          return (
            <button
              key={room.id}
              onClick={() => onRoomClick(room)}
              title={
                !isRoomActiveOnDay(room, selectedDay)
                  ? `${roomStatusLabel(room, selectedDay)} (still has guests on this day)`
                  : org
                  ? `👑 Reserved for ${org.name}`
                  : undefined
              }
              className={`${style.bg} ${style.border} border-2 rounded-2xl p-2.5 text-center
                transition-all duration-200 active:scale-95 hover:shadow-md min-h-[76px]
                flex flex-col items-center justify-between shadow-xs`}
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-sm font-black text-gray-900 tracking-tight">
                  {!isRoomActiveOnDay(room, selectedDay) && <span title="Blocked / not active">⛔ </span>}
                  {room.number}
                </span>
                {room.floor && (
                  <span className="text-[9.5px] font-semibold text-gray-600 bg-gray-100/95 px-1.5 py-0.5 rounded-md truncate max-w-[65px] border border-gray-200/60">
                    {formatFloor(room.floor)}
                  </span>
                )}
              </div>

              {isReserved ? (
                <div className="w-full mt-1.5 space-y-0.5 text-left">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-extrabold text-amber-950">
                      {org?.memberCount ? `${org.memberCount}/${room.capacity}` : `${room.capacity}b`}
                    </span>
                    <span className="font-bold text-[9px] px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300 whitespace-nowrap shrink-0">
                      👑 Reserved
                    </span>
                  </div>
                  {org?.name ? (
                    <p className="text-[10px] font-bold text-amber-900 truncate" title={org.name}>
                      {org.name}
                    </p>
                  ) : (
                    <p className="text-[9px] text-gray-500 font-medium">
                      Host family
                    </p>
                  )}
                </div>
              ) : (
                <div className="w-full flex items-center justify-between mt-1.5 text-[11px]">
                  <span className="font-extrabold text-gray-800">
                    {regularOccupied}/{room.capacity}
                    {extraBeds > 0 && <span className="text-amber-800 font-black ml-0.5">+{extraBeds}🛏️</span>}
                  </span>
                  <span className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded-md whitespace-nowrap shrink-0 ${style.badge}`}>
                    {style.label}
                  </span>
                </div>
              )}
            </button>
          )
        })}
      </div>

      {displayedRooms.length === 0 && (
        <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center">
          <p className="text-2xl mb-1">🏠</p>
          <p className="text-xs font-semibold text-gray-500">
            No rooms found in this category
          </p>
        </div>
      )}
    </div>
  )
}
