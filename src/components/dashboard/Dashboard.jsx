import React, { useState, useMemo } from 'react'
import {
  LogIn,
  LogOut,
  AlertTriangle,
  Grid,
  Bed,
  Phone,
  MessageCircle,
  ExternalLink,
  ChevronRight,
  Sparkles,
  X,
} from 'lucide-react'
import { buildOccupancyMap, getDayStats, findUnallocatedGuests } from '../../utils/allocation-engine'
import { formatPhone, telLink, whatsappLink } from '../../utils/helpers'
import { roomsForDay } from '../../utils/roomAvailability'
import StatsCards from './StatsCards'
import RoomGrid from './RoomGrid'
import ArrivalDeparture from './ArrivalDeparture'
import AllocateGuestModal from '../guests/AllocateGuestModal'
import Modal from '../common/Modal'

/**
 * Dashboard — Mobile-optimized dashboard with 2x2 stats,
 * big section touch buttons, immediate Room Overview, and dedicated views/modals.
 */
export default function Dashboard({
  selectedDay,
  days,
  rooms,
  guests,
  allocations,
  organizers = [],
  onRoomClick,
  onGuestClick,
}) {
  // Active Section switcher: 'rooms' (default) | 'arrivals' | 'departures' | 'unallocated'
  const [activeSection, setActiveSection] = useState('rooms')

  // Dedicated Modals state (can also be opened as popups)
  const [modalView, setModalView] = useState(null) // null | 'arrivals' | 'departures' | 'unallocated'
  const [guestToAllocate, setGuestToAllocate] = useState(null)

  const occupancyMap = useMemo(
    () => buildOccupancyMap(rooms, guests, allocations),
    [rooms, guests, allocations]
  )

  // Rooms that count on the selected day (added by then and not blocked)
  const dayRooms = useMemo(
    () => roomsForDay(rooms, selectedDay, occupancyMap),
    [rooms, selectedDay, occupancyMap]
  )

  const stats = useMemo(
    () => getDayStats(selectedDay, rooms, occupancyMap, organizers),
    [selectedDay, rooms, occupancyMap, organizers]
  )

  const arrivals = useMemo(
    () =>
      guests.filter(
        (g) => g.arrivalDay === selectedDay && g.status !== 'cancelled'
      ),
    [guests, selectedDay]
  )

  const departures = useMemo(
    () =>
      guests.filter(
        (g) => g.departureDay === selectedDay && g.status !== 'cancelled'
      ),
    [guests, selectedDay]
  )

  const unallocatedGuests = useMemo(
    () => findUnallocatedGuests(guests, allocations),
    [guests, allocations]
  )

  const currentDayObj = useMemo(
    () => days.find((d) => d.dayNum === selectedDay) || { label: `Day ${selectedDay}`, shortLabel: `Day ${selectedDay}` },
    [days, selectedDay]
  )

  return (
    <div className="pb-12 space-y-4">
      {/* ────────────────────────────────────────────────────────── */}
      {/* 📊 1. 2x2 METRICS GRID                                    */}
      {/* ────────────────────────────────────────────────────────── */}
      <StatsCards stats={stats} />

      {/* ────────────────────────────────────────────────────────── */}
      {/* 🔘 2. BIG SECTION TOUCH BUTTONS (SWITCHES DEDICATED VIEW)  */}
      {/* ────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {/* 1. Room Overview (Default Hero) */}
        <button
          type="button"
          onClick={() => setActiveSection('rooms')}
          className={`flex items-center gap-2.5 p-3 rounded-2xl border text-left transition-all shadow-xs ${
            activeSection === 'rooms'
              ? 'bg-amber-600 text-white border-amber-600 ring-2 ring-amber-600/20'
              : 'bg-white border-gray-200/90 text-gray-800 hover:bg-gray-50'
          }`}
        >
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              activeSection === 'rooms'
                ? 'bg-white/20 text-white'
                : 'bg-amber-50 text-amber-600'
            }`}
          >
            <Grid size={18} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold truncate">Room Overview</p>
            <p
              className={`text-[10px] font-medium truncate ${
                activeSection === 'rooms' ? 'text-amber-100' : 'text-gray-400'
              }`}
            >
              {dayRooms.length} rooms
            </p>
          </div>
        </button>

        {/* 2. Arrivals Today */}
        <button
          type="button"
          onClick={() => setActiveSection('arrivals')}
          className={`flex items-center gap-2.5 p-3 rounded-2xl border text-left transition-all shadow-xs ${
            activeSection === 'arrivals'
              ? 'bg-green-600 text-white border-green-600 ring-2 ring-green-600/20'
              : 'bg-white border-gray-200/90 text-gray-800 hover:bg-gray-50'
          }`}
        >
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              activeSection === 'arrivals'
                ? 'bg-white/20 text-white'
                : 'bg-green-50 text-green-600'
            }`}
          >
            <LogIn size={18} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold truncate">Arrivals Today</p>
            <p
              className={`text-[10px] font-semibold truncate ${
                activeSection === 'arrivals'
                  ? 'text-green-100'
                  : arrivals.length > 0
                  ? 'text-green-600'
                  : 'text-gray-400'
              }`}
            >
              {arrivals.length} arriving
            </p>
          </div>
        </button>

        {/* 3. Departures Today */}
        <button
          type="button"
          onClick={() => setActiveSection('departures')}
          className={`flex items-center gap-2.5 p-3 rounded-2xl border text-left transition-all shadow-xs ${
            activeSection === 'departures'
              ? 'bg-red-600 text-white border-red-600 ring-2 ring-red-600/20'
              : 'bg-white border-gray-200/90 text-gray-800 hover:bg-gray-50'
          }`}
        >
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              activeSection === 'departures'
                ? 'bg-white/20 text-white'
                : 'bg-red-50 text-red-500'
            }`}
          >
            <LogOut size={18} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold truncate">Departures</p>
            <p
              className={`text-[10px] font-semibold truncate ${
                activeSection === 'departures'
                  ? 'text-red-100'
                  : departures.length > 0
                  ? 'text-red-500'
                  : 'text-gray-400'
              }`}
            >
              {departures.length} departing
            </p>
          </div>
        </button>

        {/* 4. Unallocated Guests */}
        <button
          type="button"
          onClick={() => setActiveSection('unallocated')}
          className={`flex items-center gap-2.5 p-3 rounded-2xl border text-left transition-all shadow-xs ${
            activeSection === 'unallocated'
              ? 'bg-rose-600 text-white border-rose-600 ring-2 ring-rose-600/20'
              : 'bg-white border-gray-200/90 text-gray-800 hover:bg-gray-50'
          }`}
        >
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              activeSection === 'unallocated'
                ? 'bg-white/20 text-white'
                : unallocatedGuests.length > 0
                ? 'bg-rose-50 text-rose-600'
                : 'bg-gray-100 text-gray-400'
            }`}
          >
            <AlertTriangle size={18} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold truncate">Unallocated</p>
            <p
              className={`text-[10px] font-semibold truncate ${
                activeSection === 'unallocated'
                  ? 'text-rose-100'
                  : unallocatedGuests.length > 0
                  ? 'text-rose-600'
                  : 'text-gray-400'
              }`}
            >
              {unallocatedGuests.length > 0
                ? `${unallocatedGuests.length} need room`
                : 'All assigned'}
            </p>
          </div>
        </button>
      </div>

      {/* ────────────────────────────────────────────────────────── */}
      {/* 📍 3. DEDICATED VIEW AREA                                  */}
      {/* ────────────────────────────────────────────────────────── */}

      {/* VIEW A: ROOM OVERVIEW (DEFAULT & PROMINENT) */}
      {activeSection === 'rooms' && (
        <div className="space-y-3">
          {/* Room Grid */}
          <RoomGrid
            rooms={dayRooms}
            occupancyMap={occupancyMap}
            selectedDay={selectedDay}
            onRoomClick={onRoomClick}
          />
        </div>
      )}

      {/* VIEW B: ARRIVALS TODAY */}
      {activeSection === 'arrivals' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500">
              Arrivals on {currentDayObj.label}
            </span>
            <button
              type="button"
              onClick={() => setModalView('arrivals')}
              className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200 hover:bg-amber-100"
            >
              <ExternalLink size={12} />
              Open Modal View
            </button>
          </div>

          <ArrivalDeparture
            title="Arrivals Today"
            icon={<LogIn size={18} className="text-green-600" />}
            guests={arrivals}
            rooms={rooms}
            allocations={allocations}
            emptyMessage={`No arrivals scheduled for ${currentDayObj.label}`}
            onGuestClick={onGuestClick}
          />
        </div>
      )}

      {/* VIEW C: DEPARTURES TODAY */}
      {activeSection === 'departures' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500">
              Departures on {currentDayObj.label}
            </span>
            <button
              type="button"
              onClick={() => setModalView('departures')}
              className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200 hover:bg-amber-100"
            >
              <ExternalLink size={12} />
              Open Modal View
            </button>
          </div>

          <ArrivalDeparture
            title="Departures Today"
            icon={<LogOut size={18} className="text-red-500" />}
            guests={departures}
            rooms={rooms}
            allocations={allocations}
            emptyMessage={`No departures scheduled for ${currentDayObj.label}`}
            onGuestClick={onGuestClick}
          />
        </div>
      )}

      {/* VIEW D: UNALLOCATED GUESTS */}
      {activeSection === 'unallocated' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <div>
              <h3 className="text-sm font-bold text-gray-900">
                ⚠️ Unallocated Guests ({unallocatedGuests.length})
              </h3>
              <p className="text-[11px] text-gray-500">
                Registered guests who haven't been assigned a room yet
              </p>
            </div>
          </div>

          {unallocatedGuests.length === 0 ? (
            <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center">
              <p className="text-3xl mb-1">🎉</p>
              <p className="text-sm font-bold text-gray-800">All Guests Allocated!</p>
              <p className="text-xs text-gray-400 mt-1">
                Every registered family has a room assigned.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {unallocatedGuests.map((guest) => (
                <div
                  key={guest.id}
                  className="bg-white rounded-2xl border border-rose-100 shadow-xs p-3.5 flex items-center justify-between gap-3"
                >
                  <div
                    className="min-w-0 flex-1 cursor-pointer"
                    onClick={() => onGuestClick && onGuestClick(guest)}
                  >
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-sm font-bold text-gray-900 truncate">
                        {guest.name}
                      </p>
                      <span className="text-[11px] font-semibold text-gray-600 bg-gray-100 px-1.5 py-0.2 rounded-md shrink-0">
                        👥 {guest.memberCount} members
                      </span>
                      {guest.familyTag && (
                        <span className="text-[10px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.2 rounded-md">
                          {guest.familyTag}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-gray-400 mt-1">
                      Day {guest.arrivalDay}–{guest.departureDay}
                      {guest.phone && ` · ${formatPhone(guest.phone)}`}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setGuestToAllocate(guest)}
                    className="shrink-0 inline-flex items-center gap-1 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 px-3 py-2 rounded-xl shadow-xs active:scale-95 transition-all"
                  >
                    <Bed size={13} />
                    Allocate Room
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ────────────────────────────────────────────────────────── */}
      {/* 📱 4. DEDICATED POPUP MODALS                               */}
      {/* ────────────────────────────────────────────────────────── */}

      {/* Arrivals Modal */}
      {modalView === 'arrivals' && (
        <Modal
          isOpen={true}
          onClose={() => setModalView(null)}
          title={`🧳 Arrivals Today (${arrivals.length})`}
        >
          <div className="max-h-[75vh] overflow-y-auto pr-1">
            <p className="text-xs text-gray-500 mb-3">
              Guests scheduled to arrive on {currentDayObj.label}. Tap a guest or call directly.
            </p>
            <ArrivalDeparture
              title="Arrivals List"
              icon={<LogIn size={16} className="text-green-600" />}
              guests={arrivals}
              rooms={rooms}
              allocations={allocations}
              emptyMessage={`No arrivals scheduled for ${currentDayObj.label}`}
              onGuestClick={(guest) => {
                setModalView(null)
                if (onGuestClick) onGuestClick(guest)
              }}
            />
          </div>
        </Modal>
      )}

      {/* Departures Modal */}
      {modalView === 'departures' && (
        <Modal
          isOpen={true}
          onClose={() => setModalView(null)}
          title={`👋 Departures Today (${departures.length})`}
        >
          <div className="max-h-[75vh] overflow-y-auto pr-1">
            <p className="text-xs text-gray-500 mb-3">
              Guests scheduled to depart on {currentDayObj.label}.
            </p>
            <ArrivalDeparture
              title="Departures List"
              icon={<LogOut size={16} className="text-red-500" />}
              guests={departures}
              rooms={rooms}
              allocations={allocations}
              emptyMessage={`No departures scheduled for ${currentDayObj.label}`}
              onGuestClick={(guest) => {
                setModalView(null)
                if (onGuestClick) onGuestClick(guest)
              }}
            />
          </div>
        </Modal>
      )}

      {/* Unallocated Guests Modal */}
      {modalView === 'unallocated' && (
        <Modal
          isOpen={true}
          onClose={() => setModalView(null)}
          title={`⚠️ Unallocated Guests (${unallocatedGuests.length})`}
        >
          <div className="max-h-[75vh] overflow-y-auto pr-1 space-y-2">
            <p className="text-xs text-gray-500 mb-2">
              Tap "Allocate Room" to assign a room with capacity fit recommendations.
            </p>
            {unallocatedGuests.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-3xl mb-1">🎉</p>
                <p className="text-sm font-bold text-gray-800">All Guests Allocated!</p>
              </div>
            ) : (
              unallocatedGuests.map((guest) => (
                <div
                  key={guest.id}
                  className="bg-gray-50 rounded-xl p-3 border border-gray-200 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-gray-900 truncate">{guest.name}</p>
                    <p className="text-[11px] text-gray-500">
                      👥 {guest.memberCount} · Day {guest.arrivalDay}–{guest.departureDay}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setModalView(null)
                      setGuestToAllocate(guest)
                    }}
                    className="shrink-0 text-xs font-bold text-white bg-amber-600 px-3 py-1.5 rounded-lg shadow-xs hover:bg-amber-700"
                  >
                    Allocate
                  </button>
                </div>
              ))
            )}
          </div>
        </Modal>
      )}

      {/* Dedicated Smart Room Allocation Modal */}
      {guestToAllocate && (
        <AllocateGuestModal
          isOpen={true}
          onClose={() => setGuestToAllocate(null)}
          guest={guestToAllocate}
          onAllocateSuccess={() => setGuestToAllocate(null)}
        />
      )}
    </div>
  )
}
