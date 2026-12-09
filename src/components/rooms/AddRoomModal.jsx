import React, { useState, useEffect } from 'react'
import { X } from 'lucide-react'
import useScrollLock from '../../hooks/useScrollLock'
import { roomFromDay, todayEventDay } from '../../utils/roomAvailability'

/**
 * AddRoomModal — Add or edit a room form modal (bottom sheet on mobile).
 * @param {{
 *   isOpen: boolean,
 *   onClose: () => void,
 *   room: object | null,
 *   onSave: (data: object) => void
 * }} props
 */
export default function AddRoomModal({ isOpen = true, onClose, room, onSave, existingRooms = [], days = [] }) {
  useScrollLock(isOpen !== false)
  const [number, setNumber] = useState('')
  const [capacity, setCapacity] = useState(5)
  const [floor, setFloor] = useState('')
  const [notes, setNotes] = useState('')
  // Event day from which this room counts in the day-wise room totals
  const [fromDay, setFromDay] = useState(1)
  const [errors, setErrors] = useState({})

  const isEdit = room !== null && room !== undefined

  // Pre-fill form when editing
  useEffect(() => {
    if (isEdit) {
      setNumber(room.number || '')
      setCapacity(room.capacity || 5)
      setFloor(room.floor || '')
      setNotes(room.notes || '')
      setFromDay(roomFromDay(room))
    } else {
      setNumber('')
      setCapacity(5)
      setFloor('')
      setNotes('')
      setFromDay(todayEventDay())
    }
    setErrors({})
  }, [room, isOpen])

  function validate() {
    const errs = {}
    const cleanNum = number.trim().toLowerCase()
    if (!cleanNum) {
      errs.number = 'Room number is required'
    } else {
      const isDuplicate = existingRooms.some(
        (r) => r.id !== room?.id && String(r.number).trim().toLowerCase() === cleanNum
      )
      if (isDuplicate) {
        errs.number = `Room ${number.trim()} already exists!`
      }
    }
    if (!capacity || capacity < 1) errs.capacity = 'Capacity must be at least 1'
    if (capacity > 20) errs.capacity = 'Capacity cannot exceed 20'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (!validate()) return
    onSave({
      number: number.trim(),
      capacity: Number(capacity),
      floor: floor.trim(),
      notes: notes.trim(),
      fromDay: Number(fromDay) || 1,
    })
  }

  if (isOpen === false) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 transition-opacity duration-200"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-xl
        max-h-[90vh] overflow-y-auto animate-slide-up">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-100">
          <h2 className="text-lg font-bold text-gray-800">
            {isEdit ? 'Edit Room' : 'Add Room'}
          </h2>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full
              hover:bg-gray-100 transition-all duration-200"
          >
            <X size={18} className="text-gray-500" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {/* Room Number */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Room Number / Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              placeholder="e.g., 101, A-12"
              className={`w-full h-11 px-3 rounded-lg border text-sm
                focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent
                transition-all duration-200
                ${errors.number ? 'border-red-300 bg-red-50' : 'border-gray-200'}`}
            />
            {errors.number && (
              <p className="text-xs text-red-500 mt-1">{errors.number}</p>
            )}
          </div>

          {/* Capacity */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Capacity <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              value={capacity}
              onChange={(e) => setCapacity(parseInt(e.target.value) || '')}
              min={1}
              max={20}
              className={`w-full h-11 px-3 rounded-lg border text-sm
                focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent
                transition-all duration-200
                ${errors.capacity ? 'border-red-300 bg-red-50' : 'border-gray-200'}`}
            />
            {errors.capacity && (
              <p className="text-xs text-red-500 mt-1">{errors.capacity}</p>
            )}
          </div>

          {/* Floor */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Floor / Block
            </label>
            <input
              type="text"
              value={floor}
              onChange={(e) => setFloor(e.target.value)}
              placeholder="e.g., Ground Floor, Block A"
              className="w-full h-11 px-3 rounded-lg border border-gray-200 text-sm
                focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent
                transition-all duration-200"
            />
          </div>

          {/* Counts from Day */}
          {days.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Room available from
              </label>
              <select
                value={fromDay}
                onChange={(e) => setFromDay(Number(e.target.value))}
                className="w-full h-11 px-3 rounded-lg border border-gray-200 text-sm bg-white
                  focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
              >
                {days.map((d) => (
                  <option key={d.dayNum} value={d.dayNum}>
                    {d.shortLabel} · {d.label}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-gray-500 mt-1">
                The room is counted in the day-wise room totals from this day onwards.
              </p>
            </div>
          )}

          {/* Notes */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Notes
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any special notes about this room..."
              rows={3}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm resize-none
                focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent
                transition-all duration-200"
            />
          </div>

          {/* Buttons */}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 h-11 rounded-lg border border-gray-200 text-sm font-medium
                text-gray-600 hover:bg-gray-50 active:bg-gray-100
                transition-all duration-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 h-11 rounded-lg bg-amber-600 text-white text-sm font-medium
                hover:bg-amber-700 active:bg-amber-800
                transition-all duration-200 shadow-sm"
            >
              {isEdit ? 'Save Changes' : 'Add Room'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
