import React, { useMemo, useState, useEffect } from 'react'
import {
  X,
  Sparkles,
  Bed,
  Check,
  Users,
  ArrowRight,
  AlertCircle,
  Plus,
  Trash2,
  Split,
  ChevronRight,
  ShieldAlert,
  Send,
  MessageCircle,
} from 'lucide-react'
import { useDataContext, useToastContext } from '../../context/AppContext'
import useScrollLock from '../../hooks/useScrollLock'
import {
  suggestRoomsForGuest,
  getRoomAvailability,
  getGuestAllocationSummary,
} from '../../utils/allocation-engine'
import { openGuestWhatsAppSlip } from '../../utils/whatsappSlip'
import { playSuccess } from '../../utils/audio'
import { isRoomMatchingOrganizer, parseOrganizerRoomTokens } from '../../utils/helpers'
import { isRoomActiveOnDay } from '../../utils/roomAvailability'

/**
 * AllocateGuestModal — Smart Room Allocation with Multi-Room, Family Split,
 * and deliberate Extra Mattress (Floor Bed) Hard Buttons.
 */
export default function AllocateGuestModal({ isOpen, onClose, guest, onAllocateSuccess }) {
  useScrollLock(isOpen)
  const {
    rooms = [],
    allocations = [],
    occupancyMap,
    allocateGuest,
    deallocateGuest,
    organizers = [],
    config,
    days = [],
    user,
  } = useDataContext() || {}
  const { showToast } = useToastContext() || {}

  const enableWhatsAppSlip = config?.features?.enableWhatsAppSlip !== false

  const [loading, setLoading] = useState(false)
  const [showAllRooms, setShowAllRooms] = useState(false)
  const [membersToPlace, setMembersToPlace] = useState(1)
  const [splitLabel, setSplitLabel] = useState('')
  const [selectedMemberNames, setSelectedMemberNames] = useState([])
  const [overflowRoomPrompt, setOverflowRoomPrompt] = useState(null)
  const [roomExtraBeds, setRoomExtraBeds] = useState({})

  // Set of core organizer reserved room tokens
  const reservedRoomNumbers = useMemo(() => {
    const set = new Set()
    organizers.forEach((org) => {
      parseOrganizerRoomTokens(org?.roomNumbers).forEach((tok) => set.add(tok))
    })
    return set
  }, [organizers])

  // Array of day numbers for guest's stay
  const stayDays = useMemo(() => {
    if (!guest) return []
    const daysArr = []
    for (let d = guest.arrivalDay; d <= guest.departureDay; d++) {
      daysArr.push(d)
    }
    return daysArr
  }, [guest])

  // Filter out core organizer rooms from general allocate modal (host rooms are reserved for specific close guests)
  const guestRooms = useMemo(() => {
    return rooms.filter(
      (r) =>
        !organizers.some(
          (org) => org?.status !== 'checked_out' && isRoomMatchingOrganizer(r.number, org?.roomNumbers)
        ) &&
        // Skip rooms that are blocked or not yet added on every day of this guest's stay
        (stayDays.length === 0 || stayDays.some((d) => isRoomActiveOnDay(r, d)))
    )
  }, [rooms, organizers, stayDays])

  const changeRoomExtraBeds = (roomId, delta) => {
    setRoomExtraBeds((prev) => {
      const current = prev[roomId] || 0
      const next = Math.max(0, Math.min(4, current + delta))
      return { ...prev, [roomId]: next }
    })
  }

  // Get current allocation status (all assigned rooms, total beds, remaining)
  const allocSummary = useMemo(() => {
    return getGuestAllocationSummary(guest, allocations, rooms)
  }, [guest, allocations, rooms])

  // Parse all individual family member names from guest.memberNames
  const allGuestMembers = useMemo(() => {
    const raw = guest?.memberNames || guest?.membersList || ''
    if (!raw.trim()) return []
    return raw
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean)
  }, [guest?.memberNames, guest?.membersList])

  // Map of member names already placed into an assigned room
  const allocatedNamesMap = useMemo(() => {
    const map = new Map()
    allocSummary.rooms.forEach((alloc) => {
      if (alloc.splitLabel) {
        allGuestMembers.forEach((name) => {
          if (alloc.splitLabel.toLowerCase().includes(name.toLowerCase())) {
            map.set(name.toLowerCase(), alloc.roomNumber)
          }
        })
      }
    })
    return map
  }, [allocSummary.rooms, allGuestMembers])

  // Reset member count: automatically sets to ALL remaining members whenever an allocation occurs
  useEffect(() => {
    if (guest && isOpen) {
      setSelectedMemberNames([])
      setSplitLabel('')
      if (allocSummary.remaining > 0) {
        setMembersToPlace(allocSummary.remaining)
      } else {
        setMembersToPlace(1)
      }
    }
  }, [allocSummary.remaining, guest?.id, isOpen])

  const handleToggleMember = (name) => {
    setSelectedMemberNames((prev) => {
      const exists = prev.includes(name)
      const next = exists ? prev.filter((n) => n !== name) : [...prev, name]
      if (next.length > 0) {
        setMembersToPlace(Math.min(allocSummary.remaining, next.length))
        setSplitLabel(next.join(', '))
      } else {
        setSplitLabel('')
      }
      return next
    })
  }

  // Smart suggestions ranked by capacity fit for the selected number of members
  const suggestions = useMemo(() => {
    if (!guest || stayDays.length === 0 || membersToPlace <= 0) return []
    return suggestRoomsForGuest(guest, stayDays, guestRooms, occupancyMap, membersToPlace, reservedRoomNumbers)
  }, [guest, stayDays, guestRooms, occupancyMap, membersToPlace, reservedRoomNumbers])

  if (!isOpen || !guest) return null

  // Handle assigning members to a selected room (with optional explicit extra mattress count)
  const handleAssignToRoom = async (room, explicitCount = null, extraBeds = 0) => {
    const count = explicitCount !== null ? explicitCount : membersToPlace
    if (count <= 0) return

    // Available regular beds
    const minRegularAvailable = Math.min(
      ...stayDays.map((d) => getRoomAvailability(room, d, occupancyMap))
    )

    const regularNeeded = Math.max(0, count - extraBeds)

    // Strict overcapacity prevention
    if (regularNeeded > minRegularAvailable) {
      if (minRegularAvailable > 0) {
        setOverflowRoomPrompt({
          room,
          minAvailable: minRegularAvailable,
          requested: count,
          canTakeExtraBed: minRegularAvailable + 1 >= count,
        })
        return
      } else {
        if (showToast) {
          showToast(`Room ${room.number} is completely full on these dates!`, 'error')
        }
        return
      }
    }

    setLoading(true)
    try {
      await allocateGuest(
        guest.id,
        room.id,
        guest.arrivalDay,
        guest.departureDay,
        count,
        splitLabel,
        extraBeds
      )
      playSuccess()

      if (showToast) {
        const extraNote =
          extraBeds > 0
            ? ` (${count - extraBeds} Regular + ${extraBeds} Extra Floor Mattress)`
            : ''
        showToast(
          `Assigned ${count} member${count > 1 ? 's' : ''} to Room ${room.number}${extraNote}${
            splitLabel ? ` · "${splitLabel}"` : ''
          }!`,
          'success'
        )
      }

      setSplitLabel('')
      setSelectedMemberNames([])
      setOverflowRoomPrompt(null)

      // Automatically advance stepper to the remaining unallocated members
      const newRemaining = Math.max(0, allocSummary.remaining - count)
      if (newRemaining > 0) {
        setMembersToPlace(newRemaining)
      }

      if (onAllocateSuccess) {
        onAllocateSuccess()
      }
    } catch (err) {
      console.error('Allocation error:', err)
      if (showToast) {
        showToast('Failed to assign room. Please try again.', 'error')
      }
    } finally {
      setLoading(false)
    }
  }

  // Handle removing a specific room allocation
  const handleRemoveAllocation = async (allocationId, roomNumber) => {
    setLoading(true)
    try {
      await deallocateGuest(allocationId)
      if (showToast) {
        showToast(`Removed allocation for Room ${roomNumber}`, 'success')
      }
    } catch (err) {
      console.error('Deallocation error:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleShareToWhatsApp = () => {
    openGuestWhatsAppSlip({
      guest,
      allocSummary,
      days,
      config,
      coordinatorName: user?.name,
    })
  }

  return (
    <div className="fixed inset-0 z-50 modal-backdrop bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="modal-content bg-white w-full sm:max-w-lg sm:rounded-2xl rounded-t-2xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-slide-up">
        {/* Header */}
        <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-amber-50 to-orange-50/50">
          <div>
            <div className="flex items-center gap-1.5">
              <Sparkles size={18} className="text-amber-600" />
              <h2 className="text-base font-bold text-gray-900">
                Smart Room Allocation & Split
              </h2>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Guest: <strong className="text-gray-900">{guest.name}</strong>
              {guest.headOfGroup && ` (${guest.headOfGroup})`} · {guest.memberCount} members total
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 rounded-full hover:bg-white transition-all"
          >
            <X size={20} />
          </button>
        </div>

        {/* Guest Stay & Allocation Status Bar */}
        <div className="p-3.5 bg-amber-500/10 border-b border-amber-200/50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-600 text-white flex items-center justify-center font-bold text-xs">
              👥 {guest.memberCount}
            </div>
            <div>
              <p className="text-xs font-bold text-gray-900">
                Stay: Day {guest.arrivalDay} → Day {guest.departureDay} ({stayDays.length} days)
              </p>
              <p className="text-[11px] font-semibold text-amber-800">
                {allocSummary.isFullyAllocated ? (
                  <span className="text-green-700">✅ All {guest.memberCount} members allocated</span>
                ) : allocSummary.totalAllocated > 0 ? (
                  <span>
                    ⚠️ {allocSummary.totalAllocated}/{guest.memberCount} allocated ({allocSummary.remaining} pending)
                  </span>
                ) : (
                  <span className="text-rose-700">⚠️ Needs room assignment for {guest.memberCount} members</span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {enableWhatsAppSlip && allocSummary.rooms.length > 0 && (
              <button
                type="button"
                onClick={handleShareToWhatsApp}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 active:scale-95 transition-all"
                title="Send Room Slip on WhatsApp"
              >
                <MessageCircle size={14} />
                <span>WhatsApp Slip</span>
              </button>
            )}

            {allocSummary.isFullyAllocated && (
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 bg-green-600 text-white text-xs font-bold rounded-xl shadow-xs hover:bg-green-700 active:scale-95"
              >
                Done
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* SECTION 1: CURRENTLY ASSIGNED ROOMS (IF ANY) */}
          {allocSummary.rooms.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Assigned Rooms ({allocSummary.rooms.length})
                </span>
                <span className="text-xs text-gray-500 font-semibold">
                  {allocSummary.totalAllocated} of {guest.memberCount} beds used
                </span>
              </div>

              {/* Instant WhatsApp Slip banner right after allocation */}
              {enableWhatsAppSlip && (
                <div className="p-2.5 bg-emerald-50/90 border border-emerald-200 rounded-xl flex items-center justify-between gap-2 shadow-2xs">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                      <Send size={13} className="text-emerald-700 shrink-0" />
                      <span>Room Assigned · Ready to WhatsApp</span>
                    </p>
                    <p className="text-[11px] text-emerald-700 truncate">
                      {allocSummary.rooms
                        .map(
                          (r) =>
                            `Room ${r.roomNumber}${
                              r.extraBeds > 0
                                ? ` [${(r.regularCount !== undefined ? r.regularCount : r.memberCount - r.extraBeds)}+${r.extraBeds}]`
                                : ''
                            }${r.splitLabel ? ` ("${r.splitLabel}")` : ''}`
                        )
                        .join(' · ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleShareToWhatsApp}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shrink-0 flex items-center gap-1.5 shadow-xs active:scale-95 transition-all"
                  >
                    <MessageCircle size={14} />
                    <span>Send Slip</span>
                  </button>
                </div>
              )}

              <div className="space-y-1.5">
                {allocSummary.rooms.map((alloc) => (
                  <div
                    key={alloc.allocationId}
                    className="flex items-center justify-between bg-green-50/70 border border-green-200 rounded-xl p-3 shadow-xs"
                  >
                    <div className="flex items-center gap-2">
                      <Bed size={16} className="text-green-600 shrink-0" />
                      <div>
                        <p className="text-sm font-bold text-gray-900">
                          Room {alloc.roomNumber}
                          {alloc.floor && <span className="text-xs text-gray-400 font-normal ml-1">({alloc.floor})</span>}
                        </p>
                        <p className="text-[11px] text-green-800 font-medium">
                          {alloc.memberCount} member{alloc.memberCount > 1 ? 's' : ''} assigned
                          {alloc.extraBeds > 0 ? ` (${alloc.memberCount - alloc.extraBeds} Regular + ${alloc.extraBeds} Extra Floor Mattress)` : ''}
                          {alloc.splitLabel && ` · "${alloc.splitLabel}"`}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveAllocation(alloc.allocationId, alloc.roomNumber)}
                      className="p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-all"
                      title="Remove this room assignment"
                      disabled={loading}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* OVERCAPACITY CONFIRMATION DIALOG (IF TRIGGERED) */}
          {overflowRoomPrompt && (
            <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3.5 space-y-2.5 animate-slide-up shadow-sm">
              <div className="flex items-start gap-2">
                <ShieldAlert size={18} className="text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-amber-900">
                    Room {overflowRoomPrompt.room.number} has {overflowRoomPrompt.minAvailable} regular bed{overflowRoomPrompt.minAvailable > 1 ? 's' : ''} free
                  </p>
                  <p className="text-[11px] text-amber-800 mt-0.5">
                    You requested {overflowRoomPrompt.requested} beds. How would you like to handle this room?
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-1">
                {/* Option A: Fit regular beds and split */}
                <button
                  type="button"
                  onClick={() => handleAssignToRoom(overflowRoomPrompt.room, overflowRoomPrompt.minAvailable, 0)}
                  className="w-full py-2 px-3 bg-white border border-gray-300 hover:bg-gray-50 text-gray-800 text-xs font-bold rounded-xl text-left flex items-center justify-between"
                >
                  <span>1. Fit {overflowRoomPrompt.minAvailable} in Regular Beds (Split remaining {overflowRoomPrompt.requested - overflowRoomPrompt.minAvailable})</span>
                  <ArrowRight size={13} className="text-gray-400 shrink-0" />
                </button>

                {/* Option B: Explicit Hard Button for Extra Floor Mattress */}
                {overflowRoomPrompt.canTakeExtraBed && (
                  <button
                    type="button"
                    onClick={() =>
                      handleAssignToRoom(
                        overflowRoomPrompt.room,
                        overflowRoomPrompt.requested,
                        overflowRoomPrompt.requested - overflowRoomPrompt.minAvailable
                      )
                    }
                    className="w-full py-2 px-3 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl text-left flex items-center justify-between shadow-xs"
                  >
                    <span>
                      2. 🛏️ Place all {overflowRoomPrompt.requested} ({overflowRoomPrompt.minAvailable} Regular + 1 Extra Floor Mattress)
                    </span>
                    <ArrowRight size={13} className="shrink-0" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setOverflowRoomPrompt(null)}
                  className="text-center py-1 text-xs text-gray-500 hover:text-gray-700 font-medium"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* SECTION 2: ALLOCATE MEMBERS (IF MEMBERS REMAIN OR ADDING EXTRA ROOM) */}
          {allocSummary.remaining > 0 ? (
            <div className="bg-white border border-amber-300 rounded-2xl p-3.5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-extrabold text-amber-900 uppercase tracking-wider flex items-center gap-1.5">
                    <Split size={14} className="text-amber-600" />
                    Step: Assign Members to Room
                  </h3>
                  <p className="text-[11px] text-gray-500">
                    {allocSummary.remaining} member{allocSummary.remaining !== 1 ? 's' : ''} still need room placement
                  </p>
                </div>

                {/* Stepper */}
                <div className="flex items-center border border-amber-300 rounded-xl bg-amber-50/50 p-0.5">
                  <button
                    type="button"
                    onClick={() => setMembersToPlace((p) => Math.max(1, p - 1))}
                    disabled={membersToPlace <= 1}
                    className="w-7 h-7 flex items-center justify-center font-bold text-gray-700 hover:bg-white rounded-lg disabled:opacity-30"
                  >
                    -
                  </button>
                  <span className="w-8 text-center text-xs font-extrabold text-amber-900">
                    {membersToPlace}
                  </span>
                  <button
                    type="button"
                    onClick={() => setMembersToPlace((p) => Math.min(allocSummary.remaining, p + 1))}
                    disabled={membersToPlace >= allocSummary.remaining}
                    className="w-7 h-7 flex items-center justify-center font-bold text-gray-700 hover:bg-white rounded-lg disabled:opacity-30"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* 👥 INTERACTIVE FAMILY MEMBER NAMES SELECTOR (Comma-separated auto-filtering) */}
              {allGuestMembers.length > 0 && (
                <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-amber-900 flex items-center gap-1.5">
                      <Users size={13} className="text-amber-700" />
                      Select Family Members for this Room:
                    </label>
                    {selectedMemberNames.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMemberNames([])
                          setSplitLabel('')
                        }}
                        className="text-[10px] text-amber-700 hover:text-amber-900 font-semibold"
                      >
                        Clear selection
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {allGuestMembers.map((name) => {
                      const isAssigned = allocatedNamesMap.has(name.toLowerCase())
                      const assignedRoom = allocatedNamesMap.get(name.toLowerCase())
                      const isSelected = selectedMemberNames.includes(name)

                      if (isAssigned) {
                        return (
                          <span
                            key={name}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-green-50 text-green-700 border border-green-200 opacity-80"
                            title={`Already settled in Room ${assignedRoom}`}
                          >
                            <Check size={11} className="text-green-600" />
                            {name} (Room {assignedRoom})
                          </span>
                        )
                      }

                      return (
                        <button
                          key={name}
                          type="button"
                          onClick={() => handleToggleMember(name)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all active:scale-95 ${
                            isSelected
                              ? 'bg-amber-600 text-white shadow-xs'
                              : 'bg-white text-gray-700 border border-gray-200 hover:border-amber-400 hover:bg-amber-50/50'
                          }`}
                        >
                          {isSelected ? <Check size={12} /> : <Plus size={11} className="text-gray-400" />}
                          {name}
                        </button>
                      )
                    })}
                  </div>

                  {selectedMemberNames.length > 0 && (
                    <p className="text-[10px] text-amber-800 font-semibold">
                      ✓ {selectedMemberNames.length} member{selectedMemberNames.length > 1 ? 's' : ''} chosen: <strong>{selectedMemberNames.join(', ')}</strong>
                    </p>
                  )}
                </div>
              )}

              {/* Quick Split Suggestion Pills */}
              {allocSummary.remaining > 4 && (
                <div>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                    Quick Split Suggestions:
                  </p>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {allocSummary.remaining === 9 && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setMembersToPlace(5)
                            setSplitLabel('Group 1 (5)')
                          }}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                            membersToPlace === 5
                              ? 'bg-amber-600 text-white shadow-xs'
                              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                          }`}
                        >
                          5 Members
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMembersToPlace(4)
                            setSplitLabel('Group 2 (4)')
                          }}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                            membersToPlace === 4
                              ? 'bg-amber-600 text-white shadow-xs'
                              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                          }`}
                        >
                          4 Members
                        </button>
                      </>
                    )}

                    {allocSummary.remaining !== 9 && (
                      <>
                        <button
                          type="button"
                          onClick={() => setMembersToPlace(Math.ceil(allocSummary.remaining / 2))}
                          className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-gray-100 text-gray-700 hover:bg-gray-200"
                        >
                          Half ({Math.ceil(allocSummary.remaining / 2)} members)
                        </button>
                        <button
                          type="button"
                          onClick={() => setMembersToPlace(allocSummary.remaining)}
                          className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-gray-100 text-gray-700 hover:bg-gray-200"
                        >
                          All ({allocSummary.remaining})
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Optional Split Label */}
              <div>
                <label className="block text-[11px] font-bold text-gray-600 mb-1">
                  Room Label / Purpose <span className="font-normal text-gray-400">(Optional)</span>
                </label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {['Gents', 'Ladies', 'Kids', 'Elders', 'Family'].map((lbl) => (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => setSplitLabel(splitLabel === lbl ? '' : lbl)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                        splitLabel === lbl
                          ? 'bg-amber-600 text-white font-bold shadow-xs'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                  <input
                    type="text"
                    value={splitLabel}
                    onChange={(e) => setSplitLabel(e.target.value)}
                    placeholder="Custom label..."
                    className="flex-1 min-w-[100px] px-2.5 py-1 rounded-lg border border-gray-200 bg-gray-50 text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-amber-500"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-green-50 border border-green-200 rounded-2xl p-4 text-center">
              <p className="text-2xl mb-1">🎉</p>
              <p className="text-sm font-bold text-green-900">
                All {guest.memberCount} members have been allocated!
              </p>
              <p className="text-xs text-green-700 mt-1">
                You can close this window or remove an allocation above to reassign.
              </p>
            </div>
          )}

          {/* SECTION 3: ROOM RECOMMENDATIONS FOR THE SELECTED MEMBERS */}
          {allocSummary.remaining > 0 && (
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1">
                  <Sparkles size={13} className="text-amber-500" />
                  Rooms For {membersToPlace} Member{membersToPlace > 1 ? 's' : ''} ({suggestions.length})
                </span>
                <button
                  type="button"
                  onClick={() => setShowAllRooms(!showAllRooms)}
                  className="text-xs text-amber-700 font-semibold hover:underline"
                >
                  {showAllRooms ? 'Show Best Fit Only' : `View All Rooms (${rooms.length})`}
                </button>
              </div>

              {suggestions.length === 0 && !showAllRooms ? (
                <div className="text-center py-6 bg-gray-50 rounded-2xl p-5 border border-gray-200">
                  <AlertCircle size={28} className="mx-auto text-amber-500 mb-2" />
                  <p className="text-sm font-bold text-gray-800">
                    No Single Room Fits {membersToPlace} Regular Beds
                  </p>
                  <p className="text-xs text-gray-500 mt-1 max-w-xs mx-auto">
                    Try reducing the number of members for this room using the selector above, or browse all rooms.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowAllRooms(true)}
                    className="mt-3 px-4 py-2 bg-amber-600 text-white text-xs font-bold rounded-xl shadow-xs hover:bg-amber-700"
                  >
                    Browse All Rooms
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {(showAllRooms ? guestRooms : suggestions.map((s) => s.room)).map((room) => {
                    const suggestion = suggestions.find((s) => s.room.id === room.id)
                    const minRegularAvailable = Math.min(
                      ...stayDays.map((d) => getRoomAvailability(room, d, occupancyMap))
                    )
                    const fitScore = suggestion?.fitScore || 0

                    const manualExtra = roomExtraBeds[room.id] || 0
                    const effectiveTotal = minRegularAvailable + manualExtra
                    const canAccommodate = effectiveTotal >= membersToPlace
                    const remainingBedsAfter = effectiveTotal - membersToPlace

                    // Current occupants on arrival day
                    const dayMap = occupancyMap?.get(room.id)
                    const arrivalEntry = dayMap?.get(guest.arrivalDay) || { total: 0, occupants: [] }
                    const existingRoommates = arrivalEntry.occupants.filter((o) => o.id !== guest.id)

                    // Classification
                    const isPerfectRegular = minRegularAvailable === membersToPlace && manualExtra === 0
                    const isGreatRegular = minRegularAvailable > membersToPlace && remainingBedsAfter <= 2 && manualExtra === 0
                    const isFull = minRegularAvailable === 0 && manualExtra === 0

                    return (
                      <div
                        key={room.id}
                        className={`p-3.5 rounded-2xl border transition-all ${
                          canAccommodate
                            ? manualExtra > 0
                              ? 'border-amber-400 bg-amber-50/40 shadow-xs'
                              : isPerfectRegular
                              ? 'border-green-300 bg-green-50/40 shadow-xs'
                              : 'border-amber-200 bg-white hover:border-amber-300 shadow-2xs'
                            : 'border-gray-200 bg-gray-50/60'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h4 className="font-extrabold text-base text-gray-900">
                                Room {room.number}
                              </h4>
                              {room.floor && (
                                <span className="text-[10px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full font-bold">
                                  {room.floor}
                                </span>
                              )}

                              {isPerfectRegular && (
                                <span className="text-[10px] font-bold text-green-700 bg-green-100 px-2 py-0.5 rounded-md">
                                  ⭐ Perfect Regular Fit ({membersToPlace} beds)
                                </span>
                              )}
                              {isGreatRegular && (
                                <span className="text-[10px] font-semibold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md">
                                  👍 Great Fit ({remainingBedsAfter} bed free)
                                </span>
                              )}
                              {manualExtra > 0 && (
                                <span className="text-[10px] font-bold text-amber-900 bg-amber-200/80 border border-amber-300 px-2 py-0.5 rounded-md flex items-center gap-1">
                                  🛏️ +{manualExtra} Extra Floor Mattress Added
                                </span>
                              )}
                              {!canAccommodate && minRegularAvailable > 0 && (
                                <span className="text-[10px] font-semibold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                                  Need {membersToPlace - effectiveTotal} more
                                </span>
                              )}
                            </div>

                            <p className="text-xs text-gray-500 mt-1">
                              Capacity: {room.capacity} regular beds ·{' '}
                              <strong className={minRegularAvailable > 0 ? 'text-green-700' : 'text-red-500'}>
                                {minRegularAvailable} regular beds free
                              </strong>
                              {manualExtra > 0 && (
                                <span className="text-amber-800 font-bold">
                                  {' '}+ {manualExtra} Extra Floor Mattress = {effectiveTotal} Total Spots
                                </span>
                              )}
                              {canAccommodate && remainingBedsAfter > 0 && (
                                <span className="text-gray-400">
                                  {' '}➔ {remainingBedsAfter} left after assigning
                                </span>
                              )}
                            </p>

                            {/* 🛏️ Manual Extra Bed (Floor Mattress) Stepper */}
                            <div className="mt-2 flex items-center gap-2">
                              <div className="flex items-center gap-1.5 bg-amber-50 border border-amber-200 rounded-lg px-2 py-0.5 text-[11px]">
                                <span className="font-semibold text-amber-900 flex items-center gap-1">
                                  🛏️ Extra Mattress:
                                </span>
                                <button
                                  type="button"
                                  onClick={() => changeRoomExtraBeds(room.id, -1)}
                                  disabled={manualExtra <= 0}
                                  className="w-5 h-5 rounded bg-white border border-amber-300 text-amber-800 font-bold flex items-center justify-center disabled:opacity-30 active:scale-90"
                                  title="Remove extra mattress"
                                >
                                  -
                                </button>
                                <span className="w-5 text-center font-extrabold text-amber-900">
                                  +{manualExtra}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => changeRoomExtraBeds(room.id, 1)}
                                  disabled={manualExtra >= 4}
                                  className="w-5 h-5 rounded bg-amber-600 text-white font-bold flex items-center justify-center hover:bg-amber-700 active:scale-90 shadow-2xs"
                                  title="Add +1 extra floor mattress (Floor Bed)"
                                >
                                  +
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Action Buttons */}
                          <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                            {canAccommodate && (
                              <button
                                type="button"
                                onClick={() => handleAssignToRoom(room, membersToPlace, manualExtra)}
                                disabled={loading}
                                className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all shrink-0 active:scale-95 shadow-xs flex items-center gap-1"
                              >
                                <span>
                                  {manualExtra > 0
                                    ? `Assign ${membersToPlace} (${Math.min(membersToPlace, minRegularAvailable)} Beds + ${manualExtra} Extra 🛏️)`
                                    : `Assign ${membersToPlace} Beds`}
                                </span>
                                <ArrowRight size={13} />
                              </button>
                            )}

                            {!canAccommodate && effectiveTotal > 0 && (
                              <button
                                type="button"
                                onClick={() => handleAssignToRoom(room, effectiveTotal, manualExtra)}
                                disabled={loading}
                                className="px-3 py-1.5 bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 rounded-xl text-xs font-bold transition-all"
                                title="Assign all available spots and split remaining members"
                              >
                                Fit {effectiveTotal} Only ({membersToPlace - effectiveTotal} remain)
                              </button>
                            )}

                            {!canAccommodate && effectiveTotal === 0 && (
                              <span className="px-3 py-1.5 bg-gray-100 text-gray-400 rounded-xl text-xs font-semibold cursor-not-allowed">
                                Room Full
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Existing Roommates badge */}
                        {existingRoommates.length > 0 && (
                          <div className="mt-2.5 pt-2 border-t border-gray-100 flex items-center gap-1.5 text-[11px] text-gray-500">
                            <span className="font-semibold text-gray-600">Shared with:</span>
                            <span className="text-gray-700 truncate">
                              {existingRoommates
                                .slice(0, 2)
                                .map((r) => `${r.name} (${r.allocatedCount || r.memberCount})`)
                                .join(', ')}
                            </span>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3.5 border-t border-gray-100 bg-gray-50 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-white border border-gray-300 text-gray-700 text-xs font-semibold rounded-xl hover:bg-gray-100"
          >
            Close
          </button>

          {allocSummary.isFullyAllocated ? (
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 bg-green-600 text-white text-xs font-bold rounded-xl shadow-xs hover:bg-green-700"
            >
              Done (All Assigned)
            </button>
          ) : (
            <p className="text-[11px] text-gray-500 font-medium">
              Assign rooms to finish allocation
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
