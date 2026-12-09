import { Phone, Bed, Users } from 'lucide-react'
import { formatPhone, telLink, getStatusBadgeColor } from '../../utils/helpers'
import { getGuestAllocationSummary } from '../../utils/allocation-engine'
import { useDataContext } from '../../context/AppContext'
import ContactButton from '../common/ContactButton'

export default function GuestCard({ guest, allocations, onClick }) {
  const { rooms = [], config } = useDataContext() || {}
  const isCancelled = guest.status === 'cancelled'
  const enableKeyHandover = config?.features?.enableKeyHandover !== false

  const allocSummary = getGuestAllocationSummary(guest, allocations, rooms)

  return (
    <button
      type="button"
      className={`card-press w-full text-left bg-white rounded-2xl shadow-xs p-3.5 transition-all duration-200 border border-gray-100 hover:border-amber-200 ${
        isCancelled ? 'opacity-60' : ''
      }`}
      onClick={() => onClick(guest)}
    >
      {/* Top row: name + status */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <h3
              className={`font-bold text-sm text-gray-900 truncate ${
                isCancelled ? 'line-through' : ''
              }`}
            >
              {guest.name}
            </h3>
            {guest.headOfGroup && (
              <span className="text-[10px] font-semibold text-gray-500 bg-gray-100 px-1.5 py-0.2 rounded-md truncate">
                {guest.headOfGroup}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <span className="text-xs font-bold text-gray-700 bg-gray-100 px-2 py-0.5 rounded-lg flex items-center gap-1">
            👥 {guest.memberCount}
          </span>
          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded-lg capitalize ${getStatusBadgeColor(
              guest.status
            )}`}
          >
            {guest.status === 'checked_out' ? 'Checked Out' : guest.status}
          </span>
        </div>
      </div>

      {/* Phone */}
      {guest.phone && (
        <div className="mt-1" onClick={(e) => e.stopPropagation()}>
          <ContactButton phone={guest.phone} name={guest.name} size="xs" />
        </div>
      )}

      {/* Bottom row: stay + family tag + allocation */}
      <div className="mt-2 flex items-center flex-wrap gap-1.5">
        <span className="text-[11px] text-gray-500 font-medium">
          📅 Day {guest.arrivalDay} → Day {guest.departureDay}
          {(guest.arrivalTime || guest.departureTime) && (
            <span className="text-amber-800 font-semibold ml-1">
              (🕒 {guest.arrivalTime || '—'} → {guest.departureTime || '—'})
            </span>
          )}
        </span>

        {guest.familyTag && (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200">
            🏷️ {guest.familyTag}
          </span>
        )}

        {enableKeyHandover && guest.arrived && (
          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
            ✓ Arrived
          </span>
        )}

        {enableKeyHandover && guest.keyGiven && (
          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
            🔑 Key Given
          </span>
        )}

        {/* Room Allocation Badge */}
        <span className="max-sm:w-full sm:ml-auto">
          {allocSummary.isFullyAllocated ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-green-700 bg-green-50 px-2 py-0.5 rounded-md border border-green-200">
              <Bed size={12} />
              {allocSummary.rooms.length === 1
                ? `Room ${allocSummary.rooms[0].roomNumber}`
                : allocSummary.rooms
                    .map((r) => `${r.roomNumber} (${r.memberCount})`)
                    .join(' · ')}
            </span>
          ) : allocSummary.isPartiallyAllocated ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
              ⚠️ {allocSummary.totalAllocated}/{guest.memberCount} allocated ({allocSummary.remaining} pending)
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
              ⚠️ Unallocated
            </span>
          )}
        </span>
      </div>

      {/* Added by footer */}
      {guest.createdBy && (
        <div className="mt-2 pt-1.5 border-t border-gray-100 flex items-center justify-between text-[10px] text-gray-400">
          <span>Added by {guest.createdBy}</span>
        </div>
      )}
    </button>
  )
}
