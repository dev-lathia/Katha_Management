import { useState, useMemo, useContext, useCallback } from 'react'
import { Search, X, Plus } from 'lucide-react'
import GuestCard from './GuestCard'
import GuestDetail from './GuestDetail'
import AddGuestModal from './AddGuestModal'
import AllocateGuestModal from './AllocateGuestModal'
import { DataContext, ToastContext } from '../../App'
import { findUnallocatedGuests } from '../../utils/allocation-engine'
import { debounce } from '../../utils/helpers'

export default function GuestList({ guests = [], rooms = [], allocations = [], selectedDay, days, onGuestClick }) {
  const {
    addGuest,
    updateGuest,
    deleteGuest,
    allocateGuest,
    updateAllocationsStayDates,
  } = useContext(DataContext)
  const { showToast } = useContext(ToastContext)

  const [search, setSearch] = useState('')
  const [activeFilter, setActiveFilter] = useState('All')
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [editGuest, setEditGuest] = useState(null)
  const [selectedGuest, setSelectedGuest] = useState(null)
  const [allocatingGuest, setAllocatingGuest] = useState(null)

  // Map of guestId to assigned room strings for room number search
  const guestRoomsMap = useMemo(() => {
    const map = new Map()
    allocations.forEach((alloc) => {
      const room = rooms.find((r) => r.id === alloc.roomId)
      if (!room) return
      const current = map.get(alloc.guestId) || []
      current.push(`${room.number} ${room.floor || ''} ${alloc.splitLabel || ''}`)
      map.set(alloc.guestId, current)
    })
    return map
  }, [allocations, rooms])

  // Derive unique family tags from guests
  const familyTags = useMemo(() => {
    const tags = new Set()
    guests.forEach((g) => {
      if (g.familyTag) tags.add(g.familyTag)
    })
    return [...tags].sort()
  }, [guests])

  const filters = ['All', 'Unallocated', 'Checked Out', 'Confirmed', 'Tentative', 'Cancelled', ...familyTags]

  // Unallocated guest IDs for filtering
  const unallocatedIds = useMemo(() => {
    const unalloc = findUnallocatedGuests(guests, allocations)
    return new Set(unalloc.map((g) => g.id))
  }, [guests, allocations])

  // Filter guests
  const filteredGuests = useMemo(() => {
    let result = guests

    // Search filter across ALL parameters saved for that guest
    if (search.trim()) {
      const q = search.toLowerCase().trim()
      const qDigits = q.replace(/\D/g, '')

      result = result.filter((g) => {
        // Name & Head of Group
        if (g.name?.toLowerCase().includes(q)) return true
        if (g.headOfGroup?.toLowerCase().includes(q)) return true

        // Phone (search raw or formatted digits, e.g. last 4 digits)
        if (g.phone) {
          const rawPhone = String(g.phone).replace(/\D/g, '')
          if (qDigits && qDigits.length >= 2 && rawPhone.includes(qDigits)) return true
          if (String(g.phone).toLowerCase().includes(q)) return true
        }

        // Family Branch / City Tag
        if (g.familyTag?.toLowerCase().includes(q)) return true

        // Individual Family Member Names
        if (g.memberNames?.toLowerCase().includes(q)) return true
        if (g.membersList?.toLowerCase().includes(q)) return true

        // Notes & Special Preferences
        if (g.notes?.toLowerCase().includes(q)) return true

        // Coordinator who added the guest
        if (g.createdBy?.toLowerCase().includes(q)) return true

        // Status (confirmed, tentative, cancelled, checked_in)
        if (g.status?.toLowerCase().includes(q)) return true

        // Arrival & Departure timings
        if (g.arrivalTime?.toLowerCase().includes(q)) return true
        if (g.departureTime?.toLowerCase().includes(q)) return true

        // Stay days (e.g. "day 2", "day 4")
        const stayStr = `day ${g.arrivalDay} day ${g.departureDay}`
        if (stayStr.includes(q)) return true

        // Allocated Room numbers, floors, or split labels
        const assignedRoomInfo = guestRoomsMap.get(g.id)
        if (assignedRoomInfo && assignedRoomInfo.some((rInfo) => rInfo.toLowerCase().includes(q))) {
          return true
        }

        return false
      })
    }

    // Category filter
    if (activeFilter === 'Unallocated') {
      result = result.filter((g) => unallocatedIds.has(g.id))
    } else if (activeFilter === 'Checked Out') {
      result = result.filter((g) => g.status === 'checked_out')
    } else if (activeFilter === 'Confirmed') {
      result = result.filter((g) => g.status === 'confirmed')
    } else if (activeFilter === 'Tentative') {
      result = result.filter((g) => g.status === 'tentative')
    } else if (activeFilter === 'Cancelled') {
      result = result.filter((g) => g.status === 'cancelled')
    } else if (activeFilter !== 'All') {
      // Family tag filter
      result = result.filter((g) => g.familyTag === activeFilter)
    }

    return result
  }, [guests, search, activeFilter, unallocatedIds])

  // Totals
  const totalGuests = filteredGuests.length
  const totalMembers = filteredGuests.reduce((sum, g) => sum + (g.memberCount || 1), 0)

  const handleSaveGuest = async (data) => {
    try {
      const { andAllocate, ...guestData } = data
      if (editGuest) {
        await updateGuest(editGuest.id, guestData)
        if (
          updateAllocationsStayDates &&
          (editGuest.arrivalDay !== guestData.arrivalDay || editGuest.departureDay !== guestData.departureDay)
        ) {
          await updateAllocationsStayDates(editGuest.id, guestData.arrivalDay, guestData.departureDay)
        }
        showToast('Guest updated and all room schedules synced!', 'success')
        setAddModalOpen(false)
        setEditGuest(null)
      } else {
        const createdGuest = await addGuest(guestData)
        setAddModalOpen(false)
        setEditGuest(null)
        if (andAllocate && createdGuest) {
          setAllocatingGuest(createdGuest)
        } else {
          showToast('Guest registered successfully!', 'success')
        }
      }
    } catch (err) {
      showToast('Error saving guest', 'error')
    }
  }

  const handleEditGuest = (guest) => {
    setSelectedGuest(null)
    setEditGuest(guest)
    setAddModalOpen(true)
  }

  const handleGuestClick = (guest) => {
    if (onGuestClick) {
      onGuestClick(guest)
    } else {
      setSelectedGuest(guest)
    }
  }

  return (
    <div className="pb-24">
      {/* Header stats */}
      <div className="pt-2 pb-1 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-gray-900">Visiting Guests</h2>
          <p className="text-sm text-gray-500 font-medium">
            {totalGuests} {totalGuests === 1 ? 'Family' : 'Families'} · {totalMembers} {totalMembers === 1 ? 'Member' : 'Members'}
          </p>
        </div>
      </div>

      {/* Search bar */}
      <div className="py-2">
        <div className="relative">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <input
            type="text"
            placeholder="Search name, phone, tag…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-9 py-2.5 rounded-lg bg-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 transition-all duration-200"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Filter chips */}
      <div className="pb-2 overflow-x-auto scrollbar-hide">
        <div className="flex gap-2">
          {filters.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setActiveFilter(f)}
              className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 ${
                activeFilter === f
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {f}
              {f === 'Unallocated' && unallocatedIds.size > 0 && (
                <span className="ml-1 text-[10px]">({unallocatedIds.size})</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Guest list */}
      <div className="flex flex-col gap-3 mt-2">
        {filteredGuests.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            <p className="text-4xl mb-2">🔍</p>
            <p className="text-sm">No guests found</p>
          </div>
        ) : (
          filteredGuests.map((guest) => (
            <GuestCard
              key={guest.id}
              guest={guest}
              allocations={allocations}
              onClick={handleGuestClick}
            />
          ))
        )}
      </div>

      {/* Floating Add Button */}
      <button
        type="button"
        onClick={() => {
          setEditGuest(null)
          setAddModalOpen(true)
        }}
        className="fixed bottom-20 right-4 z-30 w-14 h-14 bg-amber-600 text-white rounded-full shadow-lg flex items-center justify-center hover:bg-amber-700 active:scale-95 transition-all duration-200"
      >
        <Plus size={28} />
      </button>

      {/* Add/Edit Guest Modal */}
      <AddGuestModal
        isOpen={addModalOpen}
        onClose={() => {
          setAddModalOpen(false)
          setEditGuest(null)
        }}
        guest={editGuest}
        onSave={handleSaveGuest}
        days={days}
        currentDay={selectedDay}
        existingTags={familyTags}
      />

      {/* Guest Detail Modal */}
      {selectedGuest && (
        <GuestDetail
          guest={selectedGuest}
          days={days}
          allocations={allocations}
          onClose={() => setSelectedGuest(null)}
          onEdit={handleEditGuest}
          onOpenAllocate={(g) => {
            setSelectedGuest(null)
            setAllocatingGuest(g)
          }}
        />
      )}

      {/* Smart Allocate Modal */}
      {allocatingGuest && (
        <AllocateGuestModal
          isOpen={!!allocatingGuest}
          guest={allocatingGuest}
          onClose={() => setAllocatingGuest(null)}
        />
      )}
    </div>
  )
}
