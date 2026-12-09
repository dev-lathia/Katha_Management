import React from 'react'
import { MapPin, Users, Phone, Check, Flame } from 'lucide-react'
import { hasGuestBhet, hasGuestHaar } from '../../utils/exportMehman'

/**
 * Read-only, tap-to-select version of MehmanCard used in the Export modal's
 * "Select Guests" mode. Mirrors MehmanCard's info layout (name, guest count,
 * Aarti, Bhet & Haar badges, tags, city, reference) without the action buttons.
 */
export default function SelectableMehmanCard({ mehman, selected, onToggle }) {
  const hasBhet = hasGuestBhet(mehman)
  const isBhetDone = hasBhet && !!mehman.isGiftCompleted
  const giftUnits = hasBhet ? Math.max(1, parseInt(mehman.giftUnits, 10) || 1) : 0
  const hasHaar = hasGuestHaar(mehman)
  const isHaarDone = hasHaar && !!mehman.isHaarCompleted
  const peopleCount = parseInt(mehman.peopleCount, 10) || 1

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={selected}
      onClick={() => onToggle(mehman.id)}
      className={`w-full text-left rounded-2xl p-3 transition-all duration-150 border flex items-start gap-3 cursor-pointer active:scale-[0.99] ${
        selected
          ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-300/60 shadow-xs'
          : 'bg-white border-gray-200/90 hover:border-amber-300 shadow-xs'
      }`}
    >
      {/* Checkbox */}
      <span
        className={`mt-0.5 w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-colors ${
          selected ? 'bg-amber-600 border-amber-600 text-white' : 'bg-white border-gray-300'
        }`}
      >
        {selected && <Check size={13} strokeWidth={3} />}
      </span>

      <div className="flex-1 min-w-0">
        {/* Name & badges */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <h3 className="text-sm font-bold text-gray-900 leading-snug">{mehman.name}</h3>

          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200">
            <Users size={12} className="text-amber-700" />
            <span>
              {peopleCount} {peopleCount === 1 ? 'Guest' : 'Guests'}
            </span>
          </span>

          {mehman.hasAarti && (
            <span
              className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md ${
                mehman.isAartiCompleted
                  ? 'bg-orange-100 text-orange-950 border border-orange-300'
                  : 'bg-orange-50 text-orange-800 border border-orange-200'
              }`}
            >
              <Flame size={11} className="text-orange-600 shrink-0" />
              <span>{mehman.isAartiCompleted ? 'Aarti Done ✓' : 'Aarti Invitee'}</span>
            </span>
          )}

          {hasBhet && (
            <span
              className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md ${
                isBhetDone
                  ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                  : 'bg-amber-100 text-amber-900 border border-amber-300'
              }`}
            >
              {isBhetDone ? `Bhet Handed (${giftUnits}) ✓` : `Bhet Pending (${giftUnits})`}
            </span>
          )}

          {hasHaar && (
            <span
              className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md ${
                isHaarDone
                  ? 'bg-rose-100 text-rose-900 border border-rose-300'
                  : 'bg-rose-50 text-rose-800 border border-rose-200'
              }`}
            >
              {isHaarDone ? 'Haar Done ✓' : 'Haar Pending'}
            </span>
          )}

          {mehman.tags &&
            mehman.tags.map((tag) => (
              <span
                key={tag}
                className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 border border-gray-200"
              >
                {tag}
              </span>
            ))}
        </div>

        {/* Details */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-gray-500">
          {mehman.cityOrVillage && (
            <span className="flex items-center gap-1 font-medium text-gray-700">
              <MapPin size={13} className="text-amber-600 shrink-0" />
              {mehman.cityOrVillage}
            </span>
          )}
          {mehman.reference && (
            <span className="flex items-center gap-1 text-gray-600">
              <Users size={13} className="text-gray-400 shrink-0" />
              Ref: <strong className="text-gray-700">{mehman.reference}</strong>
            </span>
          )}
          {mehman.phone && (
            <span className="flex items-center gap-1 text-gray-600">
              <Phone size={12} className="text-gray-400 shrink-0" />
              {mehman.phone}
            </span>
          )}
        </div>

        {hasBhet && (mehman.additionalNames || mehman.giftNotes) && (
          <p className="text-[11px] text-amber-900 font-medium bg-amber-50/80 px-2 py-1 rounded-lg border border-amber-200/70 mt-1.5">
            Additional: <strong className="font-bold">{mehman.additionalNames || mehman.giftNotes}</strong>
          </p>
        )}
      </div>
    </button>
  )
}
