import React from 'react'
import { ChevronRight } from 'lucide-react'
import { getOccupancyStatus, formatFloor } from '../../utils/helpers'
import { roomStatusOnDay, roomStatusLabel } from '../../utils/roomAvailability'

/**
 * CapacityBar — a small bar showing occupied vs capacity.
 */
function CapacityBar({ occupied, capacity }) {
  const pct = capacity > 0 ? Math.min((occupied / capacity) * 100, 100) : 0
  const barColor =
    pct >= 100 ? 'bg-green-500' : pct >= 50 ? 'bg-amber-400' : pct > 0 ? 'bg-orange-400' : 'bg-gray-200'

  return (
    <div className="w-16 h-2 bg-gray-100 rounded-full overflow-hidden">
      <div
        className={`h-full rounded-full transition-all duration-300 ${barColor}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

/**
 * RoomCard — Individual room card in the rooms list.
 */
export default function RoomCard({
  room,
  occupancyMap,
  selectedDay,
  onClick,
  isHighlighted,
  showFloor = true,
  organizerName,
  organizer,
}) {
  const dayMap = occupancyMap?.get ? occupancyMap.get(room.id) : null
  const entry = dayMap?.get ? dayMap.get(selectedDay) : null
  const regularOccupied = entry?.regularTotal !== undefined ? entry.regularTotal : (entry?.total || 0)
  const extraBeds = entry?.extraTotal || 0
  const occupied = entry?.total || 0
  const occupants = entry?.occupants || []

  const orgObj = organizer || null
  const orgName = orgObj?.name || organizerName
  const isOrganizerReserved = Boolean(orgName)
  const hostMembers = Number(orgObj?.memberCount) || 0
  const totalBedsUsed = hostMembers > 0 ? hostMembers + regularOccupied : regularOccupied
  const status = isOrganizerReserved ? 'Reserved' : getOccupancyStatus(regularOccupied, room?.capacity || 0)

  const borderColor = isOrganizerReserved
    ? 'border-l-amber-500'
    : extraBeds > 0
    ? 'border-l-amber-600'
    : status === 'Full'
    ? 'border-l-green-500'
    : status === 'Partial'
    ? 'border-l-amber-400'
    : status === 'Empty'
    ? 'border-l-red-300'
    : 'border-l-gray-300'

  // 'active' | 'notYet' | 'blocked' for the selected day
  const dayStatus = roomStatusOnDay(room, selectedDay)
  const isInactive = dayStatus !== 'active'

  const occupantNames = occupants
    .map((g) => {
      const extra = g.extraBeds > 0 ? ` +${g.extraBeds} 🛏️` : ''
      return `${g.name} (${g.allocatedCount || g.memberCount}${extra})`
    })
    .join(', ')

  return (
    <button
      id={`room-card-${room.number}`}
      onClick={onClick}
      className={`w-full bg-white rounded-2xl shadow-xs p-3.5 sm:p-4 border border-gray-100 border-l-4 ${borderColor}
        flex items-center gap-3 text-left transition-all duration-200 scroll-mt-48 sm:scroll-mt-40
        active:scale-[0.98] active:bg-gray-50 hover:shadow-md hover:border-amber-200 ${
          isHighlighted ? 'ring-2 ring-amber-500 shadow-md bg-amber-50/40 border-amber-300' : ''
        } ${isInactive ? 'opacity-60 bg-gray-50 !border-l-gray-400' : ''}`}
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-base font-extrabold text-gray-900 tracking-tight">
            Room {room.number}
          </span>
          {showFloor && room.floor && (
            <span className="text-[10px] font-semibold bg-gray-100 text-gray-600 px-2 py-0.5 rounded-md">
              {formatFloor(room.floor)}
            </span>
          )}
          {isInactive && (
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                dayStatus === 'blocked'
                  ? 'bg-red-50 text-red-700 border-red-200'
                  : 'bg-gray-100 text-gray-600 border-gray-300'
              }`}
            >
              {dayStatus === 'blocked' ? '⛔ ' : '⏳ '}
              {roomStatusLabel(room, selectedDay)}
            </span>
          )}
        </div>
        {isOrganizerReserved ? (
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-bold text-amber-900 truncate flex items-center gap-1">
                <span>👑</span>
                <span>{orgName}</span>
              </span>
              {orgObj?.role && (
                <span className="text-[9px] font-bold text-amber-800 bg-amber-100/90 px-1.5 py-0.2 rounded border border-amber-200">
                  {orgObj.role}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-[11px] text-gray-600 flex-wrap">
              <span className="font-semibold text-amber-900">
                👥 {hostMembers > 0 ? `${hostMembers} host members` : 'Host family'}
              </span>
              {orgObj?.head && (
                <span className="text-gray-500">
                  Head: <strong>{orgObj.head}</strong>
                </span>
              )}
              {orgObj?.phone && (
                <span className="text-gray-500">
                  📞 {orgObj.phone}
                </span>
              )}
            </div>
            {orgObj?.memberNames && (
              <p className="text-[10.5px] text-gray-700 truncate">
                <span className="text-gray-400 font-medium">Members:</span> {orgObj.memberNames}
              </p>
            )}
            {orgObj?.notes && (
              <p className="text-[10px] text-amber-800/80 italic line-clamp-1">
                📝 {orgObj.notes}
              </p>
            )}
            {occupantNames ? (
              <p className="text-[11px] text-gray-700 truncate mt-0.5 font-medium">
                <span className="text-gray-400">Close Guests:</span> {occupantNames}
              </p>
            ) : null}
          </div>
        ) : occupantNames ? (
          <p className="text-xs text-gray-600 truncate mt-0.5">{occupantNames}</p>
        ) : (
          <p className="text-xs text-gray-400 italic mt-0.5">No occupants</p>
        )}
      </div>

      <div className="shrink-0 flex flex-col items-end gap-1">
        {isOrganizerReserved ? (
          <div className="flex flex-col items-end gap-1">
            <div className="flex items-center gap-1.5">
              <span className="text-xs sm:text-sm font-bold text-gray-800">
                {totalBedsUsed || hostMembers || room.capacity}/{room.capacity}
              </span>
              <span className="text-[9px] sm:text-[10px] font-bold text-amber-900 bg-amber-100/90 px-1.5 py-0.2 rounded-md border border-amber-300">
                👑 Reserved
              </span>
            </div>
            <CapacityBar occupied={totalBedsUsed || hostMembers || room.capacity} capacity={room.capacity} />
            <span className="text-[9px] text-amber-800 font-semibold">
              {hostMembers > 0 ? `${hostMembers} members` : 'Host reserved'}
            </span>
          </div>
        ) : (
          <>
            <div className="text-right">
              <span className="text-sm font-bold text-gray-800">
                {regularOccupied}/{room.capacity}
              </span>
              {extraBeds > 0 ? (
                <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded ml-1">
                  +{extraBeds} 🛏️
                </span>
              ) : (
                <span className="text-xs font-normal text-gray-400 ml-0.5">beds</span>
              )}
            </div>
            <CapacityBar occupied={regularOccupied} capacity={room.capacity} />
          </>
        )}
      </div>

      <ChevronRight size={16} className="text-gray-300 shrink-0" />
    </button>
  )
}
