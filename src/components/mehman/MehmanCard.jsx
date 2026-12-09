import React from 'react'
import { MapPin, Users, Phone, Gift, Check, Clock, Tag, MoreVertical, Edit2, Trash2, Flame } from 'lucide-react'
import ContactButton from '../common/ContactButton'
import { playChime, playTap } from '../../utils/audio'

export default function MehmanCard({
  mehman,
  onToggleGift,
  onToggleHaar,
  onToggleAarti,
  onEdit,
  onDelete,
}) {
  const hasBhet =
    mehman.hasBhet !== undefined
      ? !!mehman.hasBhet
      : (parseInt(mehman.giftUnits, 10) || 0) > 0
  const isCompleted = hasBhet && !!mehman.isGiftCompleted
  const giftUnits = hasBhet ? Math.max(1, parseInt(mehman.giftUnits, 10) || 1) : 0
  // Haar Sanman is included for every guest unless explicitly disabled
  const hasHaar = mehman.hasHaar !== false
  const isHaarDone = hasHaar && !!mehman.isHaarCompleted
  const peopleCount = mehman.peopleCount || 1

  return (
    <div
      className={`rounded-2xl p-4 transition-all duration-200 border ${
        isCompleted
          ? 'bg-emerald-50/40 border-emerald-200/80 shadow-xs'
          : 'bg-white border-gray-200/90 hover:border-amber-300 shadow-xs'
      }`}
    >
      {/* Top Header: Name & Status */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm sm:text-base font-bold text-gray-900 leading-snug">
              {mehman.name}
            </h3>

            {/* People count badge */}
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200">
              <Users size={12} className="text-amber-700" />
              <span>{peopleCount} {peopleCount === 1 ? 'Guest' : 'Guests'}</span>
            </span>

            {/* Aarti Invitee badge */}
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

            {mehman.tags && mehman.tags.map((tag) => (
              <span
                key={tag}
                className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 border border-gray-200"
              >
                {tag}
              </span>
            ))}
          </div>

          {/* Subtitle / Details */}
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
              <ContactButton phone={mehman.phone} name={mehman.name} size="xs" />
            )}
          </div>
        </div>

        {/* Action icons */}
        <div className="flex items-center gap-1 shrink-0">
          {onEdit && (
            <button
              onClick={() => onEdit(mehman)}
              className="p-1.5 rounded-lg text-gray-400 hover:text-amber-700 hover:bg-amber-50 transition-colors"
              title="Edit Details"
            >
              <Edit2 size={15} />
            </button>
          )}
          {onDelete && (
            <button
              onClick={() => onDelete(mehman)}
              className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
              title="Delete"
            >
              <Trash2 size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Additional Recipient Names or Bhet sub-notes */}
      {hasBhet && (mehman.additionalNames || mehman.giftNotes) && (
        <p className="text-xs text-amber-900 font-medium bg-amber-50/80 px-2.5 py-1.5 rounded-lg border border-amber-200/70 mb-2">
          Additional: <strong className="font-bold">{mehman.additionalNames || mehman.giftNotes}</strong>
        </p>
      )}

      {mehman.notes && (
        <p className="text-xs text-gray-600 italic mb-2">
          "{mehman.notes}"
        </p>
      )}

      {/* Action Footer: Aarti, Haar & Bhet Toggles */}
      <div className="flex items-center justify-between pt-2.5 mt-2 border-t border-gray-100 gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-1 sm:flex-none">
          {/* Aarti Announcement Button (if designated) */}
          {mehman.hasAarti && (
            <button
              onClick={() => {
                if (!mehman.isAartiCompleted) playChime()
                else playTap()
                if (onToggleAarti) onToggleAarti(mehman.id)
              }}
              className={`flex-1 sm:flex-none h-9 px-3 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center justify-center gap-1.5 shrink-0 ${
                mehman.isAartiCompleted
                  ? 'bg-orange-600 text-white shadow-xs hover:bg-orange-700'
                  : 'bg-orange-100 text-orange-900 border border-orange-300 hover:bg-orange-200'
              }`}
              title="Toggle Aarti Call"
            >
              <Flame size={13} className={mehman.isAartiCompleted ? 'text-white' : 'text-orange-700'} />
              <span>{mehman.isAartiCompleted ? 'Aarti Done ✓' : 'Aarti Call'}</span>
            </button>
          )}

          {/* Haar Sanman Toggle (all guests) */}
          {hasHaar && (
            <button
              onClick={() => {
                if (!isHaarDone) playChime()
                else playTap()
                if (onToggleHaar) onToggleHaar(mehman.id)
              }}
              className={`flex-1 sm:flex-none h-9 px-3 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center justify-center gap-1.5 shrink-0 ${
                isHaarDone
                  ? 'bg-rose-600 text-white shadow-xs hover:bg-rose-700'
                  : 'bg-rose-50 text-rose-900 border border-rose-300 hover:bg-rose-100'
              }`}
              title="Toggle Haar Sanman"
            >
              {isHaarDone && <Check size={13} strokeWidth={3} />}
              <span>{isHaarDone ? 'Haar Done' : 'Haar Pending'}</span>
            </button>
          )}
        </div>

        {/* Bhet Status Toggle Button (only shown if guest has Bhet assigned) */}
        {hasBhet && (
          <button
            onClick={() => {
              if (!isCompleted) playChime()
              else playTap()
              onToggleGift(mehman.id)
            }}
            className={`flex-1 sm:flex-none h-9 px-3 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center justify-center gap-1.5 shrink-0 ${
              isCompleted
                ? 'bg-emerald-600 text-white shadow-xs hover:bg-emerald-700'
                : 'bg-amber-100 text-amber-900 border border-amber-300 hover:bg-amber-200'
            }`}
          >
            {isCompleted ? (
              <span className="flex items-center gap-1">
                <Check size={14} strokeWidth={3} />
                Bhet Handed ({giftUnits})
              </span>
            ) : (
              <span>Bhet Pending ({giftUnits})</span>
            )}
          </button>
        )}
      </div>
    </div>
  )
}
