import React, { useState, useEffect, useMemo } from 'react'
import {
  X,
  User,
  Phone,
  MapPin,
  Users,
  Gift,
  Tag,
  FileText,
  CheckCircle2,
  Flame,
  BookUser,
  AlertTriangle,
} from 'lucide-react'
import { playSuccess, triggerHaptic } from '../../utils/audio'
import { pickContactFromDevice, isContactPickerSupported } from '../../utils/contactPicker'
import { formatEntryDateTime } from '../../utils/exportMehman'

import { findNameMatches } from '../../utils/nameMatch'

const entryTime = (d) => formatEntryDateTime(d?.seconds ? d.seconds * 1000 : d)

const COMMON_CITIES = ['Surat', 'Mandva', 'Ahmedabad', 'Rajkot', 'Bhavnagar']
const DEFAULT_TAGS = ['VIP', 'Family Relative', 'Samaj Leader', 'Trustee', 'Special Guest']

export default function AddMehmanModal({
  isOpen,
  onClose,
  onAdd,
  existingMehmans = [],
  configTags,
  user,
  days = [],
  currentDay = 1,
}) {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [peopleCount, setPeopleCount] = useState('1')
  const [cityOrVillage, setCityOrVillage] = useState('')
  const [reference, setReference] = useState('')
  const [dayNum, setDayNum] = useState(currentDay || 1)

  // Bhet (optional) & extra recipient fields
  const [hasBhet, setHasBhet] = useState(false)
  const [hasExtraGifts, setHasExtraGifts] = useState(false)
  const [extraGiftsCount, setExtraGiftsCount] = useState(1)
  const [recipientNames, setRecipientNames] = useState([''])
  const [isGiftCompleted, setIsGiftCompleted] = useState(false)
  const [isHaarCompleted, setIsHaarCompleted] = useState(false)
  const [hasAarti, setHasAarti] = useState(false)

  const [selectedTags, setSelectedTags] = useState([])
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const availableTags = configTags && configTags.length > 0 ? configTags : DEFAULT_TAGS

  // Live "already registered" suggestions while typing the name
  const [nameFocused, setNameFocused] = useState(false)
  const nameMatches = useMemo(() => findNameMatches(name, existingMehmans), [name, existingMehmans])
  // Same name, or same name with different Gujarati spelling
  const duplicateList = [...nameMatches.exact, ...nameMatches.spelling]
  const hasExactDuplicate = duplicateList.length > 0
  const suggestionList = [...duplicateList, ...nameMatches.similar]

  useEffect(() => {
    if (!isOpen) {
      setName('')
      setPhone('')
      setPeopleCount('1')
      setCityOrVillage('')
      setReference('')
      setDayNum(currentDay || 1)
      setHasBhet(false)
      setHasExtraGifts(false)
      setExtraGiftsCount(1)
      setRecipientNames([''])
      setSelectedTags([])
      setNotes('')
      setIsGiftCompleted(false)
      setIsHaarCompleted(false)
      setHasAarti(false)
    } else {
      setDayNum(currentDay || 1)
    }
  }, [isOpen, currentDay])

  if (!isOpen) return null

  const handlePickContact = async () => {
    const res = await pickContactFromDevice()
    if (res?.contact?.phone) {
      setPhone(res.contact.phone)
      triggerHaptic('light')
      playSuccess()
    }
  }

  const handleTagToggle = (tag) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    )
  }

  const handleExtraCountChange = (newCount) => {
    const validCount = Math.max(1, newCount)
    setExtraGiftsCount(validCount)
    setRecipientNames((prev) => {
      const next = [...prev]
      while (next.length < validCount) next.push('')
      return next.slice(0, validCount)
    })
  }

  const handleRecipientNameChange = (index, value) => {
    setRecipientNames((prev) => {
      const next = [...prev]
      next[index] = value
      return next
    })
  }

  // Total Bhet units: 1 base Bhet + extra units if assigned
  const totalGiftUnits = hasBhet
    ? hasExtraGifts
      ? 1 + Math.max(1, parseInt(extraGiftsCount, 10) || 1)
      : 1
    : 0

  const handleSubmit = async (e) => {
    e.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName) {
      alert('Please enter guest or family name')
      return
    }

    // Warn before saving a name that is already registered
    const { exact, spelling } = findNameMatches(trimmedName, existingMehmans)
    const dupes = [...exact, ...spelling]
    if (dupes.length > 0) {
      const d = dupes[0]
      const details = [d.cityOrVillage, d.reference && `Ref: ${d.reference}`, `Added: ${entryTime(d.createdAt)}`]
        .filter(Boolean)
        .join(' · ')
      const ok = window.confirm(
        `"${trimmedName}" ${exact.length ? 'is already registered' : 'looks like an already registered name (different spelling)'}${dupes.length > 1 ? ` (${dupes.length} times)` : ''}.\n\n` +
          `${details}\n\nAdd this name again anyway?`
      )
      if (!ok) return
    }

    const filteredRecipients = recipientNames
      .map((r) => (r || '').trim())
      .filter(Boolean)

    setSubmitting(true)
    try {
      await onAdd({
        name: trimmedName,
        phone: phone.trim(),
        peopleCount: Math.max(1, parseInt(peopleCount, 10) || 1),
        cityOrVillage: cityOrVillage.trim(),
        reference: reference.trim(),
        dayNum: parseInt(dayNum, 10) || 1,
        hasBhet: !!hasBhet,
        giftUnits: hasBhet ? totalGiftUnits : 0,
        additionalNames: hasBhet && hasExtraGifts ? filteredRecipients.join(', ') : '',
        tags: selectedTags,
        notes: notes.trim(),
        isGiftCompleted: hasBhet ? isGiftCompleted : false,
        hasHaar: true,
        isHaarCompleted: !!isHaarCompleted,
        hasAarti: !!hasAarti,
        isAartiCompleted: false,
        createdBy: user?.name || 'Reception Team',
      })
      playSuccess()
      onClose()
    } catch (err) {
      console.error(err)
      alert('Failed to save guest. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-fade-in overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden my-auto border border-gray-100 flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="px-5 py-4 bg-amber-600 text-white flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-base font-bold flex items-center gap-2">
              <Users size={18} />
              Register Guest / Family
            </h2>
            <p className="text-xs text-amber-100 mt-0.5">
              Rapid entry for attending listeners and families
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center text-white transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">
          {/* Guest Name */}
          <div>
            <div className="mb-1">
              <label className="block text-xs font-bold text-gray-800">
                Guest / Family Name <span className="text-red-500">*</span>
              </label>
            </div>
            <div className="relative">
              <User size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                onFocus={() => setNameFocused(true)}
                onBlur={() => setTimeout(() => setNameFocused(false), 150)}
                autoComplete="off"
                placeholder="e.g. Ramesh Patel Family"
                className={`w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border outline-none focus:ring-2 font-medium ${
                  hasExactDuplicate
                    ? 'border-red-400 focus:ring-red-400 bg-red-50/40'
                    : 'border-gray-300 focus:ring-amber-500'
                }`}
              />

              {/* Already-registered suggestions (like a search bar) */}
              {nameFocused && suggestionList.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1 z-20 bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden">
                  <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-500 bg-gray-50 border-b border-gray-100">
                    Already registered
                  </div>
                  <ul className="max-h-56 overflow-y-auto">
                    {suggestionList.map((m) => {
                      const isExact = nameMatches.exact.includes(m)
                      const isSpelling = nameMatches.spelling.includes(m)
                      const isDup = isExact || isSpelling
                      return (
                        <li
                          key={m.id}
                          className={`px-3 py-2 border-b border-gray-100 last:border-0 ${isDup ? 'bg-red-50' : ''}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-sm font-semibold ${isDup ? 'text-red-800' : 'text-gray-900'}`}>
                              {m.name}
                            </span>
                            {isDup && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-600 text-white shrink-0">
                                {isExact ? 'SAME NAME' : 'SAME (SPELLING)'}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-gray-500 mt-0.5">
                            {[
                              `${parseInt(m.peopleCount, 10) || 1} guest(s)`,
                              m.cityOrVillage,
                              m.reference && `Ref: ${m.reference}`,
                              `Added ${entryTime(m.createdAt)}`,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )}
            </div>

            {/* Duplicate warning (stays visible after the list closes) */}
            {hasExactDuplicate && (
              <p className="mt-1.5 flex items-start gap-1.5 text-[11px] font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5">
                <AlertTriangle size={14} className="shrink-0 mt-px" />
                <span>
                  {nameMatches.exact.length > 0
                    ? 'This name is already registered'
                    : 'A similar name with different spelling is already registered'}
                  {duplicateList.length > 1 ? ` (${duplicateList.length} times)` : ''}. Check the list
                  before adding again.
                </span>
              </p>
            )}
          </div>

          {/* Phone Number & Total People Count */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-gray-700">
                  Phone Number (Optional)
                </label>
                {isContactPickerSupported() && (
                  <button
                    type="button"
                    onClick={handlePickContact}
                    className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 hover:text-amber-800 bg-amber-50 hover:bg-amber-100 px-2 py-0.5 rounded-lg border border-amber-200 transition-all active:scale-95 shadow-2xs"
                    title="Pick phone number directly from your contacts"
                  >
                    <BookUser size={11} />
                    <span>From Phone Contacts</span>
                  </button>
                )}
              </div>
              <div className="relative">
                <Phone size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile"
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-gray-300 outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Total Guests in Group
              </label>
              <div className="relative">
                <Users size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={peopleCount}
                  onChange={(e) => {
                    const cleaned = e.target.value.replace(/\D/g, '')
                    setPeopleCount(
                      cleaned === '' ? '' : String(Math.min(500, parseInt(cleaned, 10)))
                    )
                  }}
                  onBlur={() => {
                    if (peopleCount === '' || parseInt(peopleCount, 10) < 1) {
                      setPeopleCount('1')
                    }
                  }}
                  placeholder="Total people"
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-gray-300 outline-none focus:ring-2 focus:ring-amber-500 font-bold"
                />
              </div>
            </div>
          </div>

          {/* Village/City & Reference */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                City / Village
              </label>
              <div className="relative">
                <MapPin size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={cityOrVillage}
                  onChange={(e) => setCityOrVillage(e.target.value)}
                  placeholder="e.g. Surat, Mandva"
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-gray-300 outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              {/* Quick City chips: Surat, Mandva, Ahmedabad, Rajkot, Bhavnagar */}
              <div className="flex flex-wrap gap-1 mt-1.5">
                {COMMON_CITIES.map((c) => (
                  <button
                    type="button"
                    key={c}
                    onClick={() => setCityOrVillage(c)}
                    className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 hover:bg-amber-100 text-gray-700 hover:text-amber-800 border border-gray-200"
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Reference (Invited By)
              </label>
              <div className="relative">
                <Users size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="e.g. Vinodbhai, Rameshbhai"
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-gray-300 outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>
          </div>

          {/* Bhet Allocation Section */}
          <div className="p-3.5 bg-gradient-to-r from-amber-50/70 to-orange-50/70 rounded-xl border border-amber-200 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-xs font-bold text-amber-950 block">
                  Bhet Allocation
                </span>
                <span className="text-[11px] text-gray-500">
                  Will this guest/family receive Bhet?
                </span>
              </div>
              {hasBhet ? (
                <span className="text-xs font-extrabold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 shrink-0">
                  {totalGiftUnits} Bhet
                </span>
              ) : (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 border border-gray-200 shrink-0">
                  No Bhet
                </span>
              )}
            </div>

            {/* Yes / No Selection for Bhet */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light')
                  setHasBhet(false)
                }}
                className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  !hasBhet
                    ? 'bg-gray-800 text-white border-gray-800 shadow-xs'
                    : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                }`}
              >
                No Bhet
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light')
                  setHasBhet(true)
                }}
                className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  hasBhet
                    ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                    : 'bg-white text-amber-900 border-amber-200 hover:bg-amber-50'
                }`}
              >
                Yes, Assign Bhet
              </button>
            </div>

            {hasBhet && (
              <div className="pt-2 border-t border-amber-200/60 space-y-2.5 animate-fade-in">
                {/* Checkbox to expand extra bhet units */}
                <label className="flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={hasExtraGifts}
                    onChange={(e) => {
                      const checked = e.target.checked
                      setHasExtraGifts(checked)
                      if (checked && recipientNames.length === 0) {
                        setRecipientNames([''])
                      }
                    }}
                    className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 border-gray-300"
                  />
                  <span>Add extra Bhet units (for brothers / additional family members)</span>
                </label>

                {/* Expandable Extra Bhet Section */}
                {hasExtraGifts && (
                  <div className="pt-2 border-t border-amber-200/60 space-y-2.5 animate-fade-in">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-gray-700">
                        Extra Bhet Count (+):
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleExtraCountChange(extraGiftsCount - 1)}
                          className="w-7 h-7 rounded-lg bg-white border border-gray-300 font-bold text-gray-700 hover:bg-gray-100 flex items-center justify-center text-sm shadow-xs"
                        >
                          -
                        </button>
                        <span className="w-8 text-center font-black text-amber-800 text-sm">
                          +{extraGiftsCount}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleExtraCountChange(extraGiftsCount + 1)}
                          className="w-7 h-7 rounded-lg bg-white border border-gray-300 font-bold text-gray-700 hover:bg-gray-100 flex items-center justify-center text-sm shadow-xs"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    {/* Dynamic individual recipient fields */}
                    <div className="space-y-2 pt-1">
                      {Array.from({ length: extraGiftsCount }).map((_, idx) => (
                        <div key={idx}>
                          <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                            Recipient {idx + 2} Name:
                          </label>
                          <input
                            type="text"
                            value={recipientNames[idx] || ''}
                            onChange={(e) => handleRecipientNameChange(idx, e.target.value)}
                            placeholder={`Recipient ${idx + 2} Name (e.g. Brother / Relative)`}
                            className="w-full px-3 py-1.5 text-xs rounded-lg border border-amber-200 bg-white outline-none focus:ring-2 focus:ring-amber-500 placeholder-gray-400"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Checkbox: Bhet already handed over */}
                <div className="pt-1 border-t border-amber-200/50">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-gray-700 select-none">
                    <input
                      type="checkbox"
                      checked={isGiftCompleted}
                      onChange={(e) => setIsGiftCompleted(e.target.checked)}
                      className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 border-gray-300"
                    />
                    <span>Bhet already handed over</span>
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* Haar Sanman (included by default for every guest) */}
          <div className="p-3 bg-gradient-to-r from-rose-50/80 to-pink-50/70 rounded-xl border border-rose-200 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-xs font-bold text-rose-950 block">Haar Sanman</span>
                <span className="text-[11px] text-gray-500">
                  Included by default for every guest / family
                </span>
              </div>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-900 border border-rose-300 shrink-0">
                Included ✓
              </span>
            </div>
            <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-gray-700 select-none pt-1 border-t border-rose-200/60">
              <input
                type="checkbox"
                checked={isHaarCompleted}
                onChange={(e) => setIsHaarCompleted(e.target.checked)}
                className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500 border-gray-300"
              />
              <span>Haar already handed over</span>
            </label>
          </div>

          {/* Aarti Invitee Section */}
          <div className="p-3 bg-gradient-to-r from-orange-50/80 to-amber-50/80 rounded-xl border border-orange-200">
            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={hasAarti}
                onChange={(e) => setHasAarti(e.target.checked)}
                className="w-4 h-4 rounded text-orange-600 focus:ring-orange-500 border-gray-300"
              />
              <div className="flex-1">
                <span className="text-xs font-bold text-orange-950 flex items-center gap-1.5">
                  <Flame size={14} className="text-orange-600" />
                  Designated for Aarti Stage Honour
                </span>
                <p className="text-[11px] text-gray-500">
                  Mark if this guest/family will be called to the stage specifically for Aarti
                </p>
              </div>
            </label>
          </div>

          {/* Tags */}
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1.5 flex items-center gap-1.5">
              <Tag size={14} className="text-gray-400" />
              Category / Tags
            </label>
            <div className="flex flex-wrap gap-1.5">
              {availableTags.map((tag) => {
                const isSelected = selectedTags.includes(tag)
                return (
                  <button
                    type="button"
                    key={tag}
                    onClick={() => handleTagToggle(tag)}
                    className={`text-xs px-2.5 py-1 rounded-lg border font-medium transition-all ${
                      isSelected
                        ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                        : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    {tag}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1 flex items-center gap-1.5">
              <FileText size={14} className="text-gray-400" />
              Optional Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any seating requests or special instructions..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-gray-300 outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {/* Action buttons */}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-gray-300 text-gray-700 text-xs font-bold hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-2.5 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 active:scale-[0.98] transition-all flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-60"
            >
              <CheckCircle2 size={16} />
              {submitting ? 'Saving...' : 'Save Guest'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
