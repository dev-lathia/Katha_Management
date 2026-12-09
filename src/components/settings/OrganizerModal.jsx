import React, { useState } from 'react'
import { X, Crown, Phone, User, Home, Users, Briefcase, FileText, BookUser } from 'lucide-react'
import useScrollLock from '../../hooks/useScrollLock'
import { playSuccess, triggerHaptic } from '../../utils/audio'
import { pickContactFromDevice, isContactPickerSupported } from '../../utils/contactPicker'

const SUGGESTED_ROLES = [
  'Main Host (Mukhya Yajman)',
  'Core Committee Head',
  'Stage & Katha Coordinator',
  'Kitchen & Prasad Seva',
  'Guest Welcome & Transport',
  'Accounts & Logistics',
]

export default function OrganizerModal({ organizer, onClose, onSave }) {
  useScrollLock(true)
  const [formData, setFormData] = useState({
    name: organizer?.name || '',
    head: organizer?.head || '',
    role: organizer?.role || 'Main Host (Mukhya Yajman)',
    roomNumbers: organizer?.roomNumbers || '',
    memberCount: organizer?.memberCount || 4,
    memberNames: organizer?.memberNames || '',
    phone: organizer?.phone || '',
    notes: organizer?.notes || '',
  })

  const [errors, setErrors] = useState({})

  const handlePickContact = async () => {
    const res = await pickContactFromDevice()
    if (res?.contact?.phone) {
      setFormData((prev) => ({
        ...prev,
        phone: res.contact.phone,
      }))
      if (errors.phone) {
        setErrors((prev) => ({ ...prev, phone: null }))
      }
      triggerHaptic('light')
      playSuccess()
    }
  }

  const validate = () => {
    const errs = {}
    if (!formData.name.trim()) errs.name = 'Family name is required'
    if (!formData.phone.trim()) {
      errs.phone = 'Contact number is required'
    } else if (!/^\d{10}$/.test(formData.phone.replace(/[\s+-]/g, '').slice(-10))) {
      errs.phone = 'Valid 10-digit phone required'
    }
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!validate()) return
    onSave(formData)
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 my-auto">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-amber-600 to-amber-700 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center">
              <Crown size={16} />
            </div>
            <div>
              <h2 className="text-base font-bold">
                {organizer ? 'Edit Organizer Family' : 'Add Organizer Family'}
              </h2>
              <p className="text-[11px] text-amber-100">Fixed Host & Core Committee</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/20 transition-all text-white/90"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
          {/* Family Name */}
          <div>
            <div className="mb-1">
              <label className="block font-semibold text-gray-700">
                Family / Group Name <span className="text-red-500">*</span>
              </label>
            </div>
            <div className="relative">
              <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Dev & Parivar, Rameshbhai Host"
                className={`w-full pl-9 pr-3 py-2 rounded-xl border ${
                  errors.name ? 'border-red-500 bg-red-50' : 'border-gray-200'
                } focus:outline-none focus:ring-2 focus:ring-amber-500`}
              />
            </div>
            {errors.name && <p className="text-[11px] text-red-500 mt-1">{errors.name}</p>}
          </div>

          {/* Head & Total Members (2 cols) */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold text-gray-700 mb-1">Head of Group</label>
              <input
                type="text"
                value={formData.head}
                onChange={(e) => setFormData({ ...formData, head: e.target.value })}
                placeholder="Primary contact person"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-gray-700 mb-1">Total Members</label>
              <div className="relative">
                <Users size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="number"
                  min="1"
                  max="30"
                  value={formData.memberCount}
                  onChange={(e) => setFormData({ ...formData, memberCount: e.target.value })}
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>
          </div>

          {/* Member Names list */}
          <div>
            <label className="block font-semibold text-gray-700 mb-1">
              Member Names <span className="text-[10px] text-gray-400 font-normal">(Optional list of staying members)</span>
            </label>
            <textarea
              value={formData.memberNames}
              onChange={(e) => setFormData({ ...formData, memberNames: e.target.value })}
              placeholder="Names of staying members (e.g. Devbhai, Ramilaben, Jay, Priya)..."
              rows={2}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none text-xs"
            />
          </div>

          {/* Designated Room(s) */}
          <div>
            <label className="block font-semibold text-gray-700 mb-1">
              Designated Room(s)
            </label>
            <div className="relative">
              <Home size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={formData.roomNumbers}
                onChange={(e) => setFormData({ ...formData, roomNumbers: e.target.value })}
                placeholder="e.g. Room 101, 102 or Ground Floor Suite"
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <p className="text-[10px] text-gray-400 mt-0.5">
              These rooms will stay reserved for the organizers throughout all days.
            </p>
          </div>

          {/* Phone Number */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block font-semibold text-gray-700">
                Phone Number <span className="text-red-500">*</span>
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
              <Phone size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="tel"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="10-digit mobile number"
                className={`w-full pl-9 pr-3 py-2 rounded-xl border ${
                  errors.phone ? 'border-red-500 bg-red-50' : 'border-gray-200'
                } focus:outline-none focus:ring-2 focus:ring-amber-500`}
              />
            </div>
            {errors.phone && <p className="text-[11px] text-red-500 mt-1">{errors.phone}</p>}
          </div>

          {/* Role / Responsibility */}
          <div>
            <label className="block font-semibold text-gray-700 mb-1">Role / Department</label>
            <div className="relative mb-1.5">
              <Briefcase size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                placeholder="Select suggestion below or type custom"
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            {/* Quick chips */}
            <div className="flex flex-wrap gap-1">
              {SUGGESTED_ROLES.map((r) => (
                <button
                  type="button"
                  key={r}
                  onClick={() => setFormData({ ...formData, role: r })}
                  className={`px-2 py-0.5 rounded-full text-[10px] border transition-all ${
                    formData.role === r
                      ? 'bg-amber-100 text-amber-800 border-amber-300 font-bold'
                      : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block font-semibold text-gray-700 mb-1">Notes / Instructions</label>
            <div className="relative">
              <FileText size={15} className="absolute left-3 top-2.5 text-gray-400" />
              <textarea
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Any special notes or duties..."
                rows={2}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none"
              />
            </div>
          </div>

          {/* Buttons */}
          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-xl transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl shadow-md transition-all active:scale-95"
            >
              {organizer ? 'Save Changes' : 'Add Organizer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
