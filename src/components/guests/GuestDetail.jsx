import { useState, useContext } from 'react'
import {
  X,
  Phone,
  MessageCircle,
  Copy,
  Trash2,
  Edit3,
  Sparkles,
  Bed,
  Split,
  Key,
  CheckCircle2,
  ArrowRightLeft,
  Send,
  LogOut,
} from 'lucide-react'
import { DataContext, ToastContext } from '../../App'
import useScrollLock from '../../hooks/useScrollLock'
import { playChime, playTap } from '../../utils/audio'
import {
  formatPhone,
  telLink,
  whatsappLink,
  getStatusBadgeColor,
  copyToClipboard,
  shareText,
  openWhatsAppShare,
} from '../../utils/helpers'
import { getGuestAllocationSummary } from '../../utils/allocation-engine'
import { openGuestWhatsAppSlip } from '../../utils/whatsappSlip'

export default function GuestDetail({ guest, days, allocations, onClose, onEdit, onOpenAllocate }) {
  useScrollLock(Boolean(guest))
  const {
    rooms = [],
    config,
    user,
    deleteGuest,
    updateGuest,
    deallocateGuest,
    deallocateAllGuestRooms,
  } = useContext(DataContext) || {}
  const { showToast } = useContext(ToastContext) || {}

  const enableWhatsAppSlip = config?.features?.enableWhatsAppSlip !== false
  const enableKeyHandover = config?.features?.enableKeyHandover !== false

  const [confirmDelete, setConfirmDelete] = useState(false)
  const [confirmDeallocId, setConfirmDeallocId] = useState(null)

  const allocSummary = getGuestAllocationSummary(guest, allocations, rooms)

  const handleToggleKeyGiven = async () => {
    try {
      const nextVal = !guest.keyGiven
      if (nextVal) playChime()
      else playTap()
      await updateGuest(guest.id, {
        keyGiven: nextVal,
        arrived: nextVal ? true : guest.arrived,
      })
      if (showToast) {
        showToast(nextVal ? '🔑 Key marked as Handed Over!' : 'Key status reset', 'success')
      }
    } catch {
      if (showToast) showToast('Failed to update status', 'error')
    }
  }

  const handleToggleArrived = async () => {
    try {
      const nextVal = !guest.arrived
      if (nextVal) playChime()
      else playTap()
      await updateGuest(guest.id, { arrived: nextVal })
      if (showToast) {
        showToast(nextVal ? '✓ Guest marked as Arrived!' : 'Arrival status reset', 'success')
      }
    } catch {
      if (showToast) showToast('Failed to update status', 'error')
    }
  }

  const handleSendWhatsAppSlip = () => {
    openGuestWhatsAppSlip({
      guest,
      allocSummary,
      days,
      config,
      coordinatorName: user?.name,
    })
  }

  const getDayLabel = (dayNum) => {
    const day = days?.find((d) => d.dayNum === dayNum)
    return day ? day.label : `Day ${dayNum}`
  }

  const handleDelete = async () => {
    try {
      await deleteGuest(guest.id)
      if (showToast) showToast('Guest deleted', 'success')
      onClose()
    } catch {
      if (showToast) showToast('Error deleting guest', 'error')
    }
  }

  const handleDeallocate = async (allocId) => {
    try {
      await deallocateGuest(allocId)
      if (showToast) showToast('Allocation removed', 'success')
      setConfirmDeallocId(null)
    } catch {
      if (showToast) showToast('Error removing allocation', 'error')
    }
  }

  const handleCheckoutEntireFamily = async () => {
    if (!window.confirm(`Check out ${guest.name} and free all ${allocSummary.rooms.length} assigned rooms?`)) return
    try {
      if (deallocateAllGuestRooms) {
        await deallocateAllGuestRooms(guest.id)
      }
      if (updateGuest) {
        await updateGuest(guest.id, { status: 'checked_out' })
      }
      if (showToast) showToast('Entire family checked out & all rooms freed!', 'success')
      onClose()
    } catch {
      if (showToast) showToast('Error checking out family', 'error')
    }
  }

  const buildShareText = () => {
    const memberNames = guest.memberNames ? `\nMembers: ${guest.memberNames}` : ''
    const phone = guest.phone ? `\n📞 Phone: ${formatPhone(guest.phone)}` : ''
    const tag = guest.familyTag ? `\n🏷️ Branch: ${guest.familyTag}` : ''
    const notes = guest.notes ? `\n📝 Notes: ${guest.notes}` : ''

    const roomInfo =
      allocSummary.rooms.length > 0
        ? allocSummary.rooms
            .map((r) => {
              const extraTxt = r.extraBeds > 0 ? ` (+${r.extraBeds} Extra Floor Mattress)` : ''
              const labelTxt = r.splitLabel ? ` [${r.splitLabel}]` : ''
              return `  • Room ${r.roomNumber} (${r.memberCount} beds${extraTxt}${labelTxt}): Day ${r.fromDay} → Day ${r.toDay}`
            })
            .join('\n')
        : '  ⚠️ Unallocated'

    const timeInfo =
      guest.arrivalTime || guest.departureTime
        ? ` (🕒 ${guest.arrivalTime || 'Arrival'} → ${guest.departureTime || 'Departure'})`
        : ''

    return `*Salangpur Katha — Room Details*
👤 Guest: *${guest.name}*${guest.headOfGroup ? ` (${guest.headOfGroup})` : ''}
👥 Members: ${guest.memberCount}${memberNames}${phone}${tag}
📅 Stay: Day ${guest.arrivalDay} → Day ${guest.departureDay}${timeInfo}
🏠 *Room Allocation:*
${roomInfo}${notes}`
  }

  const handleShare = async () => {
    const text = buildShareText()
    const res = await shareText({ title: `${guest.name} Room Allocation`, text })
    if (res === 'shared') {
      if (showToast) showToast('Shared successfully!', 'success')
    } else if (res === 'copied') {
      if (showToast) showToast('Copied to clipboard!', 'success')
    }
  }

  const handleWhatsAppShare = () => {
    const text = buildShareText()
    openWhatsAppShare(text)
  }

  return (
    <div className="fixed inset-0 z-50 modal-backdrop bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="modal-content bg-white w-full sm:max-w-lg sm:rounded-2xl rounded-t-2xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-slide-up">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-100 bg-gradient-to-r from-amber-50/70 to-orange-50/50">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-extrabold text-gray-900 truncate">{guest.name}</h2>
              {guest.headOfGroup && (
                <span className="text-[11px] font-semibold text-gray-600 bg-white/90 border border-gray-200 px-2 py-0.5 rounded-md">
                  {guest.headOfGroup}
                </span>
              )}
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-md capitalize shrink-0 ${getStatusBadgeColor(
                  guest.status
                )}`}
              >
                {guest.status === 'checked_out' ? 'Checked Out' : guest.status}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 rounded-full hover:bg-white transition-all"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Quick Check-In & Key Handover Bar */}
          {enableKeyHandover && (
            <div className="flex items-center gap-2 p-1.5 bg-amber-50/70 border border-amber-200/80 rounded-2xl">
              <button
                type="button"
                onClick={handleToggleArrived}
                className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-95 border ${
                  guest.arrived
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                    : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                }`}
              >
                <CheckCircle2 size={13} className={guest.arrived ? 'text-white' : 'text-gray-400'} />
                <span>{guest.arrived ? '✓ Arrived at Venue' : 'Mark Arrived'}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleKeyGiven}
                className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-95 border ${
                  guest.keyGiven
                    ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                    : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                }`}
              >
                <Key size={13} className={guest.keyGiven ? 'text-white' : 'text-gray-400'} />
                <span>{guest.keyGiven ? '🔑 Key Handed Over' : 'Give Room Key'}</span>
              </button>
            </div>
          )}

          {/* Quick Info Grid */}
          <div className="bg-gray-50/80 rounded-2xl p-3.5 space-y-2 border border-gray-100">
            {/* Members */}
            <div className="flex items-center gap-2">
              <span className="text-base">👥</span>
              <p className="text-sm font-bold text-gray-800">
                {guest.memberCount} member{guest.memberCount > 1 ? 's' : ''}
              </p>
              {guest.memberNames && (
                <p className="text-xs text-gray-500 font-normal truncate">
                  ({guest.memberNames})
                </p>
              )}
            </div>

            {/* Phone */}
            {guest.phone && (
              <div className="flex items-center gap-2">
                <span className="text-base">📞</span>
                <a
                  href={telLink(guest.phone)}
                  className="text-sm text-amber-700 font-mono font-bold hover:underline"
                >
                  {formatPhone(guest.phone)}
                </a>
                <a
                  href={whatsappLink(guest.phone, `Jai Swaminarayan ${guest.name}...`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-1 text-emerald-600 hover:text-emerald-700"
                >
                  <MessageCircle size={18} />
                </a>
              </div>
            )}

            {/* Stay Dates & Timings */}
            <div className="flex items-start gap-2">
              <span className="text-base">📅</span>
              <div className="text-xs font-semibold text-gray-700">
                <p>
                  Day {guest.arrivalDay} ({getDayLabel(guest.arrivalDay)})
                  {guest.arrivalTime && (
                    <span className="text-amber-800 font-bold ml-1">· 🕒 {guest.arrivalTime}</span>
                  )}
                  {' → '}Day {guest.departureDay} ({getDayLabel(guest.departureDay)})
                  {guest.departureTime && (
                    <span className="text-amber-800 font-bold ml-1">· 🕒 {guest.departureTime}</span>
                  )}
                </p>
              </div>
            </div>

            {/* Family tag */}
            {guest.familyTag && (
              <div className="flex items-center gap-2">
                <span className="text-base">🏷️</span>
                <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-purple-100 text-purple-800">
                  {guest.familyTag}
                </span>
              </div>
            )}

            {/* Notes */}
            {guest.notes && (
              <div className="flex items-start gap-2 pt-1 border-t border-gray-200/60">
                <span className="text-base">📝</span>
                <p className="text-xs text-gray-600">{guest.notes}</p>
              </div>
            )}

            {/* Added by */}
            {guest.createdBy && (
              <div className="flex items-center gap-2 pt-1 border-t border-gray-200/60 text-[11px] text-gray-400">
                <span>👤 Added by: {guest.createdBy}</span>
              </div>
            )}
          </div>

          {/* Room Allocations & Split Section */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
                <Bed size={14} className="text-amber-600" />
                Room Assignments ({allocSummary.rooms.length})
              </h3>
              <span className="text-[11px] font-bold text-gray-500">
                {allocSummary.totalAllocated} of {guest.memberCount} beds assigned
              </span>
            </div>

            {allocSummary.rooms.length === 0 ? (
              <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3.5 text-xs text-rose-700 font-medium">
                ⚠️ No rooms allocated yet. Tap below to allocate.
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  {allocSummary.rooms.map((alloc) => (
                    <div
                      key={alloc.allocationId}
                      className="flex items-center justify-between bg-green-50/70 border border-green-200 rounded-xl p-3"
                    >
                      <div>
                        <p className="text-sm font-extrabold text-gray-900">
                          Room {alloc.roomNumber}
                          {alloc.floor && (
                            <span className="text-xs text-gray-500 font-normal ml-1">
                              ({alloc.floor})
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] font-semibold text-green-800">
                          {alloc.memberCount} bed{alloc.memberCount > 1 ? 's' : ''} assigned
                          {alloc.splitLabel && ` · "${alloc.splitLabel}"`} · Day {alloc.fromDay}–{alloc.toDay}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {onOpenAllocate && (
                          <button
                            type="button"
                            onClick={() => onOpenAllocate(guest)}
                            className="p-1.5 rounded-lg text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 active:scale-95 transition-all"
                            title="Move / Switch room for guest"
                            aria-label="Move room"
                          >
                            <ArrowRightLeft size={14} />
                          </button>
                        )}
                        {confirmDeallocId === alloc.allocationId ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDeallocate(alloc.allocationId)}
                              className="text-xs font-bold px-2.5 py-1 bg-red-600 text-white rounded-lg"
                            >
                              Remove
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeallocId(null)}
                              className="text-xs px-2 py-1 bg-gray-200 text-gray-700 rounded-lg"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeallocId(alloc.allocationId)}
                            className="text-red-400 hover:text-red-600 p-1.5 rounded-lg hover:bg-red-50"
                            title="Remove allocation"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* 🚪 Check-Out Entire Family & Free All Rooms */}
                <button
                  type="button"
                  onClick={handleCheckoutEntireFamily}
                  className="w-full py-2 px-3 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl text-xs font-bold text-rose-700 flex items-center justify-center gap-1.5 transition-all active:scale-98"
                >
                  <LogOut size={13} />
                  <span>Check-Out Family & Free All {allocSummary.rooms.length} Rooms</span>
                </button>
              </>
            )}

            {/* Partial allocation warning */}
            {allocSummary.remaining > 0 && guest.status !== 'cancelled' && guest.status !== 'checked_out' && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800 font-semibold flex items-center gap-2">
                <Split size={16} className="text-amber-600 shrink-0" />
                <span>
                  {allocSummary.remaining} member{allocSummary.remaining > 1 ? 's' : ''} still need room placement!
                </span>
              </div>
            )}

            {/* Smart Allocate / Split Button */}
            {onOpenAllocate && (
              <button
                type="button"
                onClick={() => onOpenAllocate(guest)}
                className="w-full py-3 px-3 bg-gradient-to-r from-amber-50 to-orange-50 hover:from-amber-100 hover:to-orange-100 border border-amber-300 rounded-2xl text-xs font-extrabold text-amber-900 flex items-center justify-center gap-2 shadow-xs transition-all active:scale-98"
              >
                <Sparkles size={16} className="text-amber-600" />
                <span>
                  {allocSummary.rooms.length === 0
                    ? 'Smart Room Allocation'
                    : allocSummary.remaining > 0
                    ? `+ Allocate Remaining ${allocSummary.remaining} Members`
                    : 'Manage Room Split / Re-assign'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Action Footer */}
        <div className="p-3.5 border-t border-gray-100 bg-gray-50 flex items-center justify-between gap-2">
          {confirmDelete ? (
            <div className="flex items-center gap-2 w-full">
              <span className="text-xs text-red-600 font-bold flex-1">Delete guest record?</span>
              <button
                type="button"
                onClick={handleDelete}
                className="px-3 py-1.5 bg-red-600 text-white text-xs font-bold rounded-xl"
              >
                Yes, Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-3 py-1.5 bg-gray-200 text-gray-700 text-xs font-semibold rounded-xl"
              >
                Cancel
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="px-2.5 py-2 text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 rounded-xl border border-red-200 flex items-center gap-1 shrink-0"
              >
                <Trash2 size={13} />
                <span>Delete</span>
              </button>

              <div className="flex items-center gap-1.5 flex-1 justify-end flex-wrap sm:flex-nowrap">
                {enableWhatsAppSlip && allocSummary.rooms.length > 0 && (
                  <button
                    type="button"
                    onClick={handleSendWhatsAppSlip}
                    className="px-2.5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl flex items-center gap-1 shadow-xs active:scale-95 whitespace-nowrap"
                    title="Send WhatsApp Room Slip with all details"
                  >
                    <Send size={13} />
                    <span>Slip</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleWhatsAppShare}
                  className="px-2.5 py-2 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-xl border border-emerald-200 flex items-center gap-1 shadow-xs whitespace-nowrap"
                  title="Share directly via WhatsApp"
                >
                  <MessageCircle size={13} className="text-emerald-600" />
                  <span>Chat</span>
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  className="px-2.5 py-2 text-xs font-bold text-gray-700 bg-white hover:bg-gray-100 rounded-xl border border-gray-200 flex items-center gap-1 shadow-xs whitespace-nowrap"
                  title="Share or Copy"
                >
                  <Copy size={13} />
                  <span>Share</span>
                </button>
                <button
                  type="button"
                  onClick={() => onEdit && onEdit(guest)}
                  className="px-3.5 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-xl shadow-xs flex items-center gap-1 whitespace-nowrap active:scale-95"
                >
                  <Edit3 size={13} />
                  <span>Edit</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
