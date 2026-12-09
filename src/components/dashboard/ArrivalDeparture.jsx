import React from 'react'
import { Phone, MessageCircle, Bed, AlertCircle, Key, CheckCircle2 } from 'lucide-react'
import { formatPhone, telLink, whatsappLink } from '../../utils/helpers'
import { useDataContext } from '../../context/AppContext'
import { openGuestWhatsAppSlip } from '../../utils/whatsappSlip'

/**
 * ArrivalDeparture — Shows arriving/departing guests for the selected day with room assignments and contact links.
 */
export default function ArrivalDeparture({
  title,
  icon,
  guests = [],
  rooms = [],
  allocations = [],
  emptyMessage,
  onGuestClick,
}) {
  const { updateGuest, config, days = [], user } = useDataContext() || {}
  const enableKeyHandover = config?.features?.enableKeyHandover !== false
  const enableWhatsAppSlip = config?.features?.enableWhatsAppSlip !== false
  return (
    <div>
      <div className="flex items-center justify-between mb-2 px-1">
        <div className="flex items-center gap-2">
          {icon}
          <h3 className="text-sm font-bold text-gray-800">
            {title}
          </h3>
        </div>
        <span className="text-xs bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded-full">
          {guests.length} guest{guests.length !== 1 ? 's' : ''}
        </span>
      </div>

      {guests.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center">
          <p className="text-2xl mb-1">✨</p>
          <p className="text-xs font-semibold text-gray-500">{emptyMessage}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {guests.map((guest) => {
            const guestAllocs = allocations.filter((a) => a.guestId === guest.id)
            const assignedRooms = guestAllocs
              .map((a) => rooms.find((r) => r.id === a.roomId))
              .filter(Boolean)

            return (
              <div
                key={guest.id}
                onClick={() => onGuestClick && onGuestClick(guest)}
                className="bg-white rounded-2xl border border-gray-100 shadow-xs p-3.5 flex items-center justify-between gap-3 hover:border-amber-200 transition-all cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-sm font-bold text-gray-900 truncate">
                      {guest.name}
                    </p>
                    <span className="text-[11px] font-semibold text-gray-600 bg-gray-100 px-1.5 py-0.2 rounded-md shrink-0">
                      👥 {guest.memberCount}
                    </span>
                    {guest.familyTag && (
                      <span className="text-[10px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.2 rounded-md truncate">
                        {guest.familyTag}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                    {assignedRooms.length > 0 ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-lg">
                        <Bed size={12} />
                        {assignedRooms.length === 1
                          ? `Room ${assignedRooms[0].number}`
                          : `Rooms ${assignedRooms.map((r) => r.number).join(', ')}`}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-red-600 bg-red-50 border border-red-200 px-2 py-0.5 rounded-lg">
                        <AlertCircle size={12} />
                        Unallocated
                      </span>
                    )}

                    {(guest.arrivalTime || guest.departureTime) && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-lg">
                        🕒 {guest.arrivalTime || guest.departureTime}
                      </span>
                    )}

                    {guest.phone && (
                      <span className="text-[11px] text-gray-400 font-mono">
                        {formatPhone(guest.phone)}
                      </span>
                    )}
                  </div>
                </div>

                  <div
                    className="flex items-center gap-1.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {/* Key Handover Quick Toggle */}
                    {enableKeyHandover && updateGuest && (
                      <button
                        type="button"
                        onClick={() =>
                          updateGuest(guest.id, {
                            keyGiven: !guest.keyGiven,
                            arrived: !guest.keyGiven ? true : guest.arrived,
                          })
                        }
                        className={`w-8 h-8 rounded-full border flex items-center justify-center active:scale-90 transition-all ${
                          guest.keyGiven
                            ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                            : 'bg-gray-50 text-gray-400 border-gray-200 hover:text-amber-600 hover:bg-amber-50'
                        }`}
                        title={guest.keyGiven ? 'Key already given (Tap to undo)' : 'Tap to mark Key Handed Over'}
                        aria-label="Key handed over status"
                      >
                        <Key size={14} />
                      </button>
                    )}

                    {guest.phone && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            if (enableWhatsAppSlip && assignedRooms.length > 0) {
                              openGuestWhatsAppSlip({
                                guest,
                                room: assignedRooms[0],
                                days,
                                config,
                                coordinatorName: user?.name,
                              })
                            } else {
                              window.open(
                                whatsappLink(
                                  guest.phone,
                                  `Jai Swaminarayan ${guest.name}, regarding your stay at Salangpur Katha...`
                                ),
                                '_blank',
                                'noopener,noreferrer'
                              )
                            }
                          }}
                          className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center hover:bg-emerald-100 active:scale-95 transition-all shadow-xs"
                          title={enableWhatsAppSlip && assignedRooms.length > 0 ? 'Send WhatsApp Room Slip' : 'WhatsApp'}
                          aria-label="WhatsApp"
                        >
                          <MessageCircle size={15} />
                        </button>
                        <a
                          href={telLink(guest.phone)}
                          className="w-8 h-8 rounded-full bg-green-50 text-green-600 border border-green-100 flex items-center justify-center hover:bg-green-100 active:scale-95 transition-all shadow-xs"
                          title="Call guest"
                          aria-label="Call"
                        >
                          <Phone size={15} />
                        </a>
                      </>
                    )}
                  </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
