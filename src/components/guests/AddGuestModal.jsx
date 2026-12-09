import { useState, useEffect, useRef, useMemo } from 'react'
import { X, ArrowRight, Check, Users, AlertCircle, Phone, Calendar, Sparkles, BookUser } from 'lucide-react'
import HourPicker from '../common/HourPicker'
import useScrollLock from '../../hooks/useScrollLock'
import { playSuccess, triggerHaptic } from '../../utils/audio'
import { pickContactFromDevice, isContactPickerSupported } from '../../utils/contactPicker'

export default function AddGuestModal({
  isOpen,
  onClose,
  guest,
  onSave,
  days = [],
  currentDay = 1,
  existingTags = [],
}) {
  useScrollLock(isOpen)
  const [name, setName] = useState('')
  const [headOfGroup, setHeadOfGroup] = useState('')
  const [memberCount, setMemberCount] = useState(1)
  const [phone, setPhone] = useState('')
  const [memberNames, setMemberNames] = useState('')
  const [arrivalDay, setArrivalDay] = useState(currentDay || 1)
  const [departureDay, setDepartureDay] = useState(currentDay || 1)
  const [arrivalTime, setArrivalTime] = useState('')
  const [departureTime, setDepartureTime] = useState('')
  const [familyTag, setFamilyTag] = useState('')
  const [notes, setNotes] = useState('')
  const [status, setStatus] = useState('confirmed')
  const [errors, setErrors] = useState({})
  const [showTagSuggestions, setShowTagSuggestions] = useState(false)
  const tagInputRef = useRef(null)

  const isEdit = !!guest
  const totalDays = days?.length || 7

  useEffect(() => {
    if (guest) {
      setName(guest.name || '')
      setHeadOfGroup(guest.headOfGroup || '')
      setMemberCount(guest.memberCount || 1)
      setPhone(guest.phone || '')
      setMemberNames(guest.memberNames || '')
      setArrivalDay(guest.arrivalDay || 1)
      setDepartureDay(guest.departureDay || guest.arrivalDay || 1)
      setArrivalTime(guest.arrivalTime || '')
      setDepartureTime(guest.departureTime || '')
      setFamilyTag(guest.familyTag || '')
      setNotes(guest.notes || '')
      setStatus(guest.status || 'confirmed')
      setErrors({})
    } else {
      resetForm()
    }
  }, [guest, isOpen, currentDay])

  const resetForm = () => {
    const defaultDay = Math.max(1, Math.min(totalDays, currentDay || 1))
    setName('')
    setHeadOfGroup('')
    setMemberCount(1)
    setPhone('')
    setMemberNames('')
    setArrivalDay(defaultDay)
    setDepartureDay(defaultDay) // Default arrival and departure to same current date
    setArrivalTime('')
    setDepartureTime('')
    setFamilyTag('')
    setNotes('')
    setStatus('confirmed')
    setErrors({})
  }

  const filteredTags = useMemo(() => {
    if (!familyTag.trim()) return existingTags
    return existingTags.filter((t) =>
      t.toLowerCase().includes(familyTag.toLowerCase())
    )
  }, [familyTag, existingTags])

  const handlePickContact = async () => {
    const res = await pickContactFromDevice()
    if (res?.contact?.phone) {
      setPhone(res.contact.phone)
      if (errors.phone) setErrors((prev) => ({ ...prev, phone: null }))
      triggerHaptic('light')
      playSuccess()
    }
  }

  const validate = () => {
    const errs = {}

    // Name
    if (!name.trim()) {
      errs.name = 'Guest Name is required'
    }

    // Phone (Compulsory 10 digits)
    const cleanedPhone = phone.replace(/\D/g, '')
    if (!cleanedPhone) {
      errs.phone = 'Phone number is compulsory'
    } else if (cleanedPhone.length !== 10) {
      errs.phone = 'Please enter a valid 10-digit mobile number'
    }

    // Member count
    const numMembers = parseInt(memberCount, 10)
    if (isNaN(numMembers) || numMembers < 1) {
      errs.memberCount = 'At least 1 member is required'
    }

    // Arrival & Departure dates
    const arr = parseInt(arrivalDay, 10)
    const dep = parseInt(departureDay, 10)
    if (dep < arr) {
      errs.departureDay = 'Departure day cannot be before arrival day'
    }

    // Validate that arrival is not in the past relative to active event day
    if (currentDay > 1 && arr < currentDay && !isEdit) {
      errs.arrivalDay = `Event is already on Day ${currentDay}. Please select Day ${currentDay} or later.`
    }

    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = (andAllocate = false) => {
    if (!validate()) return

    playSuccess()
    onSave({
      name: name.trim(),
      headOfGroup: headOfGroup.trim(),
      memberCount: parseInt(memberCount, 10),
      phone: phone.trim(),
      memberNames: memberNames.trim(),
      arrivalDay: parseInt(arrivalDay, 10),
      departureDay: parseInt(departureDay, 10),
      arrivalTime: arrivalTime || '',
      departureTime: departureTime || '',
      familyTag: familyTag.trim(),
      notes: notes.trim(),
      status,
      andAllocate,
    })
  }

  if (!isOpen) return null

  const parsedMemberCount = parseInt(memberCount, 10) || 1

  return (
    <div className="fixed inset-0 z-50 modal-backdrop bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="modal-content bg-white w-full sm:max-w-lg sm:rounded-2xl rounded-t-2xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-slide-up">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-100 bg-gradient-to-r from-amber-50/70 to-orange-50/50">
          <div>
            <h2 className="text-base font-bold text-gray-900">
              {isEdit ? 'Edit Guest' : 'Add Guest / Family'}
            </h2>
            <p className="text-[11px] text-gray-500">
              {isEdit ? 'Update guest contact & stay details' : 'Register guest and allocate room'}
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

        {/* Form Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
          {/* Guest Name & Head of Group */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Guest / Family Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value)
                  if (errors.name) setErrors((prev) => ({ ...prev, name: null }))
                }}
                placeholder="e.g. Varun Patel / Patel Family"
                className={`w-full px-3 py-2.5 rounded-xl border text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all ${
                  errors.name ? 'border-red-400 bg-red-50/50' : 'border-gray-200 bg-gray-50 focus:bg-white'
                }`}
              />
              {errors.name && <p className="text-[11px] text-red-500 font-semibold mt-1">{errors.name}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Head of the Group <span className="text-[11px] text-gray-400 font-normal">(Title / Relation)</span>
              </label>
              <input
                type="text"
                value={headOfGroup}
                onChange={(e) => setHeadOfGroup(e.target.value)}
                placeholder="e.g. Motabhai / Kaka / Uncle"
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all"
              />
            </div>
          </div>

          {/* Members Count & Compulsory Phone */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Total Members <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="1"
                  max="30"
                  value={memberCount}
                  onChange={(e) => {
                    setMemberCount(e.target.value)
                    if (errors.memberCount) setErrors((prev) => ({ ...prev, memberCount: null }))
                  }}
                  className={`w-full px-3 py-2.5 rounded-xl border text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                    errors.memberCount ? 'border-red-400 bg-red-50/50' : 'border-gray-200 bg-gray-50 focus:bg-white'
                  }`}
                />
              </div>
              {errors.memberCount && (
                <p className="text-[11px] text-red-500 font-semibold mt-1">{errors.memberCount}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-gray-700">
                  Phone Number <span className="text-red-500">*</span>
                </label>
                {isContactPickerSupported() && (
                  <button
                    type="button"
                    onClick={handlePickContact}
                    className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 hover:text-amber-800 bg-amber-50 hover:bg-amber-100 px-2 py-0.5 rounded-lg border border-amber-200 transition-all active:scale-95 shadow-2xs"
                    title="Pick phone number directly from phone contacts"
                  >
                    <BookUser size={11} />
                    <span>From Phone Contacts</span>
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type="tel"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value)
                    if (errors.phone) setErrors((prev) => ({ ...prev, phone: null }))
                  }}
                  placeholder="10-digit mobile"
                  className={`w-full px-3 py-2.5 rounded-xl border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                    errors.phone ? 'border-red-400 bg-red-50/50' : 'border-gray-200 bg-gray-50 focus:bg-white'
                  }`}
                />
              </div>
              {errors.phone && (
                <p className="text-[11px] text-red-500 font-semibold mt-1">{errors.phone}</p>
              )}
            </div>
          </div>

          {/* Large Family Helper Banner */}
          {parsedMemberCount > 4 && (
            <div className="bg-amber-50/90 border border-amber-200 rounded-xl p-2.5 flex items-start gap-2 text-amber-900 text-xs">
              <Sparkles size={16} className="text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">
                  Large Family ({parsedMemberCount} members):
                </p>
                <p className="text-[11px] text-amber-800 mt-0.5">
                  Rooms fit 4–6 people. In the next step, you can split this group across 2+ rooms (e.g. Gents / Ladies).
                </p>
              </div>
            </div>
          )}

          {/* Arrival / Departure Days (with actual dates & compulsory validation) */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Arrival Date <span className="text-red-500">*</span>
              </label>
              <select
                value={arrivalDay}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10)
                  setArrivalDay(val)
                  if (departureDay < val) setDepartureDay(val)
                  if (errors.arrivalDay) setErrors((prev) => ({ ...prev, arrivalDay: null }))
                }}
                className={`w-full px-3 py-2.5 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                  errors.arrivalDay ? 'border-red-400 bg-red-50/50' : 'border-gray-200 bg-gray-50 focus:bg-white'
                }`}
              >
                {Array.from({ length: totalDays }, (_, i) => i + 1).map((d) => {
                  const dayObj = days[d - 1]
                  return (
                    <option key={d} value={d}>
                      Day {d} {dayObj ? `(${dayObj.label})` : ''}
                    </option>
                  )
                })}
              </select>
              {errors.arrivalDay && (
                <p className="text-[11px] text-red-500 font-semibold mt-1">{errors.arrivalDay}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Departure Date <span className="text-red-500">*</span>
              </label>
              <select
                value={departureDay}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10)
                  setDepartureDay(val)
                  if (errors.departureDay) setErrors((prev) => ({ ...prev, departureDay: null }))
                }}
                className={`w-full px-3 py-2.5 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                  errors.departureDay ? 'border-red-400 bg-red-50/50' : 'border-gray-200 bg-gray-50 focus:bg-white'
                }`}
              >
                {Array.from({ length: totalDays }, (_, i) => i + 1).map((d) => {
                  const dayObj = days[d - 1]
                  return (
                    <option key={d} value={d} disabled={d < arrivalDay}>
                      Day {d} {dayObj ? `(${dayObj.label})` : ''}
                    </option>
                  )
                })}
              </select>
              {errors.departureDay && (
                <p className="text-[11px] text-red-500 font-semibold mt-1">{errors.departureDay}</p>
              )}
            </div>
          </div>

          {/* Coming / Leaving Hour (Interactive clock selection for meal planning) */}
          <div className="grid grid-cols-2 gap-3">
            <HourPicker
              label="Arrival Time"
              value={arrivalTime}
              onChange={setArrivalTime}
              placeholder="Select Hour"
            />
            <HourPicker
              label="Departure Time"
              value={departureTime}
              onChange={setDepartureTime}
              placeholder="Select Hour"
            />
          </div>

          {/* Family Branch / Tag */}
          <div className="relative">
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Family Branch / City Tag
            </label>
            <input
              ref={tagInputRef}
              type="text"
              value={familyTag}
              onChange={(e) => {
                setFamilyTag(e.target.value)
                setShowTagSuggestions(true)
              }}
              onFocus={() => setShowTagSuggestions(true)}
              onBlur={() => setTimeout(() => setShowTagSuggestions(false), 200)}
              placeholder="e.g. Surat, Viramgam, Mama Family..."
              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-xs font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all"
            />
            {showTagSuggestions && filteredTags.length > 0 && (
              <div className="absolute z-10 left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg max-h-32 overflow-y-auto p-1">
                {filteredTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault()
                      setFamilyTag(tag)
                      setShowTagSuggestions(false)
                    }}
                    className="w-full text-left px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-amber-50 rounded-lg transition-all"
                  >
                    🏷️ {tag}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Member Names list */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Member Names <span className="text-[11px] text-gray-400 font-normal">(Optional list)</span>
            </label>
            <textarea
              value={memberNames}
              onChange={(e) => setMemberNames(e.target.value)}
              placeholder="Names of members staying in rooms (e.g. Ramesh, Geeta, Rahul, Ananya)..."
              rows={2}
              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none transition-all"
            />
          </div>

          {/* Notes & Preferences */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Notes & Preferences <span className="text-[11px] text-gray-400 font-normal">(Ground floor, elders, etc.)</span>
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Elders need ground floor, gender split needed"
              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all"
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="p-4 border-t border-gray-100 bg-gray-50/80 flex flex-col gap-2">
          {isEdit ? (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-3 rounded-xl bg-white border border-gray-200 text-gray-700 text-xs font-bold hover:bg-gray-100 transition-all shadow-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleSubmit(false)}
                className="flex-1 py-3 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 active:scale-95 transition-all shadow-xs"
              >
                Save Changes
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleSubmit(false)}
                className="flex-1 py-3 rounded-xl bg-white border border-gray-300 text-gray-700 text-xs font-bold hover:bg-gray-100 transition-all shadow-xs"
              >
                Save (Allocate Later)
              </button>
              <button
                type="button"
                onClick={() => handleSubmit(true)}
                className="flex-1 py-3 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 active:scale-95 transition-all shadow-xs flex items-center justify-center gap-1.5"
              >
                <span>Allocate Room</span>
                <ArrowRight size={15} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
