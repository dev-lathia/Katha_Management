import * as XLSX from 'xlsx'
import { openBrandedPrint, escapeHtml } from './pdfLetterhead'
import { sortMehmanByEntryOrder } from '../hooks/useMehman'

// The app lists newest first; printed PDFs list guests in the order they were added (#1 = first entry).
const inEntrySequence = (list) => [...list].sort((a, b) => sortMehmanByEntryOrder(b, a))

export function formatEntryDateTime(d) {
  if (!d) return '-'
  try {
    let dateObj
    if (d?.toDate) {
      dateObj = d.toDate()
    } else {
      dateObj = typeof d === 'string' || typeof d === 'number' ? new Date(d) : d
    }
    if (isNaN(dateObj.getTime())) return '-'
    const datePart = dateObj.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
    const timePart = dateObj.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
    return `${datePart}, ${timePart}`
  } catch {
    return '-'
  }
}

export function formatEntryTime(d) {
  return formatEntryDateTime(d)
}

export function hasGuestBhet(m) {
  return m?.hasBhet !== undefined
    ? !!m.hasBhet
    : (parseInt(m?.giftUnits, 10) || 0) > 0
}

export function hasGuestHaar(m) {
  return m?.hasHaar !== undefined ? !!m.hasHaar : true
}

/**
 * Filter mehmans based on criteria
 */
export function filterMehmans(
  mehmans,
  {
    reportCategory = 'all', // 'all' | 'bhet' | 'haar' | 'aarti'
    subFilter = 'all',      // 'all' | 'pending' | 'completed'
    giftStatus = null,      // backward compatibility: 'all' | 'pending' | 'completed' | 'aarti'
    search = '',
  } = {}
) {
  return mehmans.filter((item) => {
    // Backward compatibility for legacy giftStatus
    if (giftStatus && reportCategory === 'all') {
      if (giftStatus === 'completed' && (!hasGuestBhet(item) || !item.isGiftCompleted)) {
        return false
      }
      if (giftStatus === 'pending' && (!hasGuestBhet(item) || item.isGiftCompleted)) {
        return false
      }
      if (giftStatus === 'aarti' && !item.hasAarti) {
        return false
      }
    } else {
      // Hierarchical Category & Sub-Filter
      if (reportCategory === 'bhet') {
        if (!hasGuestBhet(item)) {
          return false
        }
        if (subFilter === 'pending' && item.isGiftCompleted) {
          return false
        }
        if (subFilter === 'completed' && !item.isGiftCompleted) {
          return false
        }
      } else if (reportCategory === 'haar') {
        if (!hasGuestHaar(item)) {
          return false
        }
        if (subFilter === 'pending' && item.isHaarCompleted) {
          return false
        }
        if (subFilter === 'completed' && !item.isHaarCompleted) {
          return false
        }
      } else if (reportCategory === 'aarti') {
        if (!item.hasAarti) {
          return false
        }
        if (subFilter === 'pending' && item.isAartiCompleted) {
          return false
        }
        if (subFilter === 'completed' && !item.isAartiCompleted) {
          return false
        }
      }
    }

    // Search query (name, phone, village, reference, additional names)
    if (search && search.trim()) {
      const q = search.toLowerCase().trim()
      const matchName = (item.name || '').toLowerCase().includes(q)
      const matchPhone = (item.phone || '').includes(q)
      const matchVillage = (item.cityOrVillage || '').toLowerCase().includes(q)
      const matchRef = (item.reference || '').toLowerCase().includes(q)
      const matchExtra = (item.additionalNames || '').toLowerCase().includes(q)
      const matchNotes = (item.notes || '').toLowerCase().includes(q)
      if (!matchName && !matchPhone && !matchVillage && !matchRef && !matchExtra && !matchNotes) {
        return false
      }
    }

    return true
  })
}

/**
 * Build flat tabular data for Excel & CSV
 */
function buildMehmanRows(items, { reportCategory = 'all' } = {}) {
  return items.map((m, idx) => {
    const hasBhet = hasGuestBhet(m)
    const bhetUnits = hasBhet ? Math.max(1, parseInt(m.giftUnits, 10) || 1) : 0
    const base = {
      'Sr No': idx + 1,
      'Guest / Family Name': m.name || '',
      'Total Attendees': parseInt(m.peopleCount, 10) || 1,
      'Phone': m.phone || '-',
      'City / Village': m.cityOrVillage || '-',
      'Reference (Invited By)': m.reference || '-',
    }

    if (reportCategory === 'bhet') {
      return {
        ...base,
        'Bhet Units': bhetUnits,
        'Additional Recipients': (hasBhet && (m.additionalNames || m.giftNotes)) || '-',
        'Bhet Status': m.isGiftCompleted ? 'HANDED / COMPLETED' : 'PENDING',
        'Category / Tags': (m.tags || []).join(', ') || '-',
        'Notes': m.notes || '-',
        'Created At': formatEntryDateTime(m.createdAt),
        'Registered By': m.createdBy || '-',
      }
    }

    if (reportCategory === 'haar') {
      return {
        ...base,
        'Haar Status': m.isHaarCompleted ? 'HAAR DONE' : 'PENDING',
        'Bhet Assigned': hasBhet ? `${bhetUnits} Bhet` : 'No Bhet',
        'Category / Tags': (m.tags || []).join(', ') || '-',
        'Notes': m.notes || '-',
        'Created At': formatEntryDateTime(m.createdAt),
        'Registered By': m.createdBy || '-',
      }
    }

    if (reportCategory === 'aarti') {
      return {
        ...base,
        'Aarti Status': m.isAartiCompleted ? 'AARTI COMPLETED' : 'PENDING CALL',
        'Category / Tags': (m.tags || []).join(', ') || '-',
        'Notes': m.notes || '-',
        'Created At': formatEntryDateTime(m.createdAt),
        'Registered By': m.createdBy || '-',
      }
    }

    // Default: 'all' category includes everything
    return {
      ...base,
      'Bhet Units': bhetUnits,
      'Additional Recipients': (hasBhet && (m.additionalNames || m.giftNotes)) || '-',
      'Bhet Status': !hasBhet
        ? 'NO BHET'
        : m.isGiftCompleted
        ? 'HANDED / COMPLETED'
        : 'PENDING',
      'Haar Status': m.isHaarCompleted ? 'HAAR DONE' : 'PENDING',
      'Aarti Invitee': m.hasAarti ? (m.isAartiCompleted ? 'AARTI COMPLETED' : 'YES / INVITED') : 'NO',
      'Category / Tags': (m.tags || []).join(', ') || '-',
      'Notes': m.notes || '-',
      'Created At': formatEntryDateTime(m.createdAt),
      'Registered By': m.createdBy || '-',
    }
  })
}

/**
 * Export to Excel (.xlsx)
 */
export function exportToExcel(mehmans, { title = 'Katha Guest List', scopeLabel = 'All Guests', reportCategory = 'all' } = {}) {
  const rows = buildMehmanRows(mehmans, { reportCategory })

  // Summary counts
  const totalGuests = mehmans.length
  const totalAttendees = mehmans.reduce((sum, m) => sum + (parseInt(m.peopleCount, 10) || 1), 0)
  const bhetGuests = mehmans.filter(hasGuestBhet)
  const totalGiftUnits = bhetGuests.reduce((sum, m) => sum + Math.max(1, parseInt(m.giftUnits, 10) || 1), 0)
  const giftsHanded = bhetGuests.reduce((sum, m) => sum + (m.isGiftCompleted ? Math.max(1, parseInt(m.giftUnits, 10) || 1) : (parseInt(m.giftsGivenCount, 10) || 0)), 0)
  const haarDoneCount = mehmans.filter((m) => hasGuestHaar(m) && m.isHaarCompleted).length
  const aartiDoneCount = mehmans.filter((m) => m.hasAarti && m.isAartiCompleted).length

  let statSummary = `Bhet: ${giftsHanded}/${totalGiftUnits} · Haar: ${haarDoneCount}/${totalGuests}`
  if (reportCategory === 'bhet') {
    statSummary = `Bhet Handed: ${giftsHanded} / ${totalGiftUnits}`
  } else if (reportCategory === 'haar') {
    statSummary = `Haar Done: ${haarDoneCount} / ${totalGuests}`
  } else if (reportCategory === 'aarti') {
    statSummary = `Aarti Completed: ${aartiDoneCount} / ${totalGuests}`
  }

  const metaRows = [
    { 'Sr No': 'EVENT:', 'Guest / Family Name': 'Shreemad Bhagwat Katha - SalangpurDham' },
    { 'Sr No': 'REPORT:', 'Guest / Family Name': title },
    { 'Sr No': 'FILTER / SCOPE:', 'Guest / Family Name': scopeLabel },
    { 'Sr No': 'EXPORTED AT:', 'Guest / Family Name': new Date().toLocaleString('en-IN') },
    { 'Sr No': 'TOTAL FAMILIES:', 'Guest / Family Name': totalGuests, 'Total Attendees': `👥 ${totalAttendees} Attendees`, 'Phone': statSummary },
    {}, // empty row
  ]

  const ws = XLSX.utils.json_to_sheet(metaRows.concat(rows), { skipHeader: false })

  // Auto-fit column widths based on category
  let colWidths = []
  if (reportCategory === 'bhet') {
    colWidths = [
      { wch: 8 },  // Sr No
      { wch: 30 }, // Guest / Family Name
      { wch: 16 }, // Total Attendees
      { wch: 16 }, // Phone
      { wch: 18 }, // City / Village
      { wch: 24 }, // Reference
      { wch: 14 }, // Bhet Units
      { wch: 28 }, // Additional Recipients
      { wch: 22 }, // Bhet Status
      { wch: 18 }, // Tags
      { wch: 26 }, // Notes
      { wch: 20 }, // Created At
      { wch: 18 }, // Registered By
    ]
  } else if (reportCategory === 'haar') {
    colWidths = [
      { wch: 8 },  // Sr No
      { wch: 30 }, // Guest / Family Name
      { wch: 16 }, // Total Attendees
      { wch: 16 }, // Phone
      { wch: 18 }, // City / Village
      { wch: 24 }, // Reference
      { wch: 18 }, // Haar Status
      { wch: 16 }, // Bhet Assigned
      { wch: 18 }, // Tags
      { wch: 26 }, // Notes
      { wch: 20 }, // Created At
      { wch: 18 }, // Registered By
    ]
  } else if (reportCategory === 'aarti') {
    colWidths = [
      { wch: 8 },  // Sr No
      { wch: 30 }, // Guest / Family Name
      { wch: 16 }, // Total Attendees
      { wch: 16 }, // Phone
      { wch: 18 }, // City / Village
      { wch: 24 }, // Reference
      { wch: 22 }, // Aarti Status
      { wch: 18 }, // Tags
      { wch: 26 }, // Notes
      { wch: 20 }, // Created At
      { wch: 18 }, // Registered By
    ]
  } else {
    colWidths = [
      { wch: 8 },  // Sr No
      { wch: 28 }, // Guest / Family Name
      { wch: 16 }, // Total Attendees
      { wch: 15 }, // Phone
      { wch: 18 }, // City / Village
      { wch: 22 }, // Reference
      { wch: 14 }, // Bhet Units
      { wch: 25 }, // Additional Recipients
      { wch: 20 }, // Bhet Status
      { wch: 16 }, // Haar Status
      { wch: 18 }, // Aarti Invitee
      { wch: 18 }, // Tags
      { wch: 26 }, // Notes
      { wch: 20 }, // Created At
      { wch: 18 }, // Registered By
    ]
  }
  ws['!cols'] = colWidths

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Guest List')

  const fileName = `Katha_${reportCategory.toUpperCase()}_Report_${new Date().toISOString().slice(0, 10)}.xlsx`
  XLSX.writeFile(wb, fileName)
}

/**
 * Export to CSV with UTF-8 BOM
 */
export function exportToCSV(mehmans, { reportCategory = 'all' } = {}) {
  const rows = buildMehmanRows(mehmans, { reportCategory })
  if (rows.length === 0) return

  const headers = Object.keys(rows[0])
  const csvLines = [
    headers.map((h) => `"${h}"`).join(','),
    ...rows.map((row) =>
      headers
        .map((h) => {
          const val = row[h] ?? ''
          return `"${String(val).replace(/"/g, '""')}"`
        })
        .join(',')
    ),
  ]

  const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `Katha_${reportCategory.toUpperCase()}_Report_${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

/**
 * Format WhatsApp Stage Reading message grouped into:
 * 1) *મૂર્તિ + હાર સન્માન* (guests with Bhet + Haar)
 * 2) *હાર સન્માન* (guests with Haar only)
 */
/**
 * A guest is still "pending" for stage reading until every honour they get is done:
 * Bhet guests need Bhet handed AND Haar done; Haar-only guests need Haar done.
 */
export function isReadPending(m) {
  if (hasGuestBhet(m)) return !m.isGiftCompleted || !m.isHaarCompleted
  return !m.isHaarCompleted
}

/**
 * Split guests into the two stage-reading groups.
 * @param {boolean} pendingOnly - keep only guests not yet fully honoured
 */
export function groupReadList(mehmans = [], { pendingOnly = false } = {}) {
  const murtiHaarNames = []
  const haarOnlyNames = []

  mehmans.forEach((m) => {
    const cleanName = (m?.name || '').trim()
    if (!cleanName) return
    if (pendingOnly && !isReadPending(m)) return
    if (hasGuestBhet(m)) {
      murtiHaarNames.push(cleanName)
    } else {
      haarOnlyNames.push(cleanName)
    }
  })

  return { murtiHaarNames, haarOnlyNames }
}

export function formatWhatsAppReadList(mehmans = [], { pendingOnly = false } = {}) {
  const { murtiHaarNames, haarOnlyNames } = groupReadList(mehmans, { pendingOnly })

  const sections = []
  if (murtiHaarNames.length > 0) {
    sections.push(`*મૂર્તિ + હાર સન્માન*\n\n${murtiHaarNames.join('\n')}`)
  }
  if (haarOnlyNames.length > 0) {
    sections.push(`*હાર સન્માન*\n${haarOnlyNames.join('\n')}`)
  }

  return sections.join('\n\n\n')
}

/**
 * Format minimal, readable guest list for WhatsApp sharing
 */
export function formatWhatsAppMehmanList(mehmans, options = {}) {
  const {
    waMode = 'detailed', // 'detailed' | 'read'
    includeAttendees = true,
    includeCity = true,
    includeBhet = true,
    includeHaar = false,
    includeRecipients = false,
    includeReference = false,
    includeTime = false,
    reportCategory = 'all',
    title = 'Shreemad Bhagwat Katha - SalangpurDham',
    categoryLabel = 'All Guests List',
    readPendingOnly = false,
  } = options

  if (waMode === 'read') {
    return formatWhatsAppReadList(mehmans, { pendingOnly: readPendingOnly })
  }

  const totalFamilies = mehmans.length
  const totalAttendees = mehmans.reduce((sum, m) => sum + (parseInt(m.peopleCount, 10) || 1), 0)
  const bhetGuests = mehmans.filter(hasGuestBhet)
  const totalGiftUnits = bhetGuests.reduce((sum, m) => sum + Math.max(1, parseInt(m.giftUnits, 10) || 1), 0)
  const giftsHanded = bhetGuests.reduce(
    (sum, m) =>
      sum +
      (m.isGiftCompleted
        ? Math.max(1, parseInt(m.giftUnits, 10) || 1)
        : parseInt(m.giftsGivenCount, 10) || 0),
    0
  )
  const haarDone = mehmans.filter((m) => hasGuestHaar(m) && m.isHaarCompleted).length
  const aartiDone = mehmans.filter((m) => m.hasAarti && m.isAartiCompleted).length

  const headerCategory = categoryLabel ? ` - ${categoryLabel}` : ''
  let header = `*${title}${headerCategory}*\n`

  if (reportCategory === 'aarti') {
    header += `Total: ${totalFamilies} Families (👥 ${totalAttendees} Attendees) | Aarti Done: ${aartiDone}/${totalFamilies}\n`
  } else if (reportCategory === 'bhet') {
    header += `Total: ${totalFamilies} Families (👥 ${totalAttendees} Attendees) | Bhet Handed: ${giftsHanded}/${totalGiftUnits}\n`
  } else if (reportCategory === 'haar') {
    header += `Total: ${totalFamilies} Families (👥 ${totalAttendees} Attendees) | Haar Done: ${haarDone}/${totalFamilies}\n`
  } else {
    header += `Total: ${totalFamilies} Families (👥 ${totalAttendees} Attendees) | Bhet: ${giftsHanded}/${totalGiftUnits} | Haar: ${haarDone}/${totalFamilies}\n`
  }
  header += `----------------------------------------\n`

  const listItems = mehmans.map((m, idx) => {
    let line = `${idx + 1}. *${m.name}*`
    const hasBhet = hasGuestBhet(m)
    const bhetUnits = hasBhet ? Math.max(1, parseInt(m.giftUnits, 10) || 1) : 0

    const details = []
    if (includeAttendees) {
      const count = parseInt(m.peopleCount, 10) || 1
      details.push(`${count} ${count === 1 ? 'Guest' : 'Guests'}`)
    }
    if (includeCity && m.cityOrVillage) {
      details.push(m.cityOrVillage)
    }

    if (reportCategory === 'bhet') {
      if (includeBhet && hasBhet) {
        details.push(`${bhetUnits} Bhet (${m.isGiftCompleted ? 'Handed ✓' : 'Pending'})`)
      }
      if (includeRecipients && hasBhet && (m.additionalNames || m.giftNotes)) {
        details.push(`Extra: ${m.additionalNames || m.giftNotes}`)
      }
      if (includeHaar) {
        details.push(m.isHaarCompleted ? 'Haar: Done ✓' : 'Haar: Pending')
      }
    } else if (reportCategory === 'haar') {
      details.push(m.isHaarCompleted ? 'Haar: Done ✓' : 'Haar: Pending')
      if (includeBhet && hasBhet) {
        details.push(`${bhetUnits} Bhet`)
      }
    } else if (reportCategory === 'aarti') {
      details.push(m.isAartiCompleted ? 'Aarti: Done ✓' : 'Aarti: Pending Call')
    } else {
      if (includeBhet && hasBhet) {
        details.push(`${bhetUnits} Bhet`)
      }
      if (includeRecipients && hasBhet && (m.additionalNames || m.giftNotes)) {
        details.push(`Extra: ${m.additionalNames || m.giftNotes}`)
      }
      if (includeHaar) {
        details.push(m.isHaarCompleted ? 'Haar: Done ✓' : 'Haar: Pending')
      }
      if (m.hasAarti) {
        details.push(m.isAartiCompleted ? 'Aarti: Done ✓' : 'Aarti: Invitee')
      }
    }

    if (includeReference && m.reference) {
      details.push(`Ref: ${m.reference}`)
    }
    if (includeTime && m.createdAt) {
      const t = formatEntryTime(m.createdAt)
      if (t !== '-') details.push(`Time: ${t}`)
    }

    if (details.length > 0) {
      line += ` - ${details.join(', ')}`
    }

    return line
  })

  return `${header}${listItems.join('\n')}\n----------------------------------------`
}

/**
 * Generate Printable Table Document for direct PDF Print (branded letterhead)
 */
export function printMehmanPDF(
  mehmans,
  {
    subtitle = 'Guest Attendance, Bhet & Haar Summary',
    scopeLabel = 'All Guests',
    reportCategory = 'all',
  } = {}
) {
  mehmans = inEntrySequence(mehmans)
  const esc = escapeHtml
  const totalGuests = mehmans.length
  const totalAttendees = mehmans.reduce((sum, m) => sum + (parseInt(m.peopleCount, 10) || 1), 0)
  const bhetGuests = mehmans.filter(hasGuestBhet)
  const totalGiftUnits = bhetGuests.reduce((sum, m) => sum + Math.max(1, parseInt(m.giftUnits, 10) || 1), 0)
  const giftsHanded = bhetGuests.reduce(
    (sum, m) =>
      sum +
      (m.isGiftCompleted
        ? Math.max(1, parseInt(m.giftUnits, 10) || 1)
        : parseInt(m.giftsGivenCount, 10) || 0),
    0
  )
  const haarGuests = mehmans.filter(hasGuestHaar)
  const haarDoneCount = haarGuests.filter((m) => m.isHaarCompleted).length
  const aartiTotalCount = mehmans.filter((m) => m.hasAarti).length
  const aartiDoneCount = mehmans.filter((m) => m.hasAarti && m.isAartiCompleted).length

  const pill = (cls, text) => `<span class="pill ${cls}">${text}</span>`

  // Column definitions per category: [header, cell(m, idx, ctx), tdClass]
  const COL = {
    num: ['#', (m, i) => i + 1, 'num'],
    name: ['Guest / Family Name', (m) => esc(m.name || '-'), 'name'],
    people: ['Guests', (m) => esc(m.peopleCount || 1), 'center'],
    city: ['City / Village', (m) => esc(m.cityOrVillage || '-'), ''],
    ref: ['Reference', (m) => esc(m.reference || '-'), ''],
    phone: ['Phone', (m) => esc(m.phone || '-'), ''],
    bhetUnits: ['Bhet', (m, i, c) => (c.hasBhet ? c.units : '–'), 'center'],
    extra: ['Additional Recipients', (m, i, c) => esc((c.hasBhet && (m.additionalNames || m.giftNotes)) || '–'), 'small'],
    bhetStatus: [
      'Bhet Status',
      (m, i, c) =>
        !c.hasBhet ? pill('none', '—') : m.isGiftCompleted ? pill('done', '✓ Handed') : pill('pending', 'Pending'),
      'center',
    ],
    haarStatus: [
      'Haar',
      (m) => (m.isHaarCompleted ? pill('done', '✓ Done') : pill('haar', 'Pending')),
      'center',
    ],
    aarti: [
      'Aarti',
      (m) =>
        !m.hasAarti ? pill('none', '—') : m.isAartiCompleted ? pill('done', '✓ Done') : pill('aarti', 'Invitee'),
      'center',
    ],
    aartiStatus: [
      'Aarti Status',
      (m) => (m.isAartiCompleted ? pill('done', '✓ Done') : pill('aarti', 'Pending Call')),
      'center',
    ],
    notes: ['Notes', (m) => esc(m.notes || '–'), 'small'],
    created: ['Entry Time', (m) => esc(formatEntryDateTime(m.createdAt)), 'small'],
  }

  const LAYOUT = {
    bhet: ['num', 'name', 'people', 'city', 'ref', 'phone', 'bhetUnits', 'extra', 'bhetStatus', 'notes', 'created'],
    haar: ['num', 'name', 'people', 'city', 'ref', 'phone', 'haarStatus', 'bhetUnits', 'notes', 'created'],
    aarti: ['num', 'name', 'people', 'city', 'ref', 'phone', 'aartiStatus', 'notes', 'created'],
    all: ['num', 'name', 'people', 'city', 'ref', 'phone', 'bhetUnits', 'extra', 'bhetStatus', 'haarStatus', 'aarti', 'notes', 'created'],
  }
  const cols = (LAYOUT[reportCategory] || LAYOUT.all).map((k) => COL[k])

  const theadHtml = `<tr>${cols.map(([h]) => `<th>${h}</th>`).join('')}</tr>`
  const rowsHtml = mehmans
    .map((m, idx) => {
      const hasBhet = hasGuestBhet(m)
      const ctx = { hasBhet, units: hasBhet ? Math.max(1, parseInt(m.giftUnits, 10) || 1) : 0 }
      return `<tr>${cols.map(([, cell, cls]) => `<td class="${cls}">${cell(m, idx, ctx)}</td>`).join('')}</tr>`
    })
    .join('')

  const contentHtml = `
    <table>
      <thead>${theadHtml}</thead>
      <tbody>
        ${rowsHtml || `<tr><td colspan="${cols.length}" class="empty">No records found.</td></tr>`}
      </tbody>
    </table>`

  const stats = [
    { label: 'Families', value: totalGuests, tone: 'maroon' },
    { label: 'Attendees', value: totalAttendees },
  ]
  if (reportCategory === 'aarti') {
    stats.push({ label: 'Aarti Done', value: `${aartiDoneCount} / ${totalGuests}`, tone: 'orange' })
  } else if (reportCategory === 'haar') {
    stats.push({ label: 'Haar Done', value: `${haarDoneCount} / ${haarGuests.length}`, tone: 'rose' })
  } else if (reportCategory === 'bhet') {
    stats.push({ label: 'Bhet Handed', value: `${giftsHanded} / ${totalGiftUnits}`, tone: 'green' })
  } else {
    stats.push(
      { label: 'Bhet Handed', value: `${giftsHanded} / ${totalGiftUnits}`, tone: 'green' },
      { label: 'Haar Done', value: `${haarDoneCount} / ${haarGuests.length}`, tone: 'rose' },
      { label: 'Aarti Done', value: `${aartiDoneCount} / ${aartiTotalCount}`, tone: 'orange' }
    )
  }

  openBrandedPrint({
    reportTitle: subtitle,
    scopeLabel,
    stats,
    contentHtml,
    // Wide all-columns table fits better in landscape
    orientation: cols.length > 11 ? 'landscape' : 'portrait',
  })
}

/**
 * Printable "Read Mode" sheet for the stage announcer:
 * two big, easy-to-read Gujarati name lists (મૂર્તિ + હાર સન્માન / હાર સન્માન).
 */
export function printReadListPDF(mehmans, { pendingOnly = false, scopeLabel = '' } = {}) {
  const { murtiHaarNames, haarOnlyNames } = groupReadList(inEntrySequence(mehmans), { pendingOnly })

  const section = (heading, names, tone) =>
    names.length === 0
      ? ''
      : `
        <section class="read-section ${tone}">
          <h3 class="read-heading gu">${heading}<span class="read-count">${names.length}</span></h3>
          <ol class="read-list gu">${names.map((n) => `<li>${escapeHtml(n)}</li>`).join('')}</ol>
        </section>`

  const contentHtml =
    section('મૂર્તિ + હાર સન્માન', murtiHaarNames, 'maroon') +
      section('હાર સન્માન', haarOnlyNames, 'rose') || '<p class="empty">No names to read.</p>'

  openBrandedPrint({
    reportTitle: 'Stage Read List',
    scopeLabel: [scopeLabel, pendingOnly ? 'Pending Only' : 'All Names'].filter(Boolean).join(' · '),
    stats: [
      { label: 'મૂર્તિ + હાર સન્માન', value: murtiHaarNames.length, tone: 'maroon' },
      { label: 'હાર સન્માન', value: haarOnlyNames.length, tone: 'rose' },
      { label: 'Total Names', value: murtiHaarNames.length + haarOnlyNames.length },
    ],
    contentHtml,
    extraCss: `
      .stat-label { font-family: "Noto Sans Gujarati", Inter, sans-serif; font-size: 11px; text-transform: none; letter-spacing: 0; }
      .read-section { margin-bottom: 20px; }
      .read-heading {
        display: flex; align-items: center; justify-content: space-between;
        font-size: 15px; font-weight: 800; color: #fff; margin: 0 0 6px;
        padding: 6px 12px; border-radius: 6px; background: var(--maroon);
      }
      .read-section.rose .read-heading { background: #9d174d; }
      .read-count {
        font-family: Inter, sans-serif; font-size: 12px; font-weight: 700;
        background: rgba(255,255,255,0.2); padding: 2px 10px; border-radius: 999px;
      }
      .read-list { margin: 0; padding: 0 0 0 30px; columns: 1; }
      .read-list li {
        font-size: 12.5px; line-height: 1.6; font-weight: 600; color: var(--ink);
        border-bottom: 1px dashed var(--line); padding: 2px 4px; break-inside: avoid;
      }
      .read-list li::marker { color: var(--gold); font-weight: 700; font-family: Inter, sans-serif; font-size: 11px; }
    `,
  })
}

/**
 * Complete Guest Report (admin): summary, breakdowns and a full register of every
 * guest with when / by whom it was added, Bhet handed, Haar given, Aarti done and
 * last updated. Times that were never recorded are left blank.
 */
export function printCompleteGuestReport(mehmans) {
  const esc = escapeHtml
  const list = inEntrySequence(mehmans)
  const toDate = (d) => {
    if (!d) return null
    if (typeof d.toDate === 'function') return d.toDate()
    if (typeof d.seconds === 'number') return new Date(d.seconds * 1000)
    const x = new Date(d)
    return Number.isNaN(x.getTime()) ? null : x
  }
  const when = (d) => {
    const x = toDate(d)
    return x ? formatEntryDateTime(x) : ''
  }
  const people = (m) => parseInt(m.peopleCount, 10) || 1
  const units = (m) => Math.max(1, parseInt(m.giftUnits, 10) || 1)
  const pill = (cls, text) => `<span class="pill ${cls}">${text}</span>`
  const stamp = (at, by) => {
    const t = when(at)
    if (!t && !by) return ''
    return `<div class="stamp">${t ? esc(t) : ''}${t && by ? '<br/>' : ''}${by ? `by ${esc(by)}` : ''}</div>`
  }

  // ── Summary numbers
  const totalAttendees = list.reduce((s, m) => s + people(m), 0)
  const bhetList = list.filter(hasGuestBhet)
  const bhetUnits = bhetList.reduce((s, m) => s + units(m), 0)
  const bhetHanded = bhetList.reduce(
    (s, m) => s + (m.isGiftCompleted ? units(m) : parseInt(m.giftsGivenCount, 10) || 0),
    0
  )
  const haarList = list.filter(hasGuestHaar)
  const haarDone = haarList.filter((m) => m.isHaarCompleted).length
  const aartiList = list.filter((m) => m.hasAarti)
  const aartiDone = aartiList.filter((m) => m.isAartiCompleted).length
  const times = list.map((m) => toDate(m.createdAt)).filter(Boolean)
  const first = times.length ? formatEntryDateTime(times[0]) : '–'
  const last = times.length ? formatEntryDateTime(times[times.length - 1]) : '–'

  // ── Breakdowns
  const tally = (keyFn) => {
    const map = new Map()
    list.forEach((m) => {
      const k = (keyFn(m) || '').toString().trim() || 'Not specified'
      const g = map.get(k) || { families: 0, attendees: 0 }
      g.families += 1
      g.attendees += people(m)
      map.set(k, g)
    })
    return [...map.entries()]
  }
  const bySize = (rows) => rows.sort((a, b) => b[1].families - a[1].families)
  const dayKey = (m) => {
    const x = toDate(m.createdAt)
    return x ? x.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) : ''
  }
  const breakdown = (title, column, rows, limit = 12) => {
    const shown = rows.slice(0, limit)
    const more = rows.length - shown.length
    return `
      <div class="bd">
        <h4>${title}</h4>
        <table class="bd-table">
          <thead><tr><th>${column}</th><th class="r">Families</th><th class="r">Guests</th></tr></thead>
          <tbody>
            ${shown
              .map(([k, v]) => `<tr><td>${esc(k)}</td><td class="r">${v.families}</td><td class="r">${v.attendees}</td></tr>`)
              .join('')}
            ${more > 0 ? `<tr><td colspan="3" class="more">+ ${more} more</td></tr>` : ''}
          </tbody>
        </table>
      </div>`
  }

  const breakdownHtml = `
    <h3 class="section">Summary Breakdown</h3>
    <div class="bd-grid">
      ${breakdown('By City / Village', 'City / Village', bySize(tally((m) => m.cityOrVillage)))}
      ${breakdown('By Reference', 'Reference', bySize(tally((m) => m.reference)))}
      ${breakdown('Registered By', 'Team Member', bySize(tally((m) => m.createdBy)))}
      ${breakdown('Entries Per Day', 'Day', tally(dayKey), 20)}
    </div>`

  // ── Full register
  const rows = list
    .map((m, i) => {
      const hasBhet = hasGuestBhet(m)
      const hasHaar = hasGuestHaar(m)
      const tags =
        Array.isArray(m.tags) && m.tags.length ? `<div class="sub">${esc(m.tags.join(', '))}</div>` : ''
      const extra =
        hasBhet && (m.additionalNames || m.giftNotes)
          ? `<div class="sub">+ ${esc(m.additionalNames || m.giftNotes)}</div>`
          : ''
      const bhet = !hasBhet
        ? pill('none', '—')
        : (m.isGiftCompleted ? pill('done', `✓ Handed (${units(m)})`) : pill('pending', `Pending (${units(m)})`)) +
          (m.isGiftCompleted ? stamp(m.giftCompletedAt, m.giftCompletedBy) : '')
      const haar = !hasHaar
        ? pill('none', '—')
        : (m.isHaarCompleted ? pill('done', '✓ Done') : pill('haar', 'Pending')) +
          (m.isHaarCompleted ? stamp(m.haarCompletedAt, m.haarCompletedBy) : '')
      const aarti = !m.hasAarti
        ? pill('none', '—')
        : (m.isAartiCompleted ? pill('done', '✓ Done') : pill('aarti', 'Invitee')) +
          (m.isAartiCompleted ? stamp(m.aartiCompletedAt, m.aartiCompletedBy) : '')
      const updated = when(m.updatedAt)
      const showUpdated = updated && updated !== when(m.createdAt)
      return `
        <tr>
          <td class="num">${i + 1}</td>
          <td class="name">${esc(m.name || '-')}${tags}${extra}</td>
          <td class="center">${people(m)}</td>
          <td>${esc(m.cityOrVillage || '–')}</td>
          <td>${esc(m.reference || '–')}</td>
          <td class="small">${esc(m.phone || '–')}</td>
          <td>${stamp(m.createdAt, m.createdBy || '')}</td>
          <td class="center">${bhet}</td>
          <td class="center">${haar}</td>
          <td class="center">${aarti}</td>
          <td>${showUpdated ? stamp(m.updatedAt, m.updatedBy || '') : ''}</td>
          <td class="small">${esc(m.notes || '')}</td>
        </tr>`
    })
    .join('')

  const registerHtml = `
    <h3 class="section">Guest Register <span class="hint">(in order of entry · #1 = first guest added)</span></h3>
    <table class="register">
      <thead>
        <tr>
          <th>#</th><th>Guest / Family</th><th>Guests</th><th>City / Village</th><th>Reference</th><th>Phone</th>
          <th>Added</th><th>Bhet</th><th>Haar</th><th>Aarti</th><th>Last Updated</th><th>Notes</th>
        </tr>
      </thead>
      <tbody>
        ${rows || '<tr><td colspan="12" class="empty">No guests registered.</td></tr>'}
      </tbody>
    </table>
    <p class="footnote">Blank time = not recorded. Bhet / Haar / Aarti completion times are recorded from 12 Nov 2026 onwards.</p>`

  openBrandedPrint({
    reportTitle: 'Complete Guest Report',
    scopeLabel: `All ${list.length} Guests`,
    orientation: 'landscape',
    stats: [
      { label: 'Families', value: list.length, tone: 'maroon' },
      { label: 'Attendees', value: totalAttendees },
      { label: 'Bhet Handed', value: `${bhetHanded} / ${bhetUnits}`, tone: 'green' },
      { label: 'Haar Done', value: `${haarDone} / ${haarList.length}`, tone: 'rose' },
      { label: 'Aarti Done', value: `${aartiDone} / ${aartiList.length}`, tone: 'orange' },
      { label: 'First → Last Entry', value: `${first} → ${last}` },
    ],
    contentHtml: breakdownHtml + registerHtml,
    extraCss: `
      .stat:last-child { flex: 1.6 1 0; }
      .stat:last-child .stat-value { font-size: 11px; padding-top: 4px; }
      h3.section { font-size: 13px; font-weight: 800; color: var(--maroon); margin: 16px 0 8px; padding-bottom: 4px; border-bottom: 1px solid var(--line); }
      h3.section .hint { font-size: 10px; font-weight: 500; color: var(--muted); }
      .bd-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; break-inside: avoid; }
      .bd h4 { font-size: 10.5px; font-weight: 700; margin: 0 0 4px; color: var(--ink); text-transform: uppercase; letter-spacing: 0.04em; }
      table.bd-table { font-size: 9.5px; }
      table.bd-table th { font-size: 8.5px; padding: 4px 6px; background: #f3ede3; color: var(--ink); border-radius: 0; }
      table.bd-table td { padding: 3px 6px; }
      .r { text-align: right; }
      .more { color: var(--muted); font-style: italic; }
      table.register { font-size: 9.5px; }
      table.register th { font-size: 8.5px; padding: 6px; }
      table.register td { padding: 5px 6px; }
      .sub { font-size: 8.5px; font-weight: 500; color: var(--muted); margin-top: 1px; }
      .stamp { font-size: 8.5px; color: var(--muted); margin-top: 2px; line-height: 1.35; white-space: nowrap; }
      .footnote { font-size: 9px; color: var(--muted); margin-top: 8px; }
    `,
  })
}
