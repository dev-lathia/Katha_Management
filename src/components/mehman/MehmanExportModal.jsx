import React, { useState, useMemo, useRef } from 'react'
import {
  X,
  FileDown,
  Printer,
  FileSpreadsheet,
  Filter,
  Download,
  Users,
  MessageCircle,
  Copy,
  Check,
  Flame,
  ChevronDown,
  ChevronUp,
  ListChecks,
  Search,
  CheckSquare,
  XSquare,
  Send,
  ArrowDown,
  BookOpen,
} from 'lucide-react'
import SelectableMehmanCard from './SelectableMehmanCard'
import {
  filterMehmans,
  exportToExcel,
  exportToCSV,
  printMehmanPDF,
  formatWhatsAppMehmanList,
  printReadListPDF,
  isReadPending,
  hasGuestBhet,
  hasGuestHaar,
} from '../../utils/exportMehman'
import { whatsappLink } from '../../utils/helpers'
import { playSuccess } from '../../utils/audio'

// Fixed coordinator number for direct WhatsApp sends
const DIRECT_WA_NUMBER = '8140844555'

const bhetUnits = (m) => Math.max(1, parseInt(m.giftUnits, 10) || 1)

// Labels per category & status: [WhatsApp label, scope label, PDF subtitle]
const SCOPE_LABELS = {
  bhet: {
    pending: ['Pending Bhet List', 'Pending Bhet Only', 'Pending Bhet Distribution Report'],
    completed: ['Handed Bhet List', 'Handed Bhet Only', 'Handed Bhet Completed Report'],
    all: ['Bhet Distribution List', 'All Bhet Guests', 'Bhet Distribution Summary'],
  },
  haar: {
    pending: ['Pending Haar Sanman List', 'Pending Haar Only', 'Pending Haar Sanman Report'],
    completed: ['Haar Sanman Done List', 'Haar Done Only', 'Completed Haar Sanman Report'],
    all: ['Haar Sanman List', 'All Haar Guests', 'Haar Sanman Summary'],
  },
  aarti: {
    pending: ['Pending Aarti List', 'Pending Aarti Call', 'Pending Stage Aarti Calling List'],
    completed: ['Completed Aarti List', 'Aarti Completed', 'Completed Stage Aarti List'],
    all: ['Stage Aarti Invitee List', 'All Aarti Invitees', 'Stage Aarti Invitee Summary'],
  },
}

const CATEGORY_TABS = [
  { key: 'all', label: 'All', icon: <Users size={14} className="text-gray-500 shrink-0" />, active: 'text-gray-900 border-gray-200/60' },
  { key: 'bhet', label: 'Bhet', icon: <span>🎁</span>, active: 'text-amber-900 border-amber-200/60', badgeCls: 'bg-amber-100 text-amber-800' },
  { key: 'haar', label: 'Haar', icon: <span>🌸</span>, active: 'text-rose-900 border-rose-200/60', badgeCls: 'bg-rose-100 text-rose-800' },
  { key: 'aarti', label: 'Aarti', icon: <Flame size={14} className="text-orange-600 shrink-0" />, active: 'text-orange-950 border-orange-200/60', badgeCls: 'bg-orange-100 text-orange-800' },
]

const SUB_STYLE = {
  bhet: { title: 'Bhet', emoji: '🎁', wrap: 'bg-amber-50/70 border-amber-200/80', active: 'bg-amber-600', text: 'text-amber-900/80 hover:text-amber-900', accent: 'text-amber-800', pending: 'Pending Bhet', done: 'Handed Bhet', all: 'All Bhet', doneWord: 'Handed' },
  haar: { title: 'Haar', emoji: '🌸', wrap: 'bg-rose-50/70 border-rose-200/80', active: 'bg-rose-600', text: 'text-rose-900/80 hover:text-rose-900', accent: 'text-rose-800', pending: 'Pending Haar', done: 'Haar Done', all: 'All Haar', doneWord: 'Done' },
  aarti: { title: 'Aarti', emoji: '🔥', wrap: 'bg-orange-50/70 border-orange-200/80', active: 'bg-orange-600', text: 'text-orange-950/80 hover:text-orange-950', accent: 'text-orange-800', pending: 'Pending Aarti', done: 'Done Aarti', all: 'All Aarti', doneWord: 'Done' },
}

const HAS_FN = { bhet: hasGuestBhet, haar: hasGuestHaar, aarti: (m) => !!m.hasAarti }
const DONE_FN = {
  bhet: (m) => !!m.isGiftCompleted,
  haar: (m) => !!m.isHaarCompleted,
  aarti: (m) => !!m.isAartiCompleted,
}

export default function MehmanExportModal({ isOpen, onClose, mehmans = [] }) {
  const [reportCategory, setReportCategory] = useState('all') // 'all' | 'bhet' | 'haar' | 'aarti'
  const [subFilter, setSubFilter] = useState('all') // 'all' | 'pending' | 'completed'

  // Export mode: 'filter' (by category/status) | 'select' (hand-picked guests)
  const [exportMode, setExportMode] = useState('filter')
  const [selectedIds, setSelectedIds] = useState(() => new Set())
  const [selectSearch, setSelectSearch] = useState('')
  const [selectFilter, setSelectFilter] = useState('all') // 'all' | 'bhet' | 'haar' | 'aarti'
  const isSelectMode = exportMode === 'select'
  const exportSectionRef = useRef(null)

  // WhatsApp configuration state
  const [showWhatsAppPanel, setShowWhatsAppPanel] = useState(false)
  const [waMode, setWaMode] = useState('detailed') // 'detailed' | 'read'
  // Read Mode scope, shared by WhatsApp Read Mode and the Read List PDF
  const [readPendingOnly, setReadPendingOnly] = useState(false)
  const [waOptions, setWaOptions] = useState({
    includeAttendees: true,
    includeCity: true,
    includeBhet: true,
    includeHaar: false,
    includeRecipients: false,
    includeReference: false,
    includeTime: false,
  })
  const [copied, setCopied] = useState(false)

  // Pre-calculated stats for category badges
  const counts = useMemo(() => {
    const out = { all: mehmans.length }
    Object.keys(HAS_FN).forEach((key) => {
      const list = mehmans.filter(HAS_FN[key])
      const done = list.filter(DONE_FN[key]).length
      out[key] = { total: list.length, done, pending: list.length - done }
    })
    return out
  }, [mehmans])

  const filteredItems = useMemo(
    () => filterMehmans(mehmans, { reportCategory, subFilter }),
    [mehmans, reportCategory, subFilter]
  )

  // Guests visible in the Select Guests picker (search + quick filter)
  const selectableItems = useMemo(
    () => filterMehmans(mehmans, { reportCategory: selectFilter, subFilter: 'all', search: selectSearch }),
    [mehmans, selectFilter, selectSearch]
  )

  // Selected guests, kept in the original list order
  const selectedItems = useMemo(
    () => mehmans.filter((m) => selectedIds.has(m.id)),
    [mehmans, selectedIds]
  )

  // Category used by export formatters: hand-picked lists are always "all"
  const exportCategory = isSelectMode ? 'all' : reportCategory
  // What every export action (PDF / Excel / CSV / WhatsApp) works on
  const exportItems = isSelectMode ? selectedItems : filteredItems
  const noExportItems = exportItems.length === 0

  const allVisibleSelected =
    selectableItems.length > 0 && selectableItems.every((m) => selectedIds.has(m.id))

  const toggleSelected = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleSelectAll = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      selectableItems.forEach((m) => next.add(m.id))
      return next
    })
  }

  const handleClearSelection = () => setSelectedIds(new Set())

  const scrollToExportOptions = () => {
    exportSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const { waCategoryLabel, scopeLabel, pdfSubtitle } = useMemo(() => {
    if (isSelectMode) {
      return {
        waCategoryLabel: 'Selected Guests List',
        scopeLabel: 'Selected Guests',
        pdfSubtitle: 'Selected Guests Report',
      }
    }
    const group = SCOPE_LABELS[reportCategory]
    if (group) {
      const [wa, scope, pdf] = group[subFilter] || group.all
      return { waCategoryLabel: wa, scopeLabel: scope, pdfSubtitle: pdf }
    }
    return {
      waCategoryLabel: 'All Guests List',
      scopeLabel: 'All Katha Guests',
      pdfSubtitle: 'Guest Attendance, Bhet & Haar Summary',
    }
  }, [reportCategory, subFilter, isSelectMode])

  const whatsAppText = useMemo(
    () =>
      formatWhatsAppMehmanList(exportItems, {
        ...waOptions,
        waMode,
        readPendingOnly,
        reportCategory: exportCategory,
        title: 'Bhagwat Katha - SalangpurDham',
        categoryLabel: waCategoryLabel,
      }),
    [exportItems, waOptions, waMode, readPendingOnly, exportCategory, waCategoryLabel]
  )

  // Summary stats for the records pill
  const totalAttendees = exportItems.reduce((sum, m) => sum + (parseInt(m.peopleCount, 10) || 1), 0)
  const bhetItems = exportItems.filter(hasGuestBhet)
  const totalBhetUnits = bhetItems.reduce((sum, m) => sum + bhetUnits(m), 0)
  const bhetHanded = bhetItems.reduce(
    (sum, m) => sum + (m.isGiftCompleted ? bhetUnits(m) : parseInt(m.giftsGivenCount, 10) || 0),
    0
  )
  const haarItems = exportItems.filter(hasGuestHaar)
  const haarDone = haarItems.filter((m) => m.isHaarCompleted).length
  const aartiItems = exportItems.filter((m) => m.hasAarti)
  const aartiDone = aartiItems.filter((m) => m.isAartiCompleted).length

  let pillDetail
  if (isSelectMode) {
    pillDetail = `🎁 Bhet: ${bhetItems.length} · 🌸 Haar: ${haarItems.length} · 🔥 Aarti: ${aartiItems.length}`
  } else if (reportCategory === 'aarti') {
    pillDetail = `🔥 Aarti: ${aartiDone}/${aartiItems.length} done`
  } else if (reportCategory === 'haar') {
    pillDetail = `🌸 Haar: ${haarDone}/${haarItems.length} done`
  } else if (reportCategory === 'bhet') {
    pillDetail = `🎁 Bhet: ${bhetHanded}/${totalBhetUnits}`
  } else {
    pillDetail = `🎁 Bhet: ${bhetHanded}/${totalBhetUnits} · 🌸 Haar: ${haarDone}/${haarItems.length}`
  }

  const handlePrintPDF = () => {
    if (noExportItems) return
    printMehmanPDF(exportItems, {
      title: 'Shreemad Bhagwat Katha - SalangpurDham',
      subtitle: pdfSubtitle,
      scopeLabel,
      reportCategory: exportCategory,
    })
  }

  const handleExcel = () => {
    if (noExportItems) return
    exportToExcel(exportItems, {
      title: `Katha - ${scopeLabel}`,
      scopeLabel,
      reportCategory: exportCategory,
    })
  }

  const handleCSV = () => {
    if (noExportItems) return
    exportToCSV(exportItems, { reportCategory: exportCategory })
  }

  const readPendingCount = exportItems.filter(isReadPending).length
  const readCount = readPendingOnly ? readPendingCount : exportItems.length

  const handlePrintReadList = () => {
    if (readCount === 0) return
    printReadListPDF(exportItems, {
      pendingOnly: readPendingOnly,
      title: 'Shreemad Bhagwat Katha - SalangpurDham',
      scopeLabel,
    })
  }

  const handleCopyWhatsApp = async () => {
    if (noExportItems) return
    try {
      await navigator.clipboard.writeText(whatsAppText)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = whatsAppText
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
    playSuccess()
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  const handleOpenWhatsApp = () => {
    if (noExportItems) return
    window.open(`https://wa.me/?text=${encodeURIComponent(whatsAppText)}`, '_blank')
  }

  const handleSendDirect = () => {
    if (noExportItems) return
    window.open(whatsappLink(DIRECT_WA_NUMBER, whatsAppText), '_blank')
  }

  if (!isOpen) return null

  const sub = SUB_STYLE[reportCategory]
  const subCounts = counts[reportCategory]
  const showBhetOptions = exportCategory === 'all' || exportCategory === 'bhet'

  // Pending / All switch for Read Mode (WhatsApp + PDF)
  const readScopeToggle = (
    <div className="grid grid-cols-2 gap-1.5 p-1 bg-white rounded-xl border border-amber-200">
      {[
        { key: true, label: `Pending Only (${readPendingCount})` },
        { key: false, label: `All Names (${exportItems.length})` },
      ].map((f) => (
        <button
          key={String(f.key)}
          type="button"
          onClick={() => setReadPendingOnly(f.key)}
          className={`py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
            readPendingOnly === f.key
              ? 'bg-amber-600 text-white shadow-xs'
              : 'text-amber-900/80 hover:text-amber-950'
          }`}
        >
          {f.label}
        </button>
      ))}
    </div>
  )

  const waCheckbox = (key, label) => (
    <label key={key} className="flex items-center gap-2 cursor-pointer text-gray-700 select-none">
      <input
        type="checkbox"
        checked={!!waOptions[key]}
        onChange={(e) => setWaOptions((prev) => ({ ...prev, [key]: e.target.checked }))}
        className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
      />
      <span>{label}</span>
    </label>
  )

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-fade-in overflow-y-auto"
    >
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden my-auto border border-gray-100 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 bg-amber-600 text-white flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-base font-bold flex items-center gap-2">
              <FileDown size={18} />
              Export & Share Center
            </h2>
            <p className="text-xs text-amber-100 mt-0.5">
              Printable PDF, Excel Spreadsheet (.xlsx), CSV, and WhatsApp
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center text-white transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* Export Mode Toggle: By Category vs. Select Specific Guests */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-amber-50 rounded-xl border border-amber-200">
            <button
              type="button"
              onClick={() => setExportMode('filter')}
              className={`py-2 px-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                !isSelectMode ? 'bg-amber-600 text-white shadow-sm' : 'text-amber-900/80 hover:text-amber-950'
              }`}
            >
              <Filter size={14} className="shrink-0" />
              <span>By Category</span>
            </button>
            <button
              type="button"
              onClick={() => setExportMode('select')}
              className={`py-2 px-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                isSelectMode ? 'bg-amber-600 text-white shadow-sm' : 'text-amber-900/80 hover:text-amber-950'
              }`}
            >
              <ListChecks size={14} className="shrink-0" />
              <span>Select Guests</span>
              {selectedItems.length > 0 && (
                <span
                  className={`text-[10px] px-1.5 rounded-full font-semibold ${
                    isSelectMode ? 'bg-white/25 text-white' : 'bg-amber-200 text-amber-900'
                  }`}
                >
                  {selectedItems.length}
                </span>
              )}
            </button>
          </div>

          {/* ── Select Guests picker ── */}
          {isSelectMode && (
            <div className="space-y-2 animate-fade-in">
              <div className="relative">
                <Search
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                />
                <input
                  type="text"
                  value={selectSearch}
                  onChange={(e) => setSelectSearch(e.target.value)}
                  placeholder="Search name, phone, village, reference..."
                  className="w-full pl-9 pr-8 py-2 text-xs border border-gray-300 rounded-xl bg-white outline-none focus:ring-2 focus:ring-amber-300 focus:border-amber-400"
                />
                {selectSearch && (
                  <button
                    type="button"
                    onClick={() => setSelectSearch('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-700"
                    aria-label="Clear search"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Quick filter chips */}
              <div className="grid grid-cols-4 gap-1.5">
                {['all', 'bhet', 'haar', 'aarti'].map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectFilter(key)}
                    className={`py-1.5 text-[11px] font-bold rounded-lg border transition-all cursor-pointer ${
                      selectFilter === key
                        ? 'bg-gray-900 text-white border-gray-900'
                        : 'bg-white text-gray-700 border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    {key === 'all'
                      ? `All (${counts.all})`
                      : `${SUB_STYLE[key].emoji} ${SUB_STYLE[key].title} (${counts[key].total})`}
                  </button>
                ))}
              </div>

              {/* Selection controls */}
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-600 text-white">
                  {selectedItems.length} selected
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={handleSelectAll}
                    disabled={selectableItems.length === 0 || allVisibleSelected}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg border border-amber-300 bg-white text-amber-900 hover:bg-amber-50 disabled:opacity-50 cursor-pointer"
                  >
                    <CheckSquare size={13} />
                    Select All
                    {selectSearch || selectFilter !== 'all' ? ` (${selectableItems.length})` : ''}
                  </button>
                  <button
                    type="button"
                    onClick={handleClearSelection}
                    disabled={selectedIds.size === 0}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50 cursor-pointer"
                  >
                    <XSquare size={13} />
                    Clear All
                  </button>
                </div>
              </div>

              {/* Scrollable guest list */}
              <div className="max-h-[45vh] overflow-y-auto overscroll-contain space-y-2 pr-0.5 rounded-xl">
                {selectableItems.length === 0 ? (
                  <p className="text-center text-xs text-gray-500 py-6">No guests match your search.</p>
                ) : (
                  selectableItems.map((m) => (
                    <SelectableMehmanCard
                      key={m.id}
                      mehman={m}
                      selected={selectedIds.has(m.id)}
                      onToggle={toggleSelected}
                    />
                  ))
                )}
              </div>

              {/* Jump to export options */}
              <button
                type="button"
                onClick={scrollToExportOptions}
                disabled={noExportItems}
                className="w-full py-2.5 px-4 rounded-xl bg-gray-900 text-white font-bold text-xs hover:bg-black active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
              >
                <ArrowDown size={15} />
                <span>
                  {noExportItems ? 'Tap guest cards to select them' : `Export & Share (${selectedItems.length})`}
                </span>
              </button>
            </div>
          )}

          {/* ── Category & Status Selection ── */}
          {!isSelectMode && (
            <div className="space-y-2">
              <label className="block text-xs font-bold text-gray-700">Select Report Category</label>
              <div className="grid grid-cols-4 gap-1 p-1 bg-gray-100 rounded-xl border border-gray-200">
                {CATEGORY_TABS.map((t) => {
                  const badge = t.key === 'all' ? 0 : counts[t.key].pending
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => {
                        setReportCategory(t.key)
                        if (t.key === 'all') setSubFilter('all')
                        else if (subFilter === 'all') setSubFilter('pending')
                      }}
                      className={`py-2 px-1 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer ${
                        reportCategory === t.key
                          ? `bg-white shadow-sm border ${t.active}`
                          : 'text-gray-600 hover:text-gray-900'
                      }`}
                    >
                      {t.icon}
                      <span>{t.label}</span>
                      {badge > 0 && (
                        <span className={`text-[10px] px-1.5 rounded-full font-semibold ${t.badgeCls}`}>
                          {badge}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>

              {/* Sub-Selection for Bhet / Haar / Aarti */}
              {sub && (
                <div className="pt-1 animate-fade-in">
                  <div className="flex items-center justify-between mb-1 text-[11px] font-semibold text-gray-500">
                    <span>{sub.title} Status Filter:</span>
                    <span className={`${sub.accent} font-bold`}>
                      {subCounts.pending} Pending · {subCounts.done} {sub.doneWord}
                    </span>
                  </div>
                  <div className={`flex rounded-xl p-1 border gap-1 ${sub.wrap}`}>
                    {[
                      { key: 'pending', label: `${sub.pending} (${subCounts.pending})`, cls: `${sub.active} text-white shadow-xs` },
                      { key: 'completed', label: `${sub.done} (${subCounts.done})`, cls: 'bg-emerald-600 text-white shadow-xs' },
                      { key: 'all', label: `${sub.all} (${subCounts.total})`, cls: 'bg-white text-gray-900 shadow-xs border border-gray-200' },
                    ].map((f) => (
                      <button
                        key={f.key}
                        type="button"
                        onClick={() => setSubFilter(f.key)}
                        className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                          subFilter === f.key ? f.cls : sub.text
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── Export options (shared by both modes) ── */}
          <div ref={exportSectionRef} className="space-y-4 scroll-mt-2">
            {/* Records preview pill */}
            <div className="p-3 bg-amber-50/70 rounded-xl border border-amber-200 text-xs flex items-center justify-between gap-2">
              <span className="text-gray-700 font-medium shrink-0">
                {isSelectMode ? 'Selected Guests:' : 'Matching Records:'}
              </span>
              <span className="font-extrabold text-amber-900 text-xs sm:text-sm text-right">
                {exportItems.length} families (👥 {totalAttendees} · {pillDetail})
              </span>
            </div>

            {/* 1. Printable PDF table */}
            <button
              type="button"
              onClick={handlePrintPDF}
              disabled={noExportItems}
              className="w-full py-3 px-4 rounded-xl bg-amber-600 text-white font-bold text-xs hover:bg-amber-700 active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
            >
              <Printer size={16} />
              <span>Printable PDF Table (Includes Created At)</span>
            </button>

            {/* 2. Excel spreadsheet */}
            <button
              type="button"
              onClick={handleExcel}
              disabled={noExportItems}
              className="w-full py-3 px-4 rounded-xl bg-emerald-700 text-white font-bold text-xs hover:bg-emerald-800 active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
            >
              <FileSpreadsheet size={16} />
              <span>Download Excel Spreadsheet (.xlsx)</span>
            </button>

            {/* 3. CSV file */}
            <button
              type="button"
              onClick={handleCSV}
              disabled={noExportItems}
              className="w-full py-2.5 px-4 rounded-xl border border-gray-300 bg-white text-gray-700 font-bold text-xs hover:bg-gray-50 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer shadow-2xs"
            >
              <Download size={15} />
              <span>Download CSV File (.csv)</span>
            </button>

            {/* 4. Stage Read List PDF (same content as WhatsApp Read Mode) */}
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 space-y-2.5">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-700 text-white flex items-center justify-center shrink-0">
                  <BookOpen size={17} />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-amber-950">Stage Read List (Read Mode PDF)</h4>
                  <p className="text-[11px] text-amber-800">
                    મૂર્તિ + હાર સન્માન / હાર સન્માન names in large print
                  </p>
                </div>
              </div>
              {readScopeToggle}
              <button
                type="button"
                onClick={handlePrintReadList}
                disabled={readCount === 0}
                className="w-full py-2.5 px-4 rounded-xl bg-amber-700 text-white font-bold text-xs hover:bg-amber-800 active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
              >
                <Printer size={15} />
                <span>
                  Print Read List PDF ({readCount} {readPendingOnly ? 'pending' : 'names'})
                </span>
              </button>
            </div>

            {/* 5. WhatsApp share */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 overflow-hidden pt-1">
              <button
                type="button"
                onClick={() => setShowWhatsAppPanel(!showWhatsAppPanel)}
                className="w-full p-3.5 flex items-center justify-between text-left hover:bg-emerald-50 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <MessageCircle size={18} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-emerald-950">
                      Share via WhatsApp ({waCategoryLabel})
                    </h4>
                    <p className="text-[11px] text-emerald-700">
                      Detailed list or easy stage Read Mode (Gujarati)
                    </p>
                  </div>
                </div>
                <div className="text-emerald-700 shrink-0">
                  {showWhatsAppPanel ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </div>
              </button>

              {showWhatsAppPanel && (
                <div className="p-3.5 pt-3 border-t border-emerald-200/60 space-y-3 animate-fade-in">
                  {/* Format toggle: Detailed List vs Read Mode */}
                  <div>
                    <label className="block text-[11px] font-bold text-gray-700 mb-1.5">Message format:</label>
                    <div className="grid grid-cols-2 gap-1.5 p-1 bg-white rounded-xl border border-emerald-200">
                      {[
                        { key: 'detailed', label: 'Detailed List' },
                        { key: 'read', label: 'Read Mode' },
                      ].map((f) => (
                        <button
                          key={f.key}
                          type="button"
                          onClick={() => setWaMode(f.key)}
                          className={`py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                            waMode === f.key
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'text-emerald-900/80 hover:text-emerald-950'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                    {waMode === 'read' && <div className="mt-2">{readScopeToggle}</div>}
                    {waMode === 'read' && (
                      <p className="text-[11px] text-emerald-800 mt-1.5">
                        Names grouped under <strong>મૂર્તિ + હાર સન્માન</strong> (Bhet guests) and{' '}
                        <strong>હાર સન્માન</strong> (Haar only) for easy stage reading.
                      </p>
                    )}
                  </div>

                  {/* Detail checkboxes (Detailed List only) */}
                  {waMode === 'detailed' && (
                    <div>
                      <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                        Choose details to include in WhatsApp message:
                      </label>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        {waCheckbox('includeAttendees', 'Number of Guests')}
                        {waCheckbox('includeCity', 'City / Village')}
                        {showBhetOptions && waCheckbox('includeBhet', 'Bhet Units')}
                        {showBhetOptions && waCheckbox('includeHaar', 'Haar Status')}
                        {showBhetOptions && waCheckbox('includeRecipients', 'Brother / Extra Names')}
                        {waCheckbox('includeReference', 'Reference (Invited By)')}
                        {waCheckbox('includeTime', 'Entry Date & Time')}
                      </div>
                    </div>
                  )}

                  {/* Live Preview Box */}
                  <div>
                    <label className="block text-[11px] font-bold text-gray-700 mb-1">Message Preview:</label>
                    <textarea
                      readOnly
                      rows={6}
                      value={whatsAppText}
                      className="w-full p-2.5 bg-white border border-emerald-200 rounded-lg text-xs font-mono text-gray-800 outline-none select-all"
                    />
                  </div>

                  {/* WhatsApp Action Buttons */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleCopyWhatsApp}
                      disabled={noExportItems}
                      className="py-2 px-3 rounded-lg border border-emerald-300 bg-white hover:bg-emerald-50 text-emerald-800 text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-2xs disabled:opacity-50"
                    >
                      {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                      <span>{copied ? 'Copied!' : 'Copy Text'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleSendDirect}
                      disabled={noExportItems}
                      className="py-2 px-3 rounded-lg border border-emerald-600 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-2xs active:scale-95 disabled:opacity-50"
                    >
                      <Send size={14} />
                      <span>Send to {DIRECT_WA_NUMBER}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleOpenWhatsApp}
                      disabled={noExportItems}
                      className="col-span-2 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-xs active:scale-95 disabled:opacity-50"
                    >
                      <MessageCircle size={15} />
                      <span>Send on WhatsApp</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
