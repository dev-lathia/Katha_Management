import React, { useState, useMemo, useContext } from 'react'
import {
  X,
  Share2,
  Pencil,
  Trash2,
  UserMinus,
  UserPlus,
  MapPin,
  Users,
  StickyNote,
  Check,
  ArrowRightLeft,
  ArrowRight,
  ExternalLink,
  Crown,
  Search,
} from 'lucide-react'
import { getRoomAvailability, findUnallocatedGuests } from '../../utils/allocation-engine'
import { copyToClipboard, shareText, formatFloor, isRoomMatchingOrganizer } from '../../utils/helpers'
import { playSuccess, playTap } from '../../utils/audio'
import { useRooms } from '../../hooks/useRooms'
import { useAuth } from '../../hooks/useAuth'
import { useToast } from '../../hooks/useToast'
import useScrollLock from '../../hooks/useScrollLock'
import {
  roomFromDay,
  roomBlockedFromDay,
  roomStatusOnDay,
  todayEventDay,
} from '../../utils/roomAvailability'
import { DataContext } from '../../App'

/**
 * CapacityBar — visual bar for a day's occupancy.
 */
function CapacityBar({ occupied, capacity }) {
  const pct = capacity > 0 ? Math.min((occupied / capacity) * 100, 100) : 0
  const barColor =
    pct >= 100 ? 'bg-green-500' : pct >= 50 ? 'bg-amber-400' : pct > 0 ? 'bg-orange-400' : 'bg-gray-200'

  return (
    <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
      <div
        className={`h-full rounded-full transition-all duration-300 ${barColor}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

/**
 * ConfirmDialog — simple inline confirmation.
 */
function ConfirmDialog({ message, onConfirm, onCancel }) {
  return (
    <div className="bg-red-50 border border-red-200 rounded-lg p-3 space-y-3">
      <p className="text-sm text-red-700">{message}</p>
      <div className="flex gap-2">
        <button
          onClick={onCancel}
          className="flex-1 h-9 rounded-lg border border-gray-200 text-sm text-gray-600
            hover:bg-gray-50 transition-all duration-200"
        >
          Cancel
        </button>
        <button
          onClick={onConfirm}
          className="flex-1 h-9 rounded-lg bg-red-600 text-white text-sm font-medium
            hover:bg-red-700 transition-all duration-200"
        >
          Delete
        </button>
      </div>
    </div>
  )
}

/**
 * RoomDetail — Full-size modal showing room details with 7-day timeline.
 * @param {{
 *   room: object,
 *   days: Array,
 *   guests: Array,
 *   allocations: Array,
 *   occupancyMap: Map,
 *   onClose: () => void,
 *   onDeallocate: (allocId: string) => void
 * }} props
 */
export default function RoomDetail({
  room,
  rooms = [],
  days = [],
  guests = [],
  allocations = [],
  occupancyMap,
  organizers = [],
  onClose,
  onDeallocate,
  onGuestClick,
  onMoveGuest,
}) {
  useScrollLock(Boolean(room))
  const { updateRoom, deleteRoom } = useRooms()
  const { isAdmin, user } = useAuth()
  const { showToast } = useToast()
  const contextData = useContext(DataContext)

  // Latest copy of this room (so Block / Unblock shows instantly)
  const liveRoom =
    (rooms.length ? rooms : contextData?.rooms || []).find((r) => r.id === room?.id) || room
  const blockedFrom = roomBlockedFromDay(liveRoom)
  const firstDay = roomFromDay(liveRoom)
  const [showBlockForm, setShowBlockForm] = useState(false)
  const [blockDay, setBlockDay] = useState(() => Math.max(firstDay, todayEventDay()))
  const [blockReason, setBlockReason] = useState('')
  const [blockSaving, setBlockSaving] = useState(false)

  // Guests still allocated to this room on/after the chosen block day
  const guestsAfterBlock = useMemo(() => {
    const names = new Set()
    ;(allocations || []).forEach((a) => {
      if (a.roomId !== room?.id || (Number(a.toDay) || 0) < blockDay) return
      const g = guests.find((x) => x.id === a.guestId)
      names.add(g?.name || 'Guest')
    })
    return [...names]
  }, [allocations, guests, room?.id, blockDay])

  async function handleBlockRoom() {
    setBlockSaving(true)
    try {
      await updateRoom(room.id, {
        blocked: true,
        blockedFromDay: Number(blockDay) || 1,
        blockReason: blockReason.trim(),
        blockedAt: new Date().toISOString(),
        blockedBy: user?.name || 'Team',
      })
      showToast(`Room ${liveRoom.number} blocked from Day ${blockDay}`, 'success')
      setShowBlockForm(false)
      setBlockReason('')
    } catch {
      showToast('Failed to block room', 'error')
    } finally {
      setBlockSaving(false)
    }
  }

  async function handleUnblockRoom() {
    if (!window.confirm(`Unblock Room ${liveRoom.number}? It will count again on all days from Day ${firstDay}.`)) return
    try {
      await updateRoom(room.id, {
        blocked: false,
        blockedFromDay: null,
        blockReason: '',
        unblockedAt: new Date().toISOString(),
        unblockedBy: user?.name || 'Team',
      })
      showToast(`Room ${liveRoom.number} is active again`, 'success')
    } catch {
      showToast('Failed to unblock room', 'error')
    }
  }
  const allocateGuestFn = contextData?.allocateGuest
  const deallocateGuestFn = onDeallocate || contextData?.deallocateGuest

  const [isEditing, setIsEditing] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [editData, setEditData] = useState({
    number: room?.number || '',
    capacity: room?.capacity || 0,
    floor: room?.floor || '',
    notes: room?.notes || '',
  })

  // Add / Remove Guest in this room state
  const [showAddGuestModal, setShowAddGuestModal] = useState(false)
  const [selectedGuestToAdd, setSelectedGuestToAdd] = useState(null)
  const [searchGuestQuery, setSearchGuestQuery] = useState('')
  const [addMembersCount, setAddMembersCount] = useState(1)
  const [addFromDay, setAddFromDay] = useState(1)
  const [addToDay, setAddToDay] = useState(days?.length || 7)
  const [addExtraBeds, setAddExtraBeds] = useState(0)
  const [addSplitLabel, setAddSplitLabel] = useState('')
  const [confirmDeallocId, setConfirmDeallocId] = useState(null)

  // Check if room is reserved for a core organizer / host family
  const reservingOrganizer = useMemo(() => {
    if (!room?.number || !Array.isArray(organizers)) return null
    return organizers.find(
      (org) => org?.status !== 'checked_out' && isRoomMatchingOrganizer(room.number, org?.roomNumbers)
    )
  }, [room?.number, organizers])

  // Confirmation modal state for host room operations
  const [hostConfirmAction, setHostConfirmAction] = useState(null)

  const unallocatedGuests = useMemo(() => {
    return findUnallocatedGuests(guests, allocations)
  }, [guests, allocations])

  const unallocatedIds = useMemo(() => {
    return new Set(unallocatedGuests.map((g) => g.id))
  }, [unallocatedGuests])

  const filteredGuestsToAdd = useMemo(() => {
    if (!searchGuestQuery.trim()) {
      return [...guests].sort((a, b) => {
        const aUn = unallocatedIds.has(a.id) ? 0 : 1
        const bUn = unallocatedIds.has(b.id) ? 0 : 1
        return aUn - bUn
      })
    }
    const q = searchGuestQuery.toLowerCase().trim()
    return guests.filter((g) => {
      return (
        g.name?.toLowerCase().includes(q) ||
        g.phone?.includes(q) ||
        g.familyTag?.toLowerCase().includes(q) ||
        g.headOfGroup?.toLowerCase().includes(q)
      )
    })
  }, [guests, unallocatedIds, searchGuestQuery])

  const handleSelectGuestToAdd = (g) => {
    setSelectedGuestToAdd(g)
    setAddFromDay(g.arrivalDay || 1)
    setAddToDay(g.departureDay || g.arrivalDay || 1)
    const guestAllocs = allocations.filter((a) => a.guestId === g.id)
    const totalAllocated = guestAllocs.reduce((sum, a) => sum + (Number(a.memberCount) || 1), 0)
    const remaining = Math.max(1, (g.memberCount || 1) - totalAllocated)
    setAddMembersCount(remaining)
    setAddExtraBeds(0)
    setAddSplitLabel('')
  }

  const executeAddGuest = async () => {
    if (!selectedGuestToAdd) return
    if (!allocateGuestFn) {
      showToast('Allocation function not available', 'error')
      return
    }

    try {
      await allocateGuestFn(
        selectedGuestToAdd.id,
        room.id,
        Number(addFromDay),
        Number(addToDay),
        Number(addMembersCount),
        addSplitLabel.trim(),
        Number(addExtraBeds)
      )
      playSuccess()
      showToast(
        `Added ${selectedGuestToAdd.name} (${addMembersCount} beds) to Room ${room.number}!`,
        'success'
      )
      setShowAddGuestModal(false)
      setSelectedGuestToAdd(null)
      setSearchGuestQuery('')
      setHostConfirmAction(null)
    } catch (err) {
      console.error(err)
      showToast('Failed to add guest to room', 'error')
    }
  }

  const handleConfirmAddGuest = () => {
    if (!selectedGuestToAdd) return
    if (reservingOrganizer) {
      setHostConfirmAction({
        type: 'add_guest',
        title: 'Accommodate Guest in Host Room?',
        badgeText: `👑 Reserved for ${reservingOrganizer.name}`,
        message: `Room ${room.number} is exclusively reserved for host family "${reservingOrganizer.name}" (${reservingOrganizer.role || 'Host Family'}). Are you sure you want to accommodate ${selectedGuestToAdd.name} (${addMembersCount} member${addMembersCount !== 1 ? 's' : ''}) in this host room?`,
        confirmText: 'Yes, Accommodate Guest',
        actionClass: 'bg-amber-600 hover:bg-amber-700 text-white',
        onConfirm: executeAddGuest,
      })
      return
    }
    executeAddGuest()
  }

  const executeRemoveGuest = async (allocId, guestName) => {
    try {
      if (deallocateGuestFn) {
        await deallocateGuestFn(allocId)
        playTap()
        showToast(`Removed ${guestName || 'guest'} from Room ${room.number}`, 'success')
      }
      setConfirmDeallocId(null)
      setHostConfirmAction(null)
    } catch (err) {
      showToast('Failed to remove guest', 'error')
    }
  }

  const handleRemoveGuest = (allocId, guestName) => {
    if (reservingOrganizer) {
      setHostConfirmAction({
        type: 'remove_guest',
        title: 'Remove Guest from Host Room?',
        badgeText: `👑 Host Room ${room.number}`,
        message: `Are you sure you want to remove ${guestName || 'this guest'} from ${reservingOrganizer.name}'s room (Room ${room.number})?`,
        confirmText: 'Yes, Remove Guest',
        actionClass: 'bg-red-600 hover:bg-red-700 text-white',
        onConfirm: () => executeRemoveGuest(allocId, guestName),
      })
      return
    }
    executeRemoveGuest(allocId, guestName)
  }

  // Build day-by-day timeline data
  const timeline = useMemo(() => {
    return days.map((day) => {
      const dayMap = occupancyMap.get(room.id)
      const entry = dayMap?.get(day.dayNum)
      const occupants = entry?.occupants || []
      const totalOccupied = entry?.total || 0
      const regularOccupied = entry?.regularTotal !== undefined ? entry.regularTotal : totalOccupied
      const extraBeds = entry?.extraTotal || 0
      const available = getRoomAvailability(liveRoom, day.dayNum, occupancyMap)

      // Find relevant allocations for removal
      const dayAllocations = allocations.filter(
        (a) =>
          a.roomId === room.id &&
          day.dayNum >= a.fromDay &&
          day.dayNum <= a.toDay
      )

      return {
        ...day,
        occupants,
        totalOccupied,
        regularOccupied,
        extraBeds,
        available,
        dayAllocations,
      }
    })
  }, [days, room, liveRoom, occupancyMap, allocations])

  async function handleShare() {
    let text = `🏠 Room ${room.number} (Capacity: ${room.capacity})\n`
    if (room.floor) text += `📍 ${room.floor}\n`
    text += `\n`

    timeline.forEach((day) => {
      text += `${day.label}: ${day.totalOccupied}/${room.capacity} persons\n`
      day.occupants.forEach((g) => {
        const beds = g.allocatedCount || g.memberCount
        const extra = g.extraBeds > 0 ? ` + ${g.extraBeds} Extra Bed` : ''
        text += `  • ${g.name} (${beds} beds${extra}${g.splitLabel ? ` - ${g.splitLabel}` : ''})\n`
      })
    })

    const res = await shareText({ title: `Room ${room.number} Details`, text })
    if (res === 'shared') {
      showToast('Shared successfully!', 'success')
    } else if (res === 'copied') {
      showToast('Room details copied to clipboard!', 'success')
    }
  }

  const executeSaveEdit = async () => {
    try {
      await updateRoom(room.id, {
        number: editData.number.trim(),
        capacity: Number(editData.capacity),
        floor: editData.floor.trim(),
        notes: editData.notes.trim(),
      })
      showToast('Room updated successfully')
      setIsEditing(false)
      setHostConfirmAction(null)
    } catch {
      showToast('Failed to update room', 'error')
    }
  }

  async function handleSaveEdit() {
    const cleanNum = editData.number.trim().toLowerCase()
    const isDup = rooms.some(
      (r) => r.id !== room.id && String(r.number).trim().toLowerCase() === cleanNum
    )
    if (isDup) {
      showToast(`Room ${editData.number.trim()} already exists!`, 'error')
      return
    }

    if (reservingOrganizer) {
      setHostConfirmAction({
        type: 'edit_room',
        title: 'Update Host Room Details?',
        badgeText: `👑 Host Room ${room.number}`,
        message: `Room ${room.number} is reserved for host family "${reservingOrganizer.name}". Are you sure you want to save changes to this host room?`,
        confirmText: 'Yes, Save Changes',
        actionClass: 'bg-amber-600 hover:bg-amber-700 text-white',
        onConfirm: executeSaveEdit,
      })
      return
    }

    executeSaveEdit()
  }

  async function handleDelete() {
    try {
      await deleteRoom(room.id)
      showToast('Room deleted')
      onClose()
    } catch {
      showToast('Failed to delete room', 'error')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 transition-opacity duration-200"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl shadow-xl
        max-h-[92vh] overflow-y-auto animate-slide-up">
        {/* Header */}
        <div className="sticky top-0 bg-white z-10 border-b border-gray-100">
          <div className="flex items-center justify-between p-4">
            <h2 className="text-lg font-bold text-gray-800">
              Room {room.number}
            </h2>
            <div className="flex items-center gap-1">
              <button
                onClick={handleShare}
                className="w-9 h-9 flex items-center justify-center rounded-full
                  hover:bg-gray-100 transition-all duration-200"
                aria-label="Share"
              >
                <Share2 size={16} className="text-gray-500" />
              </button>
              <button
                type="button"
                onClick={() => setIsEditing(!isEditing)}
                className="w-9 h-9 flex items-center justify-center rounded-full
                  hover:bg-gray-100 transition-all duration-200"
                aria-label="Edit"
                title="Edit Room details"
              >
                <Pencil size={16} className="text-gray-500" />
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(true)}
                  className="w-9 h-9 flex items-center justify-center rounded-full
                    hover:bg-red-50 transition-all duration-200"
                  aria-label="Delete"
                  title="Delete Room"
                >
                  <Trash2 size={16} className="text-red-400" />
                </button>
              )}
              <button
                onClick={onClose}
                className="w-9 h-9 flex items-center justify-center rounded-full
                  hover:bg-gray-100 transition-all duration-200"
                aria-label="Close"
              >
                <X size={18} className="text-gray-500" />
              </button>
            </div>
          </div>
        </div>

        <div className="p-4 space-y-4">
          {/* Edit form (inline) */}
          {isEditing ? (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-600">Room Number</label>
                  <input
                    type="text"
                    value={editData.number}
                    onChange={(e) => setEditData({ ...editData, number: e.target.value })}
                    className="w-full h-10 px-3 mt-1 rounded-lg border border-gray-200 text-sm
                      focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600">Capacity</label>
                  <input
                    type="number"
                    value={editData.capacity}
                    onChange={(e) => setEditData({ ...editData, capacity: parseInt(e.target.value) || '' })}
                    min={1}
                    max={20}
                    className="w-full h-10 px-3 mt-1 rounded-lg border border-gray-200 text-sm
                      focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600">Floor / Block</label>
                <input
                  type="text"
                  value={editData.floor}
                  onChange={(e) => setEditData({ ...editData, floor: e.target.value })}
                  placeholder="e.g., Ground Floor"
                  className="w-full h-10 px-3 mt-1 rounded-lg border border-gray-200 text-sm
                    focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600">Notes</label>
                <textarea
                  value={editData.notes}
                  onChange={(e) => setEditData({ ...editData, notes: e.target.value })}
                  rows={2}
                  className="w-full px-3 py-2 mt-1 rounded-lg border border-gray-200 text-sm resize-none
                    focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setIsEditing(false)}
                  className="flex-1 h-9 rounded-lg border border-gray-200 text-sm text-gray-600
                    hover:bg-gray-50 transition-all duration-200"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveEdit}
                  className="flex-1 h-9 rounded-lg bg-amber-600 text-white text-sm font-medium
                    hover:bg-amber-700 transition-all duration-200 flex items-center justify-center gap-1"
                >
                  <Check size={14} />
                  Save
                </button>
              </div>
            </div>
          ) : (
            /* Room Info Summary */
            <div className="flex flex-wrap gap-3 text-sm">
              {room.floor && (
                <div className="flex items-center gap-1.5 text-gray-600">
                  <MapPin size={14} className="text-amber-600" />
                  <span>{formatFloor(room.floor)}</span>
                </div>
              )}
              <div className="flex items-center gap-1.5 text-gray-600">
                <Users size={14} className="text-amber-600" />
                <span>Capacity: {room.capacity}</span>
              </div>
              {room.notes && (
                <div className="flex items-center gap-1.5 text-gray-500 w-full">
                  <StickyNote size={14} className="text-amber-600 shrink-0" />
                  <span className="text-xs">{room.notes}</span>
                </div>
              )}
            </div>
          )}

          {/* Room availability: counts-from day + Block / Unblock (data is never deleted) */}
          {blockedFrom !== null ? (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-3 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-black text-red-800">⛔ Room blocked from Day {blockedFrom}</p>
                  <p className="text-[11px] text-red-700/90 mt-0.5">
                    Not counted or offered from Day {blockedFrom} onwards. All room details and guest
                    history are kept.
                  </p>
                  {liveRoom.blockReason && (
                    <p className="text-[11px] text-gray-700 mt-1">
                      <span className="font-semibold">Reason:</span> {liveRoom.blockReason}
                    </p>
                  )}
                  {liveRoom.blockedBy && (
                    <p className="text-[10px] text-gray-500 mt-0.5">Blocked by {liveRoom.blockedBy}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleUnblockRoom}
                  className="shrink-0 text-xs font-bold px-3 py-1.5 rounded-xl bg-white border border-red-300 text-red-700 hover:bg-red-100 active:scale-95 transition-all"
                >
                  Unblock
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-gray-600">
                  <span className="font-semibold text-gray-800">Counts from Day {firstDay}</span>
                  {firstDay > 1 ? ' (added mid-event)' : ''}
                </p>
                {!showBlockForm && (
                  <button
                    type="button"
                    onClick={() => {
                      setBlockDay(Math.max(firstDay, todayEventDay()))
                      setShowBlockForm(true)
                    }}
                    className="shrink-0 text-xs font-bold px-3 py-1.5 rounded-xl bg-white border border-red-200 text-red-700 hover:bg-red-50 active:scale-95 transition-all"
                  >
                    ⛔ Block Room
                  </button>
                )}
              </div>

              {showBlockForm && (
                <div className="space-y-2 pt-2 border-t border-gray-200 animate-fade-in">
                  <p className="text-[11px] text-gray-600">
                    Use this when the room is returned to management. It stops counting from the chosen
                    day; earlier days and all data stay as they are. You can unblock anytime.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-semibold text-gray-700">Block from</label>
                      <select
                        value={blockDay}
                        onChange={(e) => setBlockDay(Number(e.target.value))}
                        className="w-full h-9 px-2 mt-1 rounded-lg border border-gray-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-red-300"
                      >
                        {days
                          .filter((d) => d.dayNum >= firstDay)
                          .map((d) => (
                            <option key={d.dayNum} value={d.dayNum}>
                              {d.shortLabel} · {d.label}
                            </option>
                          ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-gray-700">Reason (optional)</label>
                      <input
                        type="text"
                        value={blockReason}
                        onChange={(e) => setBlockReason(e.target.value)}
                        placeholder="e.g. Returned to office"
                        className="w-full h-9 px-2 mt-1 rounded-lg border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-red-300"
                      />
                    </div>
                  </div>

                  {guestsAfterBlock.length > 0 && (
                    <p className="text-[11px] font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                      ⚠️ {guestsAfterBlock.length} guest{guestsAfterBlock.length > 1 ? 's are' : ' is'} still
                      allocated here on/after Day {blockDay}: {guestsAfterBlock.join(', ')}. Their allocation
                      stays; move them to another room if needed.
                    </p>
                  )}

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowBlockForm(false)}
                      className="flex-1 h-9 rounded-lg border border-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-100"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleBlockRoom}
                      disabled={blockSaving}
                      className="flex-1 h-9 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold disabled:opacity-60"
                    >
                      {blockSaving ? 'Blocking...' : `Block from Day ${blockDay}`}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Reserved for Core Host Banner */}
          {reservingOrganizer && (
            <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200/90 rounded-2xl p-3 shadow-2xs">
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-100 flex items-center justify-center shrink-0 text-amber-800">
                  <Crown size={16} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-black text-amber-900">👑 Reserved for Host Family</span>
                    {reservingOrganizer.role && (
                      <span className="text-[10px] font-bold text-amber-800 bg-amber-100/90 px-1.5 py-0.2 rounded border border-amber-200">
                        {reservingOrganizer.role}
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-bold text-gray-900 mt-0.5">{reservingOrganizer.name}</p>
                  {reservingOrganizer.head && (
                    <p className="text-[11px] text-gray-600">
                      Head: <strong>{reservingOrganizer.head}</strong> ({reservingOrganizer.memberCount} members)
                    </p>
                  )}
                  {reservingOrganizer.memberNames && (
                    <p className="text-[11px] text-amber-950 font-semibold mt-1 bg-white/80 px-2.5 py-1 rounded-xl border border-amber-200/80">
                      👥 <span className="font-bold text-amber-900">Members:</span> {reservingOrganizer.memberNames}
                    </p>
                  )}
                  {reservingOrganizer.notes && (
                    <p className="text-[11px] text-amber-900/80 italic mt-0.5">{reservingOrganizer.notes}</p>
                  )}
                  {reservingOrganizer.phone && (
                    <a
                      href={`tel:${reservingOrganizer.phone}`}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 underline mt-1"
                    >
                      📞 Call {reservingOrganizer.phone}
                    </a>
                  )}
                </div>
              </div>

              {/* Action: Accommodate Close Guest */}
              <div className="mt-2.5 pt-2 border-t border-amber-200/60 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-amber-900">
                  Close guests can be accommodated here
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedGuestToAdd(null)
                    setShowAddGuestModal(true)
                  }}
                  className="inline-flex items-center gap-1 text-xs font-bold px-3 py-1.5 bg-amber-600 hover:bg-amber-700 active:scale-95 text-white rounded-xl shadow-xs transition-all shrink-0"
                >
                  <UserPlus size={13} />
                  <span>+ Add Close Guest</span>
                </button>
              </div>
            </div>
          )}

          {/* Delete confirmation */}
          {showDeleteConfirm && (
            <ConfirmDialog
              message={`Are you sure you want to delete Room ${room.number}? This will also remove all allocations for this room.`}
              onConfirm={handleDelete}
              onCancel={() => setShowDeleteConfirm(false)}
            />
          )}

          {/* 7-day Timeline */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-gray-700">📅 Daily Occupancy</h3>
              <button
                type="button"
                onClick={() => {
                  setSelectedGuestToAdd(null)
                  setShowAddGuestModal(true)
                }}
                className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl active:scale-95 transition-all"
              >
                <UserPlus size={13} />
                <span>+ Add Guest</span>
              </button>
            </div>
            <div className="space-y-3">
              {timeline.map((day) => {
                const hostMemberCount = Number(reservingOrganizer?.memberCount) || 0
                const dayRegularOccupied = reservingOrganizer ? (hostMemberCount + day.regularOccupied) : day.regularOccupied

                return (
                  <div
                    key={day.dayNum}
                    className="bg-gray-50 rounded-xl p-3"
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-sm font-bold text-gray-800">
                        {day.shortLabel}
                        <span className="text-xs text-gray-400 font-normal ml-1.5">{day.label}</span>
                      </span>
                      <span className="text-xs text-gray-600 font-semibold">
                        {dayRegularOccupied}/{room.capacity} beds
                        {reservingOrganizer && (
                          <span className="text-[10px] font-bold text-amber-900 bg-amber-100/90 px-1.5 py-0.2 rounded ml-1 border border-amber-300">
                            👑 {hostMemberCount} Host
                          </span>
                        )}
                        {day.extraBeds > 0 && (
                          <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.2 rounded ml-1">
                            +{day.extraBeds} Extra Bed
                          </span>
                        )}
                        {' · '}
                        {(() => {
                          const st = roomStatusOnDay(liveRoom, day.dayNum)
                          if (st === 'blocked') return <span className="text-red-600 font-bold">⛔ Blocked</span>
                          if (st === 'notYet') return <span className="text-gray-400 font-bold">Not added yet</span>
                          return (
                            <span className={reservingOrganizer ? 'text-amber-800 font-bold' : day.available > 0 ? 'text-green-600 font-bold' : 'text-red-500 font-bold'}>
                              {reservingOrganizer ? 'Reserved' : day.available > 0 ? `${day.available} Free` : 'Full'}
                            </span>
                          )
                        })()}
                      </span>
                    </div>

                    <CapacityBar occupied={dayRegularOccupied} capacity={room.capacity} />

                    {/* Host Family Dedicated Occupancy Block for each day */}
                    {reservingOrganizer && (
                      <div className="mt-2.5 p-2.5 bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200/90 rounded-xl flex items-center justify-between gap-2 shadow-2xs">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-black text-amber-950 flex items-center gap-1">
                              <span>👑</span>
                              <span>{reservingOrganizer.name}</span>
                            </span>
                            {reservingOrganizer.role && (
                              <span className="text-[9px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.2 rounded border border-amber-200">
                                {reservingOrganizer.role}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-amber-900 font-medium mt-0.5">
                            👥 <strong>{hostMemberCount} Host Members</strong>
                            {reservingOrganizer.head && ` · Head: ${reservingOrganizer.head}`}
                            {reservingOrganizer.phone && ` · 📞 ${reservingOrganizer.phone}`}
                          </p>
                          {reservingOrganizer.memberNames && (
                            <p className="text-[10.5px] text-amber-950 font-semibold mt-1 bg-white/70 px-2 py-0.5 rounded-lg border border-amber-200/60">
                              Members: {reservingOrganizer.memberNames}
                            </p>
                          )}
                          {reservingOrganizer.notes && (
                            <p className="text-[10px] text-amber-800/80 italic mt-0.5">
                              📝 {reservingOrganizer.notes}
                            </p>
                          )}
                        </div>
                        <span className="text-[10px] font-bold text-amber-900 bg-amber-100 px-2 py-0.5 rounded-md border border-amber-300 shrink-0">
                          Host Family
                        </span>
                      </div>
                    )}

                  {day.occupants.length > 0 ? (
                    <div className="mt-2 space-y-1">
                      {day.occupants.map((guest) => {
                        const beds = guest.allocatedCount || guest.memberCount
                        const alloc =
                          day.dayAllocations.find((a) => a.id === guest.allocationId) ||
                          day.dayAllocations.find((a) => a.guestId === guest.id)

                        return (
                          <div
                            key={guest.allocationId || `${guest.id}-${day.dayNum}`}
                            className="flex items-center justify-between bg-white rounded-xl p-2 shadow-2xs border border-gray-100 gap-2"
                          >
                            <div
                              className="min-w-0 flex-1 cursor-pointer hover:opacity-80 transition-opacity"
                              onClick={() => onGuestClick && onGuestClick(guest)}
                              title="Click to view/edit guest details"
                            >
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-bold text-gray-900 truncate hover:text-amber-700">
                                  {guest.name}
                                </span>
                                {guest.headOfGroup && (
                                  <span className="text-[10px] text-gray-500 font-normal">
                                    ({guest.headOfGroup})
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] text-gray-500 font-medium block">
                                👥 {beds} person{beds !== 1 ? 's' : ''}
                                {guest.extraBeds > 0 && (
                                  <span className="text-amber-700 font-semibold ml-1">
                                    ({beds - guest.extraBeds} regular beds + {guest.extraBeds} floor mattress)
                                  </span>
                                )}
                                {guest.splitLabel && ` · "${guest.splitLabel}"`}
                              </span>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {onMoveGuest && (
                                <button
                                  type="button"
                                  onClick={() => onMoveGuest(guest)}
                                  className="p-1.5 rounded-lg text-amber-700 bg-amber-50 hover:bg-amber-100 active:scale-95 transition-all"
                                  title="Move / Switch to another room"
                                  aria-label={`Move ${guest.name} to another room`}
                                >
                                  <ArrowRightLeft size={13} />
                                </button>
                              )}
                              {alloc && (
                                confirmDeallocId === alloc.id ? (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveGuest(alloc.id, guest.name)}
                                      className="px-2 py-1 bg-red-600 text-white text-[10px] font-bold rounded-lg shadow-2xs active:scale-95"
                                    >
                                      Confirm
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeallocId(null)}
                                      className="px-1.5 py-1 bg-gray-200 text-gray-700 text-[10px] font-medium rounded-lg"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (reservingOrganizer) {
                                        handleRemoveGuest(alloc.id, guest.name)
                                      } else {
                                        setConfirmDeallocId(alloc.id)
                                      }
                                    }}
                                    className="p-1.5 rounded-lg text-red-500 bg-red-50 hover:bg-red-100 active:scale-95 transition-all"
                                    title={`Remove ${guest.name} from Room ${room.number}`}
                                    aria-label={`Remove ${guest.name}`}
                                  >
                                    <UserMinus size={13} />
                                  </button>
                                )
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : !reservingOrganizer ? (
                    <p className="text-[10px] text-gray-400 mt-1.5 italic">No occupants</p>
                  ) : null}
                </div>
              )
            })}
            </div>
          </div>
        </div>

        {/* Sub-modal: Allocate / Add Guest into this room */}
        {showAddGuestModal && (
          <div className="fixed inset-0 z-60 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="bg-white w-full sm:max-w-md sm:rounded-2xl rounded-t-2xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden animate-slide-up">
              {/* Modal Header */}
              <div className="p-4 border-b border-gray-100 bg-gradient-to-r from-amber-50 to-orange-50 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-gray-900 flex items-center gap-1.5">
                    <UserPlus size={18} className="text-amber-600" />
                    <span>Add Guest to Room {room.number}</span>
                  </h3>
                  {reservingOrganizer ? (
                    <p className="text-xs text-amber-800 font-semibold mt-0.5">
                      👑 Host Room: {reservingOrganizer.name} (Close Guest)
                    </p>
                  ) : (
                    <p className="text-xs text-gray-500 mt-0.5">
                      Capacity: {room.capacity} regular beds {room.floor ? `· ${formatFloor(room.floor)}` : ''}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddGuestModal(false)
                    setSelectedGuestToAdd(null)
                  }}
                  className="p-1.5 rounded-full text-gray-400 hover:text-gray-600 hover:bg-white transition-all"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Modal Content */}
              <div className="p-4 overflow-y-auto space-y-3.5 flex-1">
                {!selectedGuestToAdd ? (
                  /* STEP 1: Search & Select Guest */
                  <div className="space-y-2.5">
                    <div className="relative">
                      <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        type="text"
                        placeholder="Search guest by name, phone, or family tag..."
                        value={searchGuestQuery}
                        onChange={(e) => setSearchGuestQuery(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
                      />
                    </div>

                    <div className="max-h-64 overflow-y-auto space-y-1.5 divide-y divide-gray-50">
                      {filteredGuestsToAdd.length === 0 ? (
                        <p className="text-center text-xs text-gray-400 py-6">No matching guests found</p>
                      ) : (
                        filteredGuestsToAdd.map((g) => {
                          const isUnalloc = unallocatedIds.has(g.id)
                          return (
                            <button
                              key={g.id}
                              type="button"
                              onClick={() => handleSelectGuestToAdd(g)}
                              className="w-full text-left p-2.5 rounded-xl hover:bg-amber-50/70 active:bg-amber-100 transition-all flex items-center justify-between gap-2 border border-transparent hover:border-amber-200"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-xs font-bold text-gray-900">{g.name}</span>
                                  {g.headOfGroup && (
                                    <span className="text-[10px] text-gray-500 font-medium">({g.headOfGroup})</span>
                                  )}
                                  {isUnalloc && (
                                    <span className="text-[9px] font-bold text-rose-700 bg-rose-50 px-1.5 py-0.2 rounded border border-rose-200">
                                      Unallocated
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-gray-500 mt-0.5">
                                  👥 {g.memberCount} members · Stay: Day {g.arrivalDay}→{g.departureDay}
                                  {g.phone && ` · 📞 ${g.phone}`}
                                </p>
                              </div>
                              <ArrowRight size={15} className="text-amber-600 shrink-0" />
                            </button>
                          )
                        })
                      )}
                    </div>
                  </div>
                ) : (
                  /* STEP 2: Configure & Confirm Placement */
                  <div className="space-y-3.5">
                    {/* Selected Guest Card */}
                    <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-extrabold text-amber-950">{selectedGuestToAdd.name}</span>
                          {selectedGuestToAdd.headOfGroup && (
                            <span className="text-[10px] text-amber-800">({selectedGuestToAdd.headOfGroup})</span>
                          )}
                        </div>
                        <p className="text-[11px] text-amber-800 mt-0.5">
                          Total Family: {selectedGuestToAdd.memberCount} members · Stay: Day {selectedGuestToAdd.arrivalDay}→{selectedGuestToAdd.departureDay}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedGuestToAdd(null)}
                        className="text-[11px] font-bold text-amber-700 underline shrink-0 hover:text-amber-900"
                      >
                        Change
                      </button>
                    </div>

                    {/* Member Count to Place */}
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">
                        Members to Accommodate in Room {room.number}
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setAddMembersCount((prev) => Math.max(1, prev - 1))}
                          className="w-8 h-8 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold flex items-center justify-center active:scale-95"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={selectedGuestToAdd.memberCount || 20}
                          value={addMembersCount}
                          onChange={(e) => setAddMembersCount(Math.max(1, parseInt(e.target.value, 10) || 1))}
                          className="flex-1 text-center py-1.5 border border-gray-200 rounded-lg text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                        />
                        <button
                          type="button"
                          onClick={() => setAddMembersCount((prev) => prev + 1)}
                          className="w-8 h-8 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold flex items-center justify-center active:scale-95"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    {/* Stay Days */}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1">From Day</label>
                        <select
                          value={addFromDay}
                          onChange={(e) => setAddFromDay(Number(e.target.value))}
                          className="w-full py-2 px-2.5 text-xs rounded-xl border border-gray-200 bg-white font-semibold"
                        >
                          {days.map((d) => (
                            <option key={d.dayNum} value={d.dayNum}>
                              Day {d.dayNum} ({d.shortLabel})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1">To Day</label>
                        <select
                          value={addToDay}
                          onChange={(e) => setAddToDay(Number(e.target.value))}
                          className="w-full py-2 px-2.5 text-xs rounded-xl border border-gray-200 bg-white font-semibold"
                        >
                          {days.map((d) => (
                            <option key={d.dayNum} value={d.dayNum} disabled={d.dayNum < addFromDay}>
                              Day {d.dayNum} ({d.shortLabel})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Extra Floor Mattress Stepper */}
                    <div className="p-2.5 bg-gray-50 rounded-xl border border-gray-200/80 flex items-center justify-between">
                      <div>
                        <span className="text-xs font-bold text-gray-800 block">Extra Floor Mattress</span>
                        <span className="text-[10px] text-gray-500">Add mattress if room beds are full</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setAddExtraBeds((p) => Math.max(0, p - 1))}
                          className="w-6 h-6 rounded bg-gray-200 text-gray-800 font-bold flex items-center justify-center"
                        >
                          -
                        </button>
                        <span className="w-6 text-center text-xs font-bold text-amber-900">+{addExtraBeds}</span>
                        <button
                          type="button"
                          onClick={() => setAddExtraBeds((p) => Math.min(4, p + 1))}
                          className="w-6 h-6 rounded bg-amber-600 text-white font-bold flex items-center justify-center"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    {/* Split note */}
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">
                        Note / Label (Optional)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Elders only, Close family relative"
                        value={addSplitLabel}
                        onChange={(e) => setAddSplitLabel(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="p-3.5 border-t border-gray-100 bg-gray-50 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddGuestModal(false)
                    setSelectedGuestToAdd(null)
                  }}
                  className="px-3.5 py-2 text-xs font-semibold text-gray-600 bg-white hover:bg-gray-100 rounded-xl border border-gray-200"
                >
                  Cancel
                </button>
                {selectedGuestToAdd && (
                  <button
                    type="button"
                    onClick={handleConfirmAddGuest}
                    className="px-4 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 active:scale-95 rounded-xl shadow-xs transition-all flex items-center gap-1"
                  >
                    <span>Assign to Room {room.number}</span>
                    <ArrowRight size={13} />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
        {/* Host Action Confirmation Dialog Modal */}
        {hostConfirmAction && (
          <div className="fixed inset-0 z-70 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white w-full max-w-sm rounded-2xl p-5 shadow-2xl border border-amber-200/90 space-y-3.5 transform animate-scale-up">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center shrink-0 text-amber-800">
                  <Crown size={20} />
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="text-sm font-extrabold text-gray-900 leading-snug">
                    {hostConfirmAction.title}
                  </h4>
                  <span className="inline-block text-[10px] font-bold text-amber-900 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md mt-0.5">
                    {hostConfirmAction.badgeText}
                  </span>
                </div>
              </div>

              <p className="text-xs text-gray-600 leading-relaxed bg-amber-50/40 p-3 rounded-xl border border-amber-100">
                {hostConfirmAction.message}
              </p>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setHostConfirmAction(null)}
                  className="flex-1 py-2 px-3 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-100 active:scale-95 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={hostConfirmAction.onConfirm}
                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold shadow-xs active:scale-95 transition-all ${hostConfirmAction.actionClass}`}
                >
                  {hostConfirmAction.confirmText}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
