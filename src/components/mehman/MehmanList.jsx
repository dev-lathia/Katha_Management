import React, { useState, useMemo } from 'react'
import { Plus, Search, Users, UserPlus, Printer, Flame } from 'lucide-react'
import MehmanCard from './MehmanCard'
import { triggerHaptic } from '../../utils/audio'
import { hasGuestBhet, hasGuestHaar } from '../../utils/exportMehman'

const sumPeople = (list) => list.reduce((sum, m) => sum + (parseInt(m.peopleCount, 10) || 1), 0)
const bhetUnits = (m) => Math.max(1, parseInt(m.giftUnits, 10) || 1)

// Per-category config: which guests belong, and what "completed" means
const CATEGORY = {
  bhet: { has: hasGuestBhet, done: (m) => !!m.isGiftCompleted },
  haar: { has: hasGuestHaar, done: (m) => !!m.isHaarCompleted },
  aarti: { has: (m) => !!m.hasAarti, done: (m) => !!m.isAartiCompleted },
}

const LABEL = { all: 'Total', bhet: 'Bhet', haar: 'Haar', aarti: 'Aarti' }

// Sub-filter pill styles per category
const SUB_STYLE = {
  bhet: {
    wrap: 'bg-amber-50/70 border-amber-200/80',
    active: 'bg-amber-600',
    text: 'text-amber-900/80 hover:text-amber-900',
    pending: 'Pending Bhet',
    done: 'Handed',
    all: 'All Bhet',
  },
  haar: {
    wrap: 'bg-rose-50/70 border-rose-200/80',
    active: 'bg-rose-600',
    text: 'text-rose-900/80 hover:text-rose-900',
    pending: 'Pending Haar',
    done: 'Haar Done ✓',
    all: 'All Haar',
  },
  aarti: {
    wrap: 'bg-orange-50/70 border-orange-200/80',
    active: 'bg-orange-600',
    text: 'text-orange-950/80 hover:text-orange-950',
    pending: 'Pending Call',
    done: 'Aarti Done ✓',
    all: 'All Aarti',
  },
}

export default function MehmanList({
  mehmans = [],
  onToggleGift,
  onToggleHaar,
  onToggleAarti,
  onAddClick,
  onExportClick,
  onEditClick,
  onDeleteClick,
}) {
  const [categoryMode, setCategoryMode] = useState('all') // 'all' | 'bhet' | 'haar' | 'aarti'
  const [subFilter, setSubFilter] = useState('all') // 'all' | 'pending' | 'completed'
  const [search, setSearch] = useState('')

  const totalFamilies = mehmans.length
  const totalAttendees = useMemo(() => sumPeople(mehmans), [mehmans])

  // Stats per category
  const stats = useMemo(() => {
    const out = {}
    Object.entries(CATEGORY).forEach(([key, cfg]) => {
      const list = mehmans.filter(cfg.has)
      const done = list.filter(cfg.done).length
      out[key] = {
        total: list.length,
        attendees: sumPeople(list),
        done,
        pending: list.length - done,
      }
    })
    const bhetList = mehmans.filter(hasGuestBhet)
    out.bhet.units = bhetList.reduce((s, m) => s + bhetUnits(m), 0)
    out.bhet.unitsHanded = bhetList.reduce(
      (s, m) => s + (m.isGiftCompleted ? bhetUnits(m) : parseInt(m.giftsGivenCount, 10) || 0),
      0
    )
    return out
  }, [mehmans])

  // Filtered by category, sub-filter and search
  const displayedMehmans = useMemo(() => {
    const cfg = CATEGORY[categoryMode]
    return mehmans.filter((m) => {
      if (cfg) {
        if (!cfg.has(m)) return false
        if (subFilter === 'pending' && cfg.done(m)) return false
        if (subFilter === 'completed' && !cfg.done(m)) return false
      }

      if (search.trim()) {
        const q = search.toLowerCase().trim()
        const matchName = (m.name || '').toLowerCase().includes(q)
        const matchVillage = (m.cityOrVillage || '').toLowerCase().includes(q)
        const matchRef = (m.reference || '').toLowerCase().includes(q)
        const matchPhone = (m.phone || '').includes(q)
        const matchExtra = (m.additionalNames || '').toLowerCase().includes(q)
        if (!matchName && !matchVillage && !matchRef && !matchPhone && !matchExtra) return false
      }
      return true
    })
  }, [mehmans, categoryMode, subFilter, search])

  const cur = stats[categoryMode]
  const sub = SUB_STYLE[categoryMode]

  const selectCategory = (key) => {
    triggerHaptic('light')
    setCategoryMode(key)
    if (key === 'all') setSubFilter('all')
    else if (subFilter === 'all') setSubFilter('pending')
  }

  const emptyMessage = () => {
    if (mehmans.length === 0) return 'No guests registered yet'
    if (!cur) return 'No matching guests found'
    const name = LABEL[categoryMode]
    if (subFilter === 'pending' && !search.trim()) {
      if (cur.total === 0) return `No guests assigned for ${name} yet`
      return `All ${name} completed!`
    }
    return `No ${name} records match your search`
  }

  const tabs = [
    {
      key: 'all',
      icon: <Users size={14} className="text-gray-500 shrink-0" />,
      label: 'All',
      badge: totalFamilies,
      active: 'text-gray-900 border-gray-200/60',
      badgeCls: 'bg-gray-200 text-gray-700',
    },
    {
      key: 'bhet',
      icon: <span>🎁</span>,
      label: 'Bhet',
      badge: stats.bhet.pending,
      active: 'text-amber-900 border-amber-200/60',
      badgeCls: 'bg-amber-100 text-amber-800',
    },
    {
      key: 'haar',
      icon: <span>🌸</span>,
      label: 'Haar',
      badge: stats.haar.pending,
      active: 'text-rose-900 border-rose-200/60',
      badgeCls: 'bg-rose-100 text-rose-800',
    },
    {
      key: 'aarti',
      icon: <Flame size={14} className="text-orange-600 shrink-0" />,
      label: 'Aarti',
      badge: stats.aarti.pending,
      active: 'text-orange-950 border-orange-200/60',
      badgeCls: 'bg-orange-100 text-orange-800',
    },
  ]

  return (
    <div className="space-y-3.5 pb-24 md:pb-12">
      {/* Live Stats Header Banner */}
      <div className="bg-white rounded-2xl p-4 border border-gray-200/90 shadow-xs">
        <div className="mb-3">
          <h2 className="text-base font-extrabold text-gray-900 flex items-center gap-2">
            <Users size={18} className="text-amber-600" />
            Guest Attendance Feed
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Live registration list for visiting listeners, food counts, Bhet & Haar distribution
          </p>
        </div>

        {/* Live Counters Banner (Contextual per category) */}
        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-gray-100">
          <div className="bg-gray-50 rounded-xl p-2.5 text-center border border-gray-100">
            <div className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider">
              {LABEL[categoryMode]} Families
            </div>
            <div className="text-base sm:text-lg font-black text-gray-800">
              {cur ? cur.total : totalFamilies}
            </div>
          </div>
          <div className="bg-amber-50/70 rounded-xl p-2.5 text-center border border-amber-100">
            <div className="text-[10px] text-amber-700 font-semibold uppercase tracking-wider">
              {LABEL[categoryMode]} Attendees
            </div>
            <div className="text-base sm:text-lg font-black text-amber-800 mt-0.5">
              {cur ? cur.attendees : totalAttendees}
            </div>
          </div>
          <div className="bg-emerald-50 rounded-xl p-2.5 text-center border border-emerald-100">
            <div className="text-[10px] text-emerald-700 font-semibold uppercase tracking-wider">
              {categoryMode === 'aarti'
                ? 'Aarti Done'
                : categoryMode === 'haar'
                ? 'Haar Done'
                : 'Bhet Handed'}
            </div>
            <div className="text-base sm:text-lg font-black text-emerald-800 mt-0.5">
              {categoryMode === 'aarti' || categoryMode === 'haar' ? (
                <>
                  {cur.done} <span className="text-xs text-emerald-600 font-normal">/ {cur.total}</span>
                </>
              ) : (
                <>
                  {stats.bhet.unitsHanded}{' '}
                  <span className="text-xs text-emerald-600 font-normal">/ {stats.bhet.units}</span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Category Tabs: All | Bhet | Haar | Aarti */}
      <div className="grid grid-cols-4 gap-0.5 rounded-xl bg-gray-100 p-1 border border-gray-200">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => selectCategory(t.key)}
            className={`py-2 px-1 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer ${
              categoryMode === t.key
                ? `bg-white shadow-sm border ${t.active}`
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
            {t.badge > 0 && (
              <span className={`text-[10px] px-1.5 rounded-full font-semibold ${t.badgeCls}`}>
                {t.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Sub-Filters & Search Bar */}
      <div className="flex flex-col sm:flex-row gap-2">
        {sub && (
          <div className={`flex rounded-xl p-1 border gap-1 shrink-0 overflow-x-auto ${sub.wrap}`}>
            {[
              { key: 'pending', label: `${sub.pending} (${cur.pending})`, cls: `${sub.active} text-white shadow-xs` },
              { key: 'completed', label: `${sub.done} (${cur.done})`, cls: 'bg-emerald-600 text-white shadow-xs' },
              { key: 'all', label: `${sub.all} (${cur.total})`, cls: 'bg-white text-gray-900 shadow-xs border border-gray-200' },
            ].map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => {
                  triggerHaptic('light')
                  setSubFilter(f.key)
                }}
                className={`flex-1 sm:flex-none px-3 py-1.5 text-xs font-bold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                  subFilter === f.key ? f.cls : sub.text
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}

        {/* Search Input */}
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, city, reference, phone, brother..."
            className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm rounded-xl border border-gray-300 bg-white outline-none focus:ring-2 focus:ring-amber-500 font-medium"
          />
        </div>
      </div>

      {/* Guest Cards Feed */}
      <div className="space-y-2.5">
        {displayedMehmans.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center">
            <Users size={36} className="text-gray-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-gray-700">{emptyMessage()}</p>
            <p className="text-xs text-gray-400 mt-1">
              {mehmans.length === 0
                ? 'Click below to quickly register incoming guests and listeners as they arrive.'
                : 'Try adjusting your filter or search query.'}
            </p>
            <button
              onClick={onAddClick}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 transition-colors shadow-xs"
            >
              <UserPlus size={15} />
              + Add Guest
            </button>
          </div>
        ) : (
          displayedMehmans.map((m) => (
            <MehmanCard
              key={m.id}
              mehman={m}
              onToggleGift={onToggleGift}
              onToggleHaar={onToggleHaar}
              onToggleAarti={onToggleAarti}
              onEdit={onEditClick}
              onDelete={onDeleteClick}
            />
          ))
        )}
      </div>

      {/* Anchored Floating Action Buttons: Export & Add Guest */}
      <div className="fixed bottom-20 md:bottom-8 right-4 md:right-8 z-30 flex items-center gap-2.5">
        {onExportClick && (
          <button
            type="button"
            onClick={onExportClick}
            aria-label="PDF / Export"
            title="PDF Print / Export List"
            className="h-12 px-3.5 sm:px-4 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white shadow-lg flex items-center gap-1.5 font-bold text-xs active:scale-95 transition-all duration-200 border border-emerald-600/60"
          >
            <Printer size={16} />
            <span>Export</span>
          </button>
        )}

        <button
          type="button"
          onClick={onAddClick}
          aria-label="Add Guest"
          title="Add New Guest / Family"
          className="w-14 h-14 bg-amber-600 text-white rounded-full shadow-lg flex items-center justify-center hover:bg-amber-700 active:scale-95 transition-all duration-200 shrink-0"
        >
          <Plus size={28} />
        </button>
      </div>
    </div>
  )
}
