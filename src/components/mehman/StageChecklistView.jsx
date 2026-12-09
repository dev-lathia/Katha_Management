import React, { useState, useMemo } from 'react'
import { Check, CheckCircle2, Search, Users, Printer, Plus, MapPin, Flame } from 'lucide-react'
import { playChime, playTap, triggerHaptic } from '../../utils/audio'
import ContactButton from '../common/ContactButton'
import { hasGuestBhet, hasGuestHaar } from '../../utils/exportMehman'

const sumPeople = (list) => list.reduce((sum, m) => sum + (parseInt(m.peopleCount, 10) || 1), 0)
const bhetUnits = (m) => Math.max(1, parseInt(m.giftUnits, 10) || 1)

// Per-desk config: which guests belong, and what "completed" means
const CATEGORY = {
  bhet: { has: hasGuestBhet, done: (m) => !!m.isGiftCompleted },
  haar: { has: hasGuestHaar, done: (m) => !!m.isHaarCompleted },
  aarti: { has: (m) => !!m.hasAarti, done: (m) => !!m.isAartiCompleted },
}

const LABEL = { all: 'Total', bhet: 'Bhet', haar: 'Haar', aarti: 'Aarti' }

const HEADER = {
  bhet: { kicker: 'Live Stage Bhet Desk', title: 'Stage Desk & Bhet Distribution', gradient: 'from-amber-600 to-amber-700', done: 'Handed', pending: 'Pending Bhet' },
  haar: { kicker: 'Live Stage Haar Desk', title: 'Haar Sanman Coordination', gradient: 'from-rose-600 to-amber-700', done: 'Haar Done', pending: 'Pending Haar' },
  aarti: { kicker: 'Live Stage Aarti Desk', title: 'Stage Aarti Invitee Coordination', gradient: 'from-orange-600 to-amber-700', done: 'Aarti Done', pending: 'Pending Calls' },
  all: { kicker: 'Live Stage Desk', title: 'All Guests Overview', gradient: 'from-amber-600 to-amber-700', done: 'Bhet Handed', pending: 'Pending Bhet' },
}

const SUB_STYLE = {
  bhet: { wrap: 'bg-amber-50/70 border-amber-200/80', active: 'bg-amber-600', text: 'text-amber-900/80 hover:text-amber-900', pending: 'Pending Bhet', done: 'Handed', all: 'All Bhet' },
  haar: { wrap: 'bg-rose-50/70 border-rose-200/80', active: 'bg-rose-600', text: 'text-rose-900/80 hover:text-rose-900', pending: 'Pending Haar', done: 'Haar Done ✓', all: 'All Haar' },
  aarti: { wrap: 'bg-orange-50/70 border-orange-200/80', active: 'bg-orange-600', text: 'text-orange-950/80 hover:text-orange-950', pending: 'Pending Call', done: 'Aarti Done ✓', all: 'All Aarti' },
}

export default function StageChecklistView({
  mehmans = [],
  onToggleGift,
  onToggleHaar,
  onToggleAarti,
  onAddClick,
  onExportClick,
}) {
  const [categoryMode, setCategoryMode] = useState('bhet') // 'bhet' | 'haar' | 'aarti' | 'all'
  const [subFilter, setSubFilter] = useState('pending') // 'pending' | 'completed' | 'all'
  const [search, setSearch] = useState('')

  const totalFamilies = mehmans.length
  const totalAttendees = useMemo(() => sumPeople(mehmans), [mehmans])

  const stats = useMemo(() => {
    const out = {}
    Object.entries(CATEGORY).forEach(([key, cfg]) => {
      const list = mehmans.filter(cfg.has)
      const done = list.filter(cfg.done).length
      out[key] = { total: list.length, attendees: sumPeople(list), done, pending: list.length - done }
    })
    const bhetList = mehmans.filter(hasGuestBhet)
    out.bhet.units = bhetList.reduce((s, m) => s + bhetUnits(m), 0)
    out.bhet.unitsHanded = bhetList.reduce(
      (s, m) => s + (m.isGiftCompleted ? bhetUnits(m) : parseInt(m.giftsGivenCount, 10) || 0),
      0
    )
    return out
  }, [mehmans])

  // Progress numbers for the header (Bhet counts units; Haar / Aarti count families)
  const progress = useMemo(() => {
    if (categoryMode === 'haar' || categoryMode === 'aarti') {
      const s = stats[categoryMode]
      return { done: s.done, total: s.total, pending: s.pending }
    }
    const done = stats.bhet.unitsHanded
    const total = stats.bhet.units
    return { done, total, pending: Math.max(0, total - done) }
  }, [categoryMode, stats])
  const percent = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0

  const filteredList = useMemo(() => {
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
  const header = HEADER[categoryMode]

  const selectCategory = (key) => {
    triggerHaptic('light')
    setCategoryMode(key)
    setSubFilter(key === 'all' ? 'all' : 'pending')
  }

  const emptyMessage = () => {
    if (!cur) return 'No guests found'
    const name = LABEL[categoryMode]
    if (subFilter === 'pending') {
      if (cur.total === 0) return `No guests assigned for ${name} yet`
      return `All ${name} completed! Great job!`
    }
    return `No ${name} records found`
  }

  const tabs = [
    { key: 'bhet', icon: <span>🎁</span>, label: 'Bhet', badge: stats.bhet.pending, active: 'text-amber-900 border-amber-200/60', badgeCls: 'bg-amber-100 text-amber-800' },
    { key: 'haar', icon: <span>🌸</span>, label: 'Haar', badge: stats.haar.pending, active: 'text-rose-900 border-rose-200/60', badgeCls: 'bg-rose-100 text-rose-800' },
    { key: 'aarti', icon: <Flame size={14} className="text-orange-600 shrink-0" />, label: 'Aarti', badge: stats.aarti.pending, active: 'text-orange-950 border-orange-200/60', badgeCls: 'bg-orange-100 text-orange-800' },
    { key: 'all', icon: <Users size={14} className="text-gray-500 shrink-0" />, label: 'All', badge: totalFamilies, active: 'text-gray-900 border-gray-200/60', badgeCls: 'bg-gray-200 text-gray-700' },
  ]

  return (
    <div className="space-y-4 pb-24 md:pb-12">
      {/* Stage Live Progress Bar (Contextual per desk) */}
      <div className={`text-white rounded-2xl p-4 shadow-sm transition-all duration-300 bg-gradient-to-r ${header.gradient}`}>
        <div className="flex items-center justify-between mb-2">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-200 flex items-center gap-1.5">
              {categoryMode === 'aarti' && <Flame size={13} className="text-orange-300 shrink-0" />}
              {header.kicker}
            </span>
            <h2 className="text-base sm:text-lg font-black tracking-tight">{header.title}</h2>
          </div>
          <div className="text-right shrink-0">
            <span className="text-2xl font-black">{progress.done}</span>
            <span className="text-xs text-amber-200 font-bold"> / {progress.total}</span>
            <div className="text-[9px] text-amber-200 uppercase tracking-wider font-semibold">
              {header.done}
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-black/20 h-2.5 rounded-full overflow-hidden my-2.5">
          <div
            className="bg-emerald-400 h-full rounded-full transition-all duration-300 shadow-sm"
            style={{ width: `${percent}%` }}
          />
        </div>

        {/* 2x2 Clean Mobile Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
          <div className="bg-black/15 rounded-xl p-2 text-center">
            <div className="text-[10px] uppercase tracking-wider text-amber-200/90 font-semibold">
              {LABEL[categoryMode]} Families
            </div>
            <div className="text-base font-extrabold text-white mt-0.5">
              {cur ? cur.total : totalFamilies}
            </div>
          </div>
          <div className="bg-black/15 rounded-xl p-2 text-center">
            <div className="text-[10px] uppercase tracking-wider text-amber-200/90 font-semibold">
              {LABEL[categoryMode]} Attendees
            </div>
            <div className="text-base font-extrabold text-white mt-0.5">
              {cur ? cur.attendees : totalAttendees}
            </div>
          </div>
          <div className="bg-black/15 rounded-xl p-2 text-center">
            <div className="text-[10px] uppercase tracking-wider text-amber-200/90 font-semibold">
              {header.pending}
            </div>
            <div className="text-base font-extrabold text-amber-200 mt-0.5">{progress.pending}</div>
          </div>
          <div className="bg-black/15 rounded-xl p-2 text-center">
            <div className="text-[10px] uppercase tracking-wider text-amber-200/90 font-semibold">
              Progress
            </div>
            <div className="text-base font-extrabold text-emerald-300 mt-0.5">{percent}%</div>
          </div>
        </div>
      </div>

      {/* Desk Tabs: Bhet | Haar | Aarti | All */}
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
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, city, reference..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-gray-300 bg-white outline-none focus:ring-2 focus:ring-amber-500 font-medium"
          />
        </div>
      </div>

      {/* Checklist Streamlined Cards */}
      <div className="space-y-2.5">
        {filteredList.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center">
            <CheckCircle2 size={36} className="text-gray-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-gray-600">{emptyMessage()}</p>
            <p className="text-xs text-gray-400 mt-1">Switch to Guest Feed to register new guests.</p>
          </div>
        ) : (
          filteredList.map((m) => {
            const hasBhet = hasGuestBhet(m)
            const isBhetDone = hasBhet && !!m.isGiftCompleted
            const units = hasBhet ? bhetUnits(m) : 0
            const hasHaar = hasGuestHaar(m)
            const isHaarDone = hasHaar && !!m.isHaarCompleted
            const peopleCount = m.peopleCount || 1
            const highlightDone =
              categoryMode === 'haar' ? isHaarDone : categoryMode === 'aarti' ? !!m.isAartiCompleted : isBhetDone

            return (
              <div
                key={m.id}
                className={`rounded-2xl p-3 sm:p-4 border transition-all duration-200 ${
                  highlightDone
                    ? 'bg-emerald-50/50 border-emerald-200'
                    : 'bg-white border-amber-200/90 shadow-xs hover:border-amber-400'
                }`}
              >
                {/* Guest Details */}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h3 className="text-sm sm:text-base font-bold text-gray-900 leading-snug">{m.name}</h3>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200">
                      <Users size={12} className="text-amber-700" />
                      <span>
                        {peopleCount} {peopleCount === 1 ? 'Guest' : 'Guests'}
                      </span>
                    </span>
                    {hasBhet && units > 1 && (
                      <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300">
                        {units} Bhet
                      </span>
                    )}
                    {m.hasAarti && (
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md ${
                          m.isAartiCompleted
                            ? 'bg-orange-100 text-orange-950 border border-orange-300'
                            : 'bg-orange-50 text-orange-800 border border-orange-200'
                        }`}
                      >
                        <Flame size={12} className="text-orange-600 shrink-0" />
                        <span>{m.isAartiCompleted ? 'Aarti Done ✓' : 'Aarti Invitee'}</span>
                      </span>
                    )}
                    {m.tags &&
                      m.tags.map((tag) => (
                        <span
                          key={tag}
                          className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 border border-gray-200"
                        >
                          {tag}
                        </span>
                      ))}
                  </div>

                  {/* Village, Reference & Note */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-gray-600">
                    {m.cityOrVillage && (
                      <span className="flex items-center gap-1 font-medium text-gray-700">
                        <MapPin size={12} className="text-amber-600 shrink-0" />
                        {m.cityOrVillage}
                      </span>
                    )}
                    {m.reference && (
                      <span className="flex items-center gap-1 text-gray-600">
                        <Users size={12} className="text-gray-400 shrink-0" />
                        Ref: <strong className="text-gray-700">{m.reference}</strong>
                      </span>
                    )}
                    {m.phone && <ContactButton phone={m.phone} name={m.name} size="xs" />}
                  </div>

                  {hasBhet && (m.additionalNames || m.giftNotes) && (
                    <p className="text-xs text-amber-900 font-medium bg-amber-50/80 px-2 py-1 rounded-md border border-amber-200/60 mt-1.5 inline-block">
                      Additional: <strong className="font-bold">{m.additionalNames || m.giftNotes}</strong>
                    </p>
                  )}
                  {m.notes && <p className="text-xs text-gray-500 italic mt-1">"{m.notes}"</p>}
                </div>

                {/* Action Footer: Aarti, Haar & Bhet Toggles (Matches MehmanCard layout) */}
                <div className="flex items-center justify-between pt-2.5 mt-2.5 border-t border-gray-100 gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-1 sm:flex-none">
                    {m.hasAarti && (
                      <button
                        onClick={() => {
                          if (!m.isAartiCompleted) playChime()
                          else playTap()
                          if (onToggleAarti) onToggleAarti(m.id)
                        }}
                        className={`flex-1 sm:flex-none h-9 px-3 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center justify-center gap-1.5 shrink-0 ${
                          m.isAartiCompleted
                            ? 'bg-orange-600 text-white shadow-xs hover:bg-orange-700'
                            : 'bg-orange-100 text-orange-900 border border-orange-300 hover:bg-orange-200'
                        }`}
                        title="Toggle Aarti Call"
                      >
                        <Flame size={13} className={m.isAartiCompleted ? 'text-white' : 'text-orange-700'} />
                        <span>{m.isAartiCompleted ? 'Aarti Done ✓' : 'Aarti Call'}</span>
                      </button>
                    )}

                    {/* 1-Tap Haar Sanman Toggle (all guests) */}
                    {hasHaar && (
                      <button
                        onClick={() => {
                          if (!isHaarDone) playChime()
                          else playTap()
                          if (onToggleHaar) onToggleHaar(m.id)
                        }}
                        className={`flex-1 sm:flex-none h-9 px-3 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center justify-center gap-1.5 shrink-0 active:scale-95 ${
                          isHaarDone
                            ? 'bg-rose-600 text-white shadow-xs hover:bg-rose-700'
                            : 'bg-rose-50 text-rose-900 border border-rose-300 hover:bg-rose-100'
                        }`}
                        title="Toggle Haar Sanman"
                      >
                        {isHaarDone && <Check size={13} strokeWidth={3} />}
                        <span>{isHaarDone ? 'Haar Done' : 'Give Haar'}</span>
                      </button>
                    )}
                  </div>

                  {/* 1-Tap Bhet Button (Only when guest has Bhet assigned) */}
                  {hasBhet && (
                    <button
                      onClick={() => {
                        if (!isBhetDone) playChime()
                        else playTap()
                        onToggleGift(m.id)
                      }}
                      className={`flex-1 sm:flex-none h-9 px-3.5 rounded-xl font-bold text-xs whitespace-nowrap transition-all flex items-center justify-center gap-1.5 shadow-xs active:scale-95 shrink-0 ${
                        isBhetDone
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          : 'bg-amber-600 hover:bg-amber-700 text-white'
                      }`}
                    >
                      {isBhetDone ? (
                        <span className="flex items-center gap-1">
                          <Check size={14} strokeWidth={3} />
                          Bhet Handed ({units})
                        </span>
                      ) : (
                        <span>Hand Bhet ({units})</span>
                      )}
                    </button>
                  )}
                </div>
              </div>
            )
          })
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

        {onAddClick && (
          <button
            type="button"
            onClick={onAddClick}
            aria-label="Add Guest"
            title="Add New Guest / Family"
            className="w-14 h-14 bg-amber-600 text-white rounded-full shadow-lg flex items-center justify-center hover:bg-amber-700 active:scale-95 transition-all duration-200 shrink-0"
          >
            <Plus size={28} />
          </button>
        )}
      </div>
    </div>
  )
}
