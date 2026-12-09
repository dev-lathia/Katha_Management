import React, { useState } from 'react'
import { X, Layers } from 'lucide-react'
import useScrollLock from '../../hooks/useScrollLock'
import { inferFloorFromRoom } from '../../utils/helpers'

/**
 * BulkAddRoom — Bulk add rooms modal (bottom sheet on mobile).
 * @param {{
 *   isOpen: boolean,
 *   onClose: () => void,
 *   onSave: (rooms: Array<{ number: string, capacity: number, floor: string }>) => void
 * }} props
 */
export default function BulkAddRoom({ isOpen = true, onClose, onSave, existingRooms = [] }) {
  useScrollLock(isOpen !== false)
  const [prefix, setPrefix] = useState('')
  const [fromNum, setFromNum] = useState('')
  const [toNum, setToNum] = useState('')
  const [capacity, setCapacity] = useState(5)
  const [floor, setFloor] = useState('')
  const [errors, setErrors] = useState({})

  const from = parseInt(fromNum, 10) || 0
  const to = parseInt(toNum, 10) || 0
  const count = to >= from && from > 0 ? to - from + 1 : 0
  const prefixClean = prefix.trim() ? `${prefix.trim()} ` : ''

  function validate() {
    const errs = {}
    if (!fromNum || from <= 0) errs.from = 'Enter a valid starting number'
    if (!toNum || to <= 0) errs.to = 'Enter a valid ending number'
    if (from > 0 && to > 0 && to < from) errs.to = 'Must be ≥ From number'
    if (count > 50) errs.to = 'Maximum 50 rooms at once'
    if (!capacity || capacity < 1) errs.capacity = 'Capacity must be at least 1'
    if (capacity > 20) errs.capacity = 'Capacity cannot exceed 20'

    // Prevent duplicate room additions
    if (from > 0 && to >= from) {
      const existingSet = new Set(
        existingRooms.map((r) => String(r.number).trim().toLowerCase())
      )
      const duplicates = []
      for (let i = from; i <= to; i++) {
        const fullNum = `${prefixClean}${i}`.trim().toLowerCase()
        if (existingSet.has(fullNum)) {
          duplicates.push(`${prefixClean}${i}`.trim())
        }
      }
      if (duplicates.length > 0) {
        errs.from = `Rooms already exist: ${duplicates.slice(0, 5).join(', ')}${
          duplicates.length > 5 ? ` (+${duplicates.length - 5} more)` : ''
        }`
      }
    }

    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (!validate()) return

    const rooms = []
    for (let i = from; i <= to; i++) {
      const fullNum = `${prefixClean}${i}`.trim()
      rooms.push({
        number: fullNum,
        capacity: Number(capacity),
        floor: floor.trim() || inferFloorFromRoom(fullNum),
        notes: '',
      })
    }
    onSave(rooms)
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
          <div className="flex items-center gap-2">
            <Layers size={18} className="text-amber-600" />
            <h2 className="text-lg font-bold text-gray-800">Bulk Add Rooms</h2>
          </div>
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
          {/* Block / Prefix Input */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Block / Prefix (Optional)
            </label>
            <input
              type="text"
              value={prefix}
              onChange={(e) => setPrefix(e.target.value)}
              placeholder="e.g., A, B, Block A (leave blank for numbers only)"
              className="w-full h-11 px-3 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {/* From / To Row */}
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                From Number <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                value={fromNum}
                onChange={(e) => setFromNum(e.target.value)}
                placeholder="e.g., 201"
                min={1}
                className={`w-full h-11 px-3 rounded-lg border text-sm
                  focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent
                  transition-all duration-200
                  ${errors.from ? 'border-red-300 bg-red-50' : 'border-gray-200'}`}
              />
              {errors.from && (
                <p className="text-xs text-red-500 mt-1">{errors.from}</p>
              )}
            </div>
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                To Number <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                value={toNum}
                onChange={(e) => setToNum(e.target.value)}
                placeholder="e.g., 220"
                min={1}
                className={`w-full h-11 px-3 rounded-lg border text-sm
                  focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent
                  transition-all duration-200
                  ${errors.to ? 'border-red-300 bg-red-50' : 'border-gray-200'}`}
              />
              {errors.to && (
                <p className="text-xs text-red-500 mt-1">{errors.to}</p>
              )}
            </div>
          </div>

          {/* Capacity */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Capacity (per room)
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

          {/* Preview */}
          {count > 0 && count <= 50 && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
              <p className="text-sm text-amber-800 font-medium">
                Will create {count} room{count !== 1 ? 's' : ''}: {from}–{to}
              </p>
              <p className="text-xs text-amber-600 mt-0.5">
                Each with capacity {capacity || 5} · {floor || 'No floor set'}
              </p>
            </div>
          )}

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
              disabled={count === 0}
              className="flex-1 h-11 rounded-lg bg-amber-600 text-white text-sm font-medium
                hover:bg-amber-700 active:bg-amber-800 disabled:bg-gray-300 disabled:cursor-not-allowed
                transition-all duration-200 shadow-sm"
            >
              Add {count > 0 ? count : ''} Room{count !== 1 ? 's' : ''}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
