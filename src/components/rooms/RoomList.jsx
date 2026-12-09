import React, { useState, useEffect, useMemo, useCallback } from 'react'
import {
  Plus,
  Search,
  ArrowUpDown,
  Filter,
  Layers,
  X,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react'
import { buildOccupancyMap } from '../../utils/allocation-engine'
import { useRooms } from '../../hooks/useRooms'
import { useOrganizers } from '../../hooks/useOrganizers'
import { useAuth } from '../../hooks/useAuth'
import { useToast } from '../../hooks/useToast'
import { debounce, formatFloor, isRoomMatchingOrganizer } from '../../utils/helpers'
import RoomCard from './RoomCard'
import { isRoomActiveOnDay, todayEventDay } from '../../utils/roomAvailability'
import RoomDetail from './RoomDetail'
import AddRoomModal from './AddRoomModal'
import BulkAddRoom from './BulkAddRoom'

export default function RoomList({ rooms = [], guests = [], allocations = [], selectedDay = 1, days = [], onRoomClick }) {
  const { addRoom, updateRoom, deleteRoom } = useRooms()
  const { organizers = [] } = useOrganizers()
  const { isAdmin } = useAuth()
  const { showToast } = useToast()

  const safeRooms = Array.isArray(rooms) ? rooms : []
  const safeGuests = Array.isArray(guests) ? guests : []
  const safeAllocations = Array.isArray(allocations) ? allocations : []
  const safeDays = Array.isArray(days) ? days : []

  const [searchQuery, setSearchQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [sortBy, setSortBy] = useState('number') // 'number' | 'occupancy'
  const [statusFilter, setStatusFilter] = useState('all') // 'all' | 'available' | 'full' | 'unavailable'
  const [showFilterMenu, setShowFilterMenu] = useState(false)

  const [showAddModal, setShowAddModal] = useState(false)
  const [showBulkModal, setShowBulkModal] = useState(false)
  const [editingRoom, setEditingRoom] = useState(null)
  const [selectedRoom, setSelectedRoom] = useState(null)

  // Scrubber: 0 = "All Rooms" (full list), 1..N = specific room index (1-based)
  const [sliderVal, setSliderVal] = useState(0)
  const [selectedFloor, setSelectedFloor] = useState('all')
  const [isolateRoom, setIsolateRoom] = useState(false)

  const handleRoomCardClick = (room) => {
    if (onRoomClick) {
      onRoomClick(room)
    } else {
      setSelectedRoom(room)
    }
  }

  // Debounced search
  const debouncedSetQuery = useCallback(
    debounce((val) => setDebouncedQuery(val), 250),
    []
  )

  function handleSearchChange(e) {
    setSearchQuery(e.target.value)
    debouncedSetQuery(e.target.value)
    if (e.target.value.trim() && sliderVal !== 0) {
      setSliderVal(0) // Switch to full list when actively searching
    }
  }

  function clearSearch() {
    setSearchQuery('')
    setDebouncedQuery('')
  }

  const occupancyMap = useMemo(
    () => buildOccupancyMap(safeRooms, safeGuests, safeAllocations),
    [safeRooms, safeGuests, safeAllocations]
  )

  // Rooms that count on the selected day (added by then & not blocked)
  const activeOnDayCount = useMemo(
    () => safeRooms.filter((r) => isRoomActiveOnDay(r, selectedDay)).length,
    [safeRooms, selectedDay]
  )

  // All rooms sorted numerically for the continuous slider
  const sortedRooms = useMemo(() => {
    return [...safeRooms].sort((a, b) => {
      const numA = parseInt(a.number, 10) || 0
      const numB = parseInt(b.number, 10) || 0
      if (numA !== numB) return numA - numB
      return String(a.number).localeCompare(String(b.number), undefined, { numeric: true })
    })
  }, [safeRooms])

  // Unique floors available
  const availableFloors = useMemo(() => {
    const floors = new Set(safeRooms.map((r) => r?.floor).filter(Boolean))
    return [...floors].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  }, [safeRooms])

  const hasMultipleFloors = availableFloors.length > 1

  // Lookup reserving organizer for a room
  const getOrganizerForRoom = useCallback(
    (roomNum) => {
      if (!roomNum || !Array.isArray(organizers)) return null
      return organizers.find(
        (o) => o?.status !== 'checked_out' && isRoomMatchingOrganizer(roomNum, o?.roomNumbers)
      ) || null
    },
    [organizers]
  )

  const getOrganizerNameForRoom = useCallback(
    (roomNum) => {
      return getOrganizerForRoom(roomNum)?.name || null
    },
    [getOrganizerForRoom]
  )

  // Current room selected by the slider if sliderVal > 0
  const currentSliderRoom = sliderVal > 0 ? sortedRooms[sliderVal - 1] : null
  const currentSliderOrg = currentSliderRoom ? getOrganizerForRoom(currentSliderRoom.number) : null
  const sliderPercent = sortedRooms.length > 0 ? (sliderVal / sortedRooms.length) * 100 : 0

  // Filtered rooms for list view
  const filteredRooms = useMemo(() => {
    let result = [...sortedRooms]

    // Floor filter
    if (selectedFloor !== 'all') {
      result = result.filter((room) => (room.floor || '').trim() === selectedFloor)
    }

    // Text search query
    if (debouncedQuery.trim()) {
      const q = debouncedQuery.toLowerCase().trim()
      result = result.filter(
        (room) =>
          String(room.number).toLowerCase().includes(q) ||
          (room.floor && room.floor.toLowerCase().includes(q)) ||
          (room.notes && room.notes.toLowerCase().includes(q))
      )
    }

    // Status filter
    if (statusFilter !== 'all') {
      result = result.filter((room) => {
        const activeToday = isRoomActiveOnDay(room, selectedDay)
        if (statusFilter === 'unavailable') return !activeToday
        if (!activeToday) return false
        const dayMap = occupancyMap.get(room.id)
        const regularOccupied = dayMap?.get(selectedDay)?.regularTotal ?? dayMap?.get(selectedDay)?.total ?? 0
        if (statusFilter === 'available') {
          return regularOccupied < room.capacity
        }
        if (statusFilter === 'full') {
          return regularOccupied >= room.capacity
        }
        return true
      })
    }

    // Sorting
    if (sortBy === 'occupancy') {
      result.sort((a, b) => {
        const dayMapA = occupancyMap.get(a.id)
        const dayMapB = occupancyMap.get(b.id)
        const occA = dayMapA?.get(selectedDay)?.total || 0
        const occB = dayMapB?.get(selectedDay)?.total || 0
        const pctA = a.capacity > 0 ? occA / a.capacity : 0
        const pctB = b.capacity > 0 ? occB / b.capacity : 0
        return pctB - pctA
      })
    }

    return result
  }, [sortedRooms, selectedFloor, debouncedQuery, statusFilter, sortBy, occupancyMap, selectedDay])

  const handleSliderChange = (e) => {
    const val = parseInt(e.target.value, 10)
    setSliderVal(val)
  }

  const stepSlider = (step) => {
    const nextVal = Math.max(0, Math.min(sortedRooms.length, sliderVal + step))
    setSliderVal(nextVal)
  }

  // CRUD handlers
  async function handleAddRoom(data) {
    try {
      await addRoom({ fromDay: todayEventDay(), ...data })
      showToast('Room added successfully')
      setShowAddModal(false)
    } catch {
      showToast('Failed to add room', 'error')
    }
  }

  async function handleEditRoom(data) {
    try {
      await updateRoom(editingRoom.id, data)
      showToast('Room updated successfully')
      setEditingRoom(null)
    } catch {
      showToast('Failed to update room', 'error')
    }
  }

  async function handleBulkAdd(roomsData) {
    try {
      const fromDay = todayEventDay()
      for (const roomData of roomsData) {
        await addRoom({ fromDay, ...roomData })
      }
      showToast(`${roomsData.length} rooms added successfully`)
      setShowBulkModal(false)
    } catch {
      showToast('Failed to add some rooms', 'error')
    }
  }

  const minRoomNumber = sortedRooms[0]?.number || ''
  const maxRoomNumber = sortedRooms[sortedRooms.length - 1]?.number || ''
  const isFilteredToSingle = isolateRoom && sliderVal > 0 && !debouncedQuery.trim()

  // Auto-scroll to room card when scrubbing with slider (smoothly, without destroying list)
  useEffect(() => {
    if (sliderVal === 0) {
      if (window.scrollY > 150) {
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }
    } else if (sliderVal > 0 && currentSliderRoom && !isolateRoom) {
      const el = document.getElementById(`room-card-${currentSliderRoom.number}`)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
    }
  }, [sliderVal, currentSliderRoom, isolateRoom])

  return (
    <div className="px-4 pb-24">
      {/* Top Header */}
      <div className="flex items-center justify-between mb-2 pt-1">
        <div>
          <h2 className="text-lg font-bold text-gray-900">Room Directory</h2>
          <p className="text-xs text-gray-500">
            {activeOnDayCount} room{activeOnDayCount !== 1 ? 's' : ''} on Day {selectedDay}
            {activeOnDayCount !== rooms.length && (
              <span className="text-gray-400"> · {rooms.length} total</span>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowBulkModal(true)}
          className="flex items-center gap-1 text-xs text-amber-700 bg-amber-50 font-semibold px-3 py-1.5 rounded-full border border-amber-200 hover:bg-amber-100 active:scale-95 transition-all shadow-xs"
        >
          <Layers size={13} />
          <span>Bulk Add</span>
        </button>
      </div>

      {/* ────────────────────────────────────────────────────────── */}
      {/* 📌 STICKY TOP CONTROLS (Floors, Scrubber & Search)        */}
      {/* Pinned directly under fixed TopBar (top-12 on mobile, top-14 on desktop) */}
      {/* ────────────────────────────────────────────────────────── */}
      <div className="sticky top-12 md:top-14 z-20 bg-gray-50/95 backdrop-blur-md pt-1 pb-2.5 -mx-4 px-4 border-b border-gray-200/70 shadow-2xs space-y-2 mb-3">
        {/* Floor Filter Chips */}
        {availableFloors.length > 1 && (
          <div className="flex gap-1.5 overflow-x-auto scrollbar-hide py-0.5">
            <button
              type="button"
              onClick={() => setSelectedFloor('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                selectedFloor === 'all'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
              }`}
            >
              All Floors ({rooms.length})
            </button>
            {availableFloors.map((fl) => (
              <button
                key={fl}
                type="button"
                onClick={() => setSelectedFloor(fl)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                  selectedFloor === fl
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
                }`}
              >
                {formatFloor(fl)} ({rooms.filter((r) => (r.floor || '').trim() === fl).length})
              </button>
            ))}
          </div>
        )}

        {/* 🎚️ QUICK SCRUBBER WITH DYNAMIC FLOATING POP-UP BUBBLE */}
        {sortedRooms.length > 1 && (
          <div className="bg-white border border-gray-200/90 rounded-2xl p-2.5 sm:p-3 shadow-xs">
            {/* Header info */}
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-black text-gray-800 flex items-center gap-1.5 min-w-0">
                <span>Quick Scrubber</span>
                {sliderVal === 0 ? (
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    All ({sortedRooms.length} rooms)
                  </span>
                ) : (
                  <span className="text-[10px] font-extrabold text-amber-900 bg-amber-100 px-2 py-0.5 rounded-full border border-amber-300 truncate max-w-[170px]">
                    Room {currentSliderRoom?.number} {currentSliderRoom?.floor ? `(${formatFloor(currentSliderRoom.floor)})` : ''}
                  </span>
                )}
              </span>

              <div className="flex items-center gap-1.5 shrink-0">
                {sliderVal !== 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setIsolateRoom((prev) => !prev)}
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md border transition-all ${
                        isolateRoom
                          ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                          : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border-gray-200'
                      }`}
                    >
                      {isolateRoom ? 'Show All' : 'Focus'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSliderVal(0)
                        setIsolateRoom(false)
                      }}
                      className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 hover:text-amber-800 bg-amber-50 hover:bg-amber-100 px-2 py-0.5 rounded-md border border-amber-200 transition-all"
                    >
                      <RotateCcw size={10} />
                      Reset
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Slider Track with Dynamic Floating Pop-up Bubble & Stepper Buttons */}
            <div className="flex items-center gap-2 pt-5 pb-0.5">
              <button
                type="button"
                onClick={() => stepSlider(-1)}
                disabled={sliderVal === 0}
                className="w-7 h-7 rounded-full bg-gray-50 border border-gray-200 flex items-center justify-center text-gray-700 disabled:opacity-30 disabled:cursor-not-allowed shadow-2xs active:scale-90 transition-all shrink-0"
                title="Previous Room"
              >
                <ChevronLeft size={15} />
              </button>

              <div className="relative flex-1 flex flex-col justify-center px-1">
                {/* Dynamic Floating Pop-up Bubble following thumb */}
                <div
                  className={`absolute -top-7 -translate-x-1/2 px-2 py-0.5 rounded-full text-[10px] font-extrabold shadow-md pointer-events-none transition-all duration-75 flex items-center gap-1 z-30 ${
                    sliderVal === 0
                      ? 'bg-emerald-600 text-white'
                      : currentSliderOrg
                      ? 'bg-amber-600 text-white ring-1 ring-amber-300'
                      : 'bg-gray-900 text-white'
                  }`}
                  style={{
                    left: `${Math.max(12, Math.min(88, sliderPercent))}%`,
                  }}
                >
                  <span>
                    {sliderVal === 0
                      ? 'All'
                      : `Room ${currentSliderRoom?.number}`}
                  </span>
                  <div
                    className={`absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent ${
                      sliderVal === 0
                        ? 'border-t-emerald-600'
                        : currentSliderOrg
                        ? 'border-t-amber-600'
                        : 'border-t-gray-900'
                    }`}
                  />
                </div>

                <input
                  type="range"
                  min="0"
                  max={sortedRooms.length}
                  value={sliderVal}
                  onChange={handleSliderChange}
                  style={{ touchAction: 'pan-y' }}
                  className="w-full h-2 bg-amber-100 rounded-lg appearance-none cursor-pointer accent-amber-600 focus:outline-none"
                />
                <div className="flex justify-between items-center text-[10px] text-gray-500 font-semibold mt-1 px-0.5">
                  <span className={sliderVal === 0 ? 'text-amber-700 font-bold' : ''}>
                    All ({sortedRooms.length})
                  </span>
                  <span>Room {maxRoomNumber}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => stepSlider(1)}
                disabled={sliderVal >= sortedRooms.length}
                className="w-7 h-7 rounded-full bg-gray-50 border border-gray-200 flex items-center justify-center text-gray-700 disabled:opacity-30 disabled:cursor-not-allowed shadow-2xs active:scale-90 transition-all shrink-0"
                title="Next Room"
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        )}

        {/* 🔍 SEARCH + FILTER / SORT ON THE SAME HORIZONTAL ROW */}
        <div className="relative">
          <div className="flex items-center gap-2">
            {/* Left: Compact Search Input */}
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={handleSearchChange}
                placeholder="Search room number..."
                className="w-full h-9 pl-8 pr-8 rounded-xl bg-white border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-2xs transition-all"
              />
              {searchQuery && (
                <button
                  onClick={clearSearch}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-0.5"
                  title="Clear Search"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            {/* Right: Filter & Sort Menu Button */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowFilterMenu(!showFilterMenu)}
                className={`h-9 px-2.5 rounded-xl border flex items-center gap-1.5 text-xs font-semibold shadow-2xs transition-all ${
                  statusFilter !== 'all' || sortBy !== 'number'
                    ? 'bg-amber-50 border-amber-300 text-amber-800'
                    : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
                }`}
                title="Filter and Sort options"
              >
                <SlidersHorizontal size={13} className="text-amber-600" />
                <span>{sortBy === 'occupancy' ? 'By Occ.' : statusFilter !== 'all' ? statusFilter : 'Sort & Filter'}</span>
                {(statusFilter !== 'all' || sortBy !== 'number') && (
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-600"></span>
                )}
              </button>

              {/* Filter & Sort Dropdown Popover */}
              {showFilterMenu && (
                <div className="absolute right-0 top-11 z-30 w-52 bg-white rounded-xl shadow-lg border border-gray-200 p-2.5 text-xs space-y-2.5 animate-in fade-in zoom-in-95">
                  <div>
                    <p className="font-bold text-gray-500 text-[10px] uppercase tracking-wider mb-1">
                      Sort Order
                    </p>
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setSortBy('number')
                          setShowFilterMenu(false)
                        }}
                        className={`px-2 py-1.5 rounded-lg text-left text-xs font-medium transition-all ${
                          sortBy === 'number'
                            ? 'bg-amber-600 text-white font-bold'
                            : 'bg-gray-50 text-gray-700 hover:bg-gray-100'
                        }`}
                      >
                        Room Number
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSortBy('occupancy')
                          setShowFilterMenu(false)
                        }}
                        className={`px-2 py-1.5 rounded-lg text-left text-xs font-medium transition-all ${
                          sortBy === 'occupancy'
                            ? 'bg-amber-600 text-white font-bold'
                            : 'bg-gray-50 text-gray-700 hover:bg-gray-100'
                        }`}
                      >
                        Highest Occ.
                      </button>
                    </div>
                  </div>

                  <div>
                    <p className="font-bold text-gray-500 text-[10px] uppercase tracking-wider mb-1">
                      Room Status
                    </p>
                    <div className="space-y-1">
                      {[
                        { id: 'all', label: 'All Statuses' },
                        { id: 'available', label: '🟢 Has Available Beds' },
                        { id: 'full', label: '🔴 Completely Full' },
                        { id: 'unavailable', label: `⛔ Blocked / Not Yet Added (${safeRooms.length - activeOnDayCount})` },
                      ].map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            setStatusFilter(f.id)
                            setShowFilterMenu(false)
                          }}
                          className={`w-full px-2 py-1 rounded-lg text-left text-xs font-medium transition-all ${
                            statusFilter === f.id
                              ? 'bg-amber-100 text-amber-900 font-bold'
                              : 'text-gray-700 hover:bg-gray-50'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {(statusFilter !== 'all' || sortBy !== 'number') && (
                    <button
                      type="button"
                      onClick={() => {
                        setStatusFilter('all')
                        setSortBy('number')
                        setShowFilterMenu(false)
                      }}
                      className="w-full text-center py-1 text-[11px] font-bold text-red-600 hover:bg-red-50 rounded"
                    >
                      Reset Filters
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ────────────────────────────────────────────────────────── */}
      {/* 📱 ROOM DISPLAY SECTION */}
      {/* ────────────────────────────────────────────────────────── */}
      {isFilteredToSingle && currentSliderRoom ? (
        /* MODE A: SINGLE FILTERED ROOM (When slider > 0) */
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1 text-xs text-gray-500">
            <span className="font-semibold text-gray-700">
              Filtered to Room {currentSliderRoom.number}
            </span>
            <button
              type="button"
              onClick={() => setSliderVal(0)}
              className="text-amber-600 font-bold hover:underline"
            >
              Show all {sortedRooms.length} rooms ↓
            </button>
          </div>

          <div className="transform transition-all duration-200">
            <RoomCard
              key={currentSliderRoom.id}
              room={currentSliderRoom}
              occupancyMap={occupancyMap}
              selectedDay={selectedDay}
              onClick={() => handleRoomCardClick(currentSliderRoom)}
              isHighlighted={true}
              showFloor={hasMultipleFloors}
              organizer={getOrganizerForRoom(currentSliderRoom.number)}
              organizerName={getOrganizerNameForRoom(currentSliderRoom.number)}
            />
          </div>

          <div className="text-center py-2.5 bg-amber-50/60 rounded-xl border border-amber-200/60 text-[11px] text-amber-800">
            Slide left to <strong>All</strong> to view the entire room list at once.
          </div>
        </div>
      ) : (
        /* MODE B: ALL ROOMS LIST VIEW (Default at slider 0 or search) */
        <div className="space-y-2.5">
          {filteredRooms.map((room) => (
            <RoomCard
              key={room.id}
              room={room}
              occupancyMap={occupancyMap}
              selectedDay={selectedDay}
              onClick={() => handleRoomCardClick(room)}
              isHighlighted={currentSliderRoom?.number === room.number}
              showFloor={hasMultipleFloors}
              organizer={getOrganizerForRoom(room.number)}
              organizerName={getOrganizerNameForRoom(room.number)}
            />
          ))}

          {filteredRooms.length === 0 && (
            <div className="text-center py-12 bg-white rounded-2xl border border-gray-100 p-6">
              <p className="text-3xl mb-2">🏠</p>
              <p className="text-sm font-semibold text-gray-700">No rooms match</p>
              <p className="text-xs text-gray-400 mt-1">
                Try clearing your search query or status filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  clearSearch()
                  setStatusFilter('all')
                  setSortBy('number')
                  setSliderVal(0)
                }}
                className="mt-3 px-3 py-1.5 text-xs font-semibold bg-amber-50 text-amber-700 rounded-lg hover:bg-amber-100"
              >
                Reset All Filters
              </button>
            </div>
          )}
        </div>
      )}

      {/* Floating Add Room Button (Accessible to all rooms users) */}
      <button
        type="button"
        onClick={() => setShowAddModal(true)}
        className="fixed right-4 bottom-20 z-20 flex items-center gap-1.5 bg-amber-600 text-white text-xs font-bold px-4 py-3 rounded-full shadow-lg hover:bg-amber-700 active:scale-95 transition-all"
      >
        <Plus size={16} />
        <span>Add Room</span>
      </button>

      {/* Modals */}
      {selectedRoom && (
        <RoomDetail
          room={selectedRoom}
          occupancyMap={occupancyMap}
          guests={guests}
          allocations={allocations}
          days={days}
          selectedDay={selectedDay}
          onClose={() => setSelectedRoom(null)}
          onEdit={(room) => {
            setSelectedRoom(null)
            setEditingRoom(room)
          }}
          onDelete={async (roomId) => {
            try {
              await deleteRoom(roomId)
              showToast('Room deleted')
              setSelectedRoom(null)
            } catch {
              showToast('Failed to delete room', 'error')
            }
          }}
        />
      )}

      {showAddModal && (
        <AddRoomModal
          days={safeDays}
          isOpen={true}
          onClose={() => setShowAddModal(false)}
          onSave={handleAddRoom}
          existingRooms={rooms}
        />
      )}

      {editingRoom && (
        <AddRoomModal
          days={safeDays}
          isOpen={true}
          room={editingRoom}
          onClose={() => setEditingRoom(null)}
          onSave={handleEditRoom}
          existingRooms={rooms}
        />
      )}

      {showBulkModal && (
        <BulkAddRoom
          isOpen={true}
          onClose={() => setShowBulkModal(false)}
          onSave={handleBulkAdd}
          existingRooms={rooms}
        />
      )}
    </div>
  )
}
