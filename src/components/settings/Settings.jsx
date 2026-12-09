import { useState, useEffect, useMemo } from 'react'
import {
  Settings2,
  Calendar,
  Lock,
  Download,
  Upload,
  Trash2,
  Copy,
  ClipboardList,
  BarChart3,
  LogOut,
  Crown,
  Shield,
  User,
  RefreshCw,
  Phone,
  MessageCircle,
  Plus,
  Pencil,
  Home,
  Users,
  Sliders,
  Sparkles,
  Key,
  Send,
  RotateCcw,
  Tag,
  Gift,
  CheckCircle2,
  Database,
  History,
  HardDrive,
  Clock,
  AlertTriangle,
} from 'lucide-react'
import { ClipboardList as ReportIcon } from 'lucide-react'
import Modal from '../common/Modal'
import ConfirmDialog from '../common/ConfirmDialog'
import Reports from './Reports'
import PwaInstallBanner from '../common/PwaInstallBanner'
import OrganizerModal from './OrganizerModal'
import HourPicker from '../common/HourPicker'
import { useEventConfig } from '../../hooks/useEventConfig'
import { useRooms } from '../../hooks/useRooms'
import { useGuests } from '../../hooks/useGuests'
import { useAllocations } from '../../hooks/useAllocations'
import { useOrganizers } from '../../hooks/useOrganizers'
import { useToast } from '../../hooks/useToast'
import { useAuth } from '../../hooks/useAuth'
import { useMehman } from '../../hooks/useMehman'
import { printCompleteGuestReport } from '../../utils/exportMehman'
import {
  getAllSnapshots,
  createManualSnapshot,
  downloadSnapshotFile,
  deleteSnapshotById,
  restoreDatabaseFromSnapshot,
  buildBackupPayload,
} from '../../utils/autoBackup'
import { generateDays, formatPhone, shareText, isRoomMatchingOrganizer } from '../../utils/helpers'
import { buildOccupancyMap } from '../../utils/allocation-engine'
import { db, collection, getDocs, doc, setDoc, writeBatch, serverTimestamp } from '../../utils/firebase'
import { DEFAULT_WHATSAPP_SLIP_TEMPLATE, formatWhatsAppSlip } from '../../utils/whatsappSlip'
import { playSuccess, playTap, triggerHaptic } from '../../utils/audio'

const SETTINGS_SECTIONS = [
  { id: 'event', label: 'Event Setup', icon: Calendar, badge: 'General' },
  { id: 'data', label: 'Data & Reports', icon: BarChart3, badge: 'Backup' },
  { id: 'rooms', label: 'Katha Rooms', icon: Home, badge: 'Rooms' },
  { id: 'mehman', label: 'Katha Guests', icon: Users, badge: 'Mehman' },
  { id: 'security', label: 'Passwords', icon: Lock, badge: 'Access' },
]

export default function Settings() {
  const { config, updateConfig } = useEventConfig()
  const { rooms } = useRooms()
  const { guests } = useGuests()
  const { allocations } = useAllocations()
  const { organizers, addOrganizer, updateOrganizer, deleteOrganizer, seedDummyOrganizers } = useOrganizers()
  const { showToast } = useToast()
  const { user, isAdmin, activeModule, logout } = useAuth()
  const { mehmans = [] } = useMehman()

  // Active Category Tab
  const [activeTab, setActiveTab] = useState('event')

  const availableTabs = useMemo(() => {
    if (isAdmin) {
      return SETTINGS_SECTIONS
    }
    const isMehmanContext = activeModule === 'mehman' || user?.role === 'mehman_member'
    if (isMehmanContext) {
      return SETTINGS_SECTIONS.filter((t) => t.id !== 'rooms' && t.id !== 'security')
    }
    return SETTINGS_SECTIONS.filter((t) => t.id !== 'mehman' && t.id !== 'security')
  }, [isAdmin, activeModule, user?.role])

  useEffect(() => {
    const validIds = availableTabs.map((t) => t.id)
    if (!validIds.includes(activeTab)) {
      setActiveTab(validIds[0] || 'event')
    }
  }, [availableTabs, activeTab])

  // Master Stay & Inventory Calculations (Universal Executive Overview)
  const masterStats = useMemo(() => {
    const safeGuests = Array.isArray(guests) ? guests : []
    const safeOrganizers = Array.isArray(organizers) ? organizers : []
    const safeRooms = Array.isArray(rooms) ? rooms : []
    const safeAllocations = Array.isArray(allocations) ? allocations : []
    const safeMehmans = Array.isArray(mehmans) ? mehmans : []

    const guestFamilies = safeGuests.length
    const guestMembers = safeGuests.reduce((sum, g) => sum + (Number(g.memberCount) || 1), 0)

    const organizerFamilies = safeOrganizers.length
    const organizerMembers = safeOrganizers.reduce((sum, o) => sum + (Number(o.memberCount) || 1), 0)

    const isRoomReservedForOrg = (roomNum) => {
      return safeOrganizers.some((o) => isRoomMatchingOrganizer(roomNum, o?.roomNumbers))
    }

    const totalRooms = safeRooms.length
    const organizerReservedRoomsCount = safeRooms.filter((r) => isRoomReservedForOrg(r.number)).length

    // Rooms with guest allocations (excluding organizer rooms)
    const guestAllocatedRoomIds = new Set(safeAllocations.map((a) => a.roomId))
    const guestRoomsInUse = safeRooms.filter(
      (r) => !isRoomReservedForOrg(r.number) && guestAllocatedRoomIds.has(r.id)
    ).length
    const organizerRoomsWithGuests = safeRooms.filter(
      (r) => isRoomReservedForOrg(r.number) && guestAllocatedRoomIds.has(r.id)
    ).length

    const vacantRooms = Math.max(0, totalRooms - organizerReservedRoomsCount - guestRoomsInUse)

    const totalStageFamilies = safeMehmans.length
    const totalStageAttendees = safeMehmans.reduce((sum, m) => sum + (Number(m.peopleCount) || 1), 0)

    return {
      guestFamilies,
      guestMembers,
      organizerFamilies,
      organizerMembers,
      totalCampusFamilies: guestFamilies + organizerFamilies,
      totalCampusMembers: guestMembers + organizerMembers,
      totalRooms,
      organizerReservedRoomsCount,
      organizerRoomsWithGuests,
      guestRoomsInUse,
      vacantRooms,
      totalStageFamilies,
      totalStageAttendees,
    }
  }, [guests, organizers, rooms, allocations, mehmans])

  const [newGuestTag, setNewGuestTag] = useState('')
  const [showReports, setShowReports] = useState(false)
  const [showClearConfirm, setShowClearConfirm] = useState(false)
  const [importing, setImporting] = useState(false)
  const [isRefreshing, setIsRefreshing] = useState(false)

  // In-App Snapshots State (IndexedDB)
  const [snapshots, setSnapshots] = useState([])
  const [loadingSnapshots, setLoadingSnapshots] = useState(false)
  const [restoreTargetSnapshot, setRestoreTargetSnapshot] = useState(null)
  const [restoreProgressMsg, setRestoreProgressMsg] = useState('')
  const [isCreatingSnapshot, setIsCreatingSnapshot] = useState(false)

  // Organizers Modal state
  const [showOrgModal, setShowOrgModal] = useState(false)
  const [editingOrg, setEditingOrg] = useState(null)

  const handleHardRefresh = async () => {
    setIsRefreshing(true)
    playTap()
    showToast('Reloading fresh data from server...', 'info')
    try {
      if ('caches' in window) {
        const keys = await caches.keys()
        await Promise.all(keys.map((k) => caches.delete(k)))
      }
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations()
        for (const reg of registrations) {
          await reg.update()
        }
      }
    } catch (e) {
      console.warn('Cache clear error:', e)
    }
    setTimeout(() => {
      const url = new URL(window.location.href)
      url.searchParams.set('_r', Date.now().toString())
      window.location.href = url.toString()
    }, 350)
  }

  // Event details form state
  const [eventForm, setEventForm] = useState({
    name: config?.name || '',
    venue: config?.venue || '',
    startDate: config?.startDate || '',
    totalDays: config?.totalDays || 7,
    breakfastTime: config?.breakfastTime || '07:00 થી 08:00 AM',
    lunchTime: config?.lunchTime || '11:30 થી 12:30 PM',
    dinnerTime: config?.dinnerTime || '06:30 થી 07:30 PM',
    coordinatorName: config?.coordinatorName || 'કથા કાર્યાલય',
    coordinatorPhone: config?.coordinatorPhone || '9825195907 / 8866345543',
  })

  // Feature toggles & WhatsApp template state
  const [featureSettings, setFeatureSettings] = useState({
    enableWhatsAppSlip: config?.features?.enableWhatsAppSlip !== false,
    enableKeyHandover: config?.features?.enableKeyHandover !== false,
    whatsappSlipTemplate: config?.whatsappSlipTemplate || DEFAULT_WHATSAPP_SLIP_TEMPLATE,
  })

  useEffect(() => {
    if (config) {
      setEventForm({
        name: config.name || '',
        venue: config.venue || '',
        startDate: config.startDate || '',
        totalDays: config.totalDays || 7,
        breakfastTime: config.breakfastTime || '07:00 થી 08:00 AM',
        lunchTime: config.lunchTime || '11:30 થી 12:30 PM',
        dinnerTime: config.dinnerTime || '06:30 થી 07:30 PM',
        coordinatorName: config.coordinatorName || 'કથા કાર્યાલય',
        coordinatorPhone: config.coordinatorPhone || '9825195907 / 8866345543',
      })
      setFeatureSettings({
        enableWhatsAppSlip: config?.features?.enableWhatsAppSlip !== false,
        enableKeyHandover: config?.features?.enableKeyHandover !== false,
        whatsappSlipTemplate: config?.whatsappSlipTemplate || DEFAULT_WHATSAPP_SLIP_TEMPLATE,
      })
    }
  }, [config])

  // Team Passwords form state
  const [newRoomPassword, setNewRoomPassword] = useState('')
  const [newMehmanPassword, setNewMehmanPassword] = useState('')

  const handleChangeRoomPassword = async () => {
    if (!newRoomPassword || newRoomPassword.trim().length < 3) {
      showToast('Room password must be at least 3 characters', 'error')
      return
    }
    await updateConfig({
      roomPassword: newRoomPassword.trim(),
      password: newRoomPassword.trim(),
    })
    setNewRoomPassword('')
    playSuccess()
    showToast('Katha Rooms password updated successfully!')
  }

  const handleChangeMehmanPassword = async () => {
    if (!newMehmanPassword || newMehmanPassword.trim().length < 3) {
      showToast('Mehman password must be at least 3 characters', 'error')
      return
    }
    await updateConfig({
      mehmanPassword: newMehmanPassword.trim(),
    })
    setNewMehmanPassword('')
    playSuccess()
    showToast('Katha Mehman password updated successfully!')
  }

  const handleAddGuestTag = async () => {
    const trimmed = newGuestTag.trim()
    if (!trimmed) return
    const currentTags = config?.guestTags || ['VIP', 'Family Relative', 'Samaj Leader', 'Trustee', 'Special Guest']
    if (currentTags.includes(trimmed)) {
      showToast('Tag already exists', 'error')
      return
    }
    const updated = [...currentTags, trimmed]
    await updateConfig({ guestTags: updated })
    setNewGuestTag('')
    playSuccess()
    showToast(`Tag "${trimmed}" added!`)
  }

  const handleRemoveGuestTag = async (tagToRemove) => {
    const currentTags = config?.guestTags || ['VIP', 'Family Relative', 'Samaj Leader', 'Trustee', 'Special Guest']
    const updated = currentTags.filter((t) => t !== tagToRemove)
    await updateConfig({ guestTags: updated })
    playTap()
    showToast(`Tag "${tagToRemove}" removed`)
  }

  const days = generateDays(config?.startDate || '2026-11-10', config?.totalDays || 7)

  const handleSaveEvent = async () => {
    await updateConfig(eventForm)
    playSuccess()
    showToast('Event details updated!')
  }

  const handleSaveFeatureSettings = async () => {
    try {
      await updateConfig({
        features: {
          enableWhatsAppSlip: featureSettings.enableWhatsAppSlip,
          enableKeyHandover: featureSettings.enableKeyHandover,
        },
        whatsappSlipTemplate: featureSettings.whatsappSlipTemplate,
      })
      playSuccess()
      showToast('Advanced features updated successfully!', 'success')
    } catch {
      showToast('Failed to update features', 'error')
    }
  }

  const handleInsertPlaceholder = (placeholder) => {
    playTap()
    setFeatureSettings((prev) => ({
      ...prev,
      whatsappSlipTemplate: `${prev.whatsappSlipTemplate} ${placeholder}`,
    }))
  }

  // Load Snapshots from IndexedDB
  const loadSnapshots = async () => {
    setLoadingSnapshots(true)
    try {
      const list = await getAllSnapshots()
      setSnapshots(list)
    } catch (err) {
      console.warn('Error reading snapshots:', err)
    }
    setLoadingSnapshots(false)
  }

  useEffect(() => {
    if (activeTab === 'data') {
      loadSnapshots()
    }
  }, [activeTab])

  // Instant Manual Snapshot
  const handleCreateManualSnapshot = async () => {
    setIsCreatingSnapshot(true)
    playTap()
    try {
      const snap = await createManualSnapshot({
        config,
        rooms,
        guests,
        allocations,
        mehmans,
        organizers,
      })
      await loadSnapshots()
      playSuccess()
      showToast(
        `Snapshot saved to phone! (${snap.counts.mehman} Mehman, ${snap.counts.rooms} Rooms)`
      )
    } catch (err) {
      console.error(err)
      showToast('Failed to create snapshot', 'error')
    }
    setIsCreatingSnapshot(false)
  }

  // Restore snapshot from IndexedDB
  const handleRestoreSnapshot = async (snapshot) => {
    setImporting(true)
    setRestoreProgressMsg('Initializing restore...')
    try {
      const result = await restoreDatabaseFromSnapshot(snapshot.payload, (msg) => {
        setRestoreProgressMsg(msg)
      })
      playSuccess()
      showToast(
        `Restored successfully! (${result.counts.mehman} Mehman, ${result.counts.rooms} Rooms, ${result.counts.guests} Guests)`
      )
      setRestoreTargetSnapshot(null)
    } catch (err) {
      console.error('Restore error:', err)
      showToast(err.message || 'Failed to restore snapshot', 'error')
    }
    setImporting(false)
    setRestoreProgressMsg('')
  }

  // Delete snapshot from IndexedDB
  const handleDeleteSnapshot = async (id, e) => {
    e.stopPropagation()
    playTap()
    await deleteSnapshotById(id)
    await loadSnapshots()
    showToast('Snapshot removed from device')
  }

  // Full Manual JSON File Export (Includes all rooms, guests, allocations, mehmans, organizers)
  const handleExport = () => {
    const snapshot = buildBackupPayload({
      config,
      rooms,
      guests,
      allocations,
      mehmans,
      organizers,
      source: 'manual',
    })
    downloadSnapshotFile(snapshot)
    playSuccess()
    showToast(
      `Full backup downloaded! (${snapshot.counts.rooms} Rooms, ${snapshot.counts.organizers || 0} Host Families, ${snapshot.counts.guests} Guests)`
    )
  }

  // Full Manual JSON File Import & Database Restore
  const handleImport = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    setImporting(true)
    setRestoreProgressMsg('Reading backup file...')
    try {
      const text = await file.text()
      const data = JSON.parse(text)

      const result = await restoreDatabaseFromSnapshot(data, (msg) => {
        setRestoreProgressMsg(msg)
      })

      playSuccess()
      showToast(
        `Backup restored! (${result.counts.mehman} Mehman, ${result.counts.rooms} Rooms, ${result.counts.guests} Guests)`
      )
    } catch (err) {
      console.error('Import error:', err)
      showToast(err.message || 'Failed to import backup file', 'error')
    }
    setImporting(false)
    setRestoreProgressMsg('')
    e.target.value = ''
  }

  const handleClearAll = async () => {
    try {
      const roomsSnap = await getDocs(collection(db, 'rooms'))
      const batch1 = writeBatch(db)
      roomsSnap.docs.forEach((d) => batch1.delete(d.ref))
      await batch1.commit()

      const guestsSnap = await getDocs(collection(db, 'guests'))
      const batch2 = writeBatch(db)
      guestsSnap.docs.forEach((d) => batch2.delete(d.ref))
      await batch2.commit()

      const allocSnap = await getDocs(collection(db, 'allocations'))
      const batch3 = writeBatch(db)
      allocSnap.docs.forEach((d) => batch3.delete(d.ref))
      await batch3.commit()

      playTap()
      showToast('All data cleared!')
      setShowClearConfirm(false)
    } catch (err) {
      console.error('Clear error:', err)
      showToast('Failed to clear data', 'error')
    }
  }

  const handleCopyGuestList = async () => {
    let text = `📋 Guest List — ${config?.name || 'Shreemad Bhagwat Katha - SalangpurDham'}\n`
    text += `📍 ${config?.venue || ''}\n\n`

    const grouped = {}
    guests.forEach((g) => {
      const tag = g.familyTag || 'Others'
      if (!grouped[tag]) grouped[tag] = []
      grouped[tag].push(g)
    })

    Object.entries(grouped).forEach(([tag, guestList]) => {
      text += `\n🏷️ ${tag}\n`
      guestList.forEach((g, i) => {
        text += `${i + 1}. ${g.name} (${g.memberCount} persons)`
        if (g.phone) text += ` | 📞 ${formatPhone(g.phone)}`
        text += ` | Day ${g.arrivalDay}→${g.departureDay}`
        if (g.createdBy) text += ` [Added by ${g.createdBy}]`
        text += `\n`
      })
    })

    text += `\n━━━━━━━━━━━━━━\n`
    text += `Total: ${guests.length} groups, ${guests.reduce((s, g) => s + g.memberCount, 0)} persons\n`

    const res = await shareText({ title: 'Katha Guest List', text })
    if (res === 'shared' || res === 'copied') {
      playSuccess()
      showToast(res === 'shared' ? 'Guest list shared!' : 'Guest list copied to clipboard!', 'success')
    }
  }

  const handleCopyRoomSummary = async () => {
    let text = `🏠 Room Allocation Summary — ${config?.name || 'Shreemad Bhagwat Katha - SalangpurDham'}\n\n`
    const occupancyMap = buildOccupancyMap(rooms, guests, allocations)

    rooms.forEach((room) => {
      text += `Room ${room.number} (Cap: ${room.capacity})`
      if (room.floor) text += ` [${room.floor}]`
      text += `\n`

      days.forEach((day) => {
        const dayMap = occupancyMap.get(room.id)
        const entry = dayMap?.get(day.dayNum)
        const occupants = entry?.occupants || []
        const total = entry?.total || 0
        const extra = entry?.extraTotal || 0

        text += `  ${day.shortLabel}: ${entry?.regularTotal || total}/${room.capacity} beds`
        if (extra > 0) text += ` (+${extra} Extra Bed)`
        if (occupants.length > 0) {
          text += ` — ${occupants.map((g) => `${g.name} (${g.allocatedCount || g.memberCount})`).join(', ')}`
        }
        text += `\n`
      })
      text += `\n`
    })

    const res = await shareText({ title: 'Room Allocation Plan', text })
    if (res === 'shared' || res === 'copied') {
      playSuccess()
      showToast(res === 'shared' ? 'Room plan shared!' : 'Room plan copied to clipboard!', 'success')
    }
  }

  if (showReports) {
    return (
      <div>
        <button
          onClick={() => {
            playTap()
            setShowReports(false)
          }}
          className="mb-3 text-sm text-amber-600 font-bold hover:underline flex items-center gap-1"
        >
          ← Back to Settings
        </button>
        <Reports rooms={rooms} guests={guests} allocations={allocations} days={days} config={config} />
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto space-y-4 pb-12">
      {/* User Profile Header Card */}
      <div className="bg-white rounded-2xl shadow-xs p-4 flex items-center justify-between border border-gray-200/90">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-11 h-11 rounded-2xl flex items-center justify-center font-bold text-base shrink-0 ${
              isAdmin ? 'bg-amber-100 text-amber-700 border border-amber-200' : 'bg-gray-100 text-gray-700'
            }`}
          >
            {isAdmin ? <Crown size={22} className="text-amber-600" /> : <User size={22} />}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-extrabold text-gray-900 text-sm truncate">{user?.name || 'Team Member'}</h2>
              {isAdmin ? (
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full border border-amber-200">
                  Master Admin
                </span>
              ) : (
                <span className="text-[10px] font-semibold text-gray-600 bg-gray-100 px-2 py-0.5 rounded-full">
                  Team Member
                </span>
              )}
            </div>
            <p className="text-xs text-gray-500 mt-0.5 truncate">
              {isAdmin ? 'Master Administrator · Full system control' : 'Coordinator Access'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 ml-2">
          <button
            onClick={handleHardRefresh}
            disabled={isRefreshing}
            className="p-2 text-gray-500 hover:text-amber-700 hover:bg-amber-50 rounded-xl transition-all border border-transparent hover:border-amber-200"
            title="Force Reload & Refresh Cache"
          >
            <RefreshCw size={17} className={isRefreshing ? 'animate-spin text-amber-600' : ''} />
          </button>
          <button
            onClick={logout}
            className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all border border-transparent hover:border-red-200"
            title="Log Out"
          >
            <LogOut size={17} />
          </button>
        </div>
      </div>

      {/* ────────────────────────────────────────────────────────── */}
      {/* 📊 MASTER EXECUTIVE SUMMARY CARD (Universal Visibility)     */}
      {/* ────────────────────────────────────────────────────────── */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 shadow-xs border border-amber-200/80 space-y-3.5">
        <div className="flex items-center justify-between pb-2.5 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 shadow-2xs">
              <BarChart3 size={18} />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold tracking-tight text-gray-900">
                Master Stay & Room Inventory
              </h2>
              <p className="text-[11px] text-gray-500">
                Real-time unified summary of all attendees & accommodations
              </p>
            </div>
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-0.5 rounded-full">
            Executive View
          </span>
        </div>

        {/* 2 Big Headline Stats */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="bg-amber-50/50 rounded-2xl p-3 border border-amber-200/60">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
              Total On Campus
            </span>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
                {masterStats.totalCampusMembers}
              </span>
              <span className="text-xs text-gray-600 font-semibold">Members</span>
            </div>
            <p className="text-[10px] text-gray-500 mt-0.5">
              Across {masterStats.totalCampusFamilies} Total Families
            </p>
          </div>

          <div className="bg-emerald-50/50 rounded-2xl p-3 border border-emerald-200/60">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
              Truly Vacant Rooms
            </span>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-black text-emerald-700 tracking-tight">
                {masterStats.vacantRooms}
              </span>
              <span className="text-xs text-gray-600 font-semibold">/ {masterStats.totalRooms} Rooms</span>
            </div>
            <p className="text-[10px] text-emerald-700/80 mt-0.5 font-medium">
              Ready for immediate allocation
            </p>
          </div>
        </div>

        {/* Detailed Breakdown Grids */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-0.5">
          {/* People Split */}
          <div className="bg-gray-50/70 rounded-2xl p-3 space-y-1.5 border border-gray-100 text-xs">
            <p className="font-extrabold text-gray-800 text-[11px] uppercase tracking-wider flex items-center gap-1.5">
              <Users size={13} className="text-amber-600" />
              <span>People & Families</span>
            </p>
            <div className="flex justify-between items-center text-gray-600 pt-0.5">
              <span>Visiting Guests:</span>
              <span className="font-bold text-gray-900">{masterStats.guestFamilies} families ({masterStats.guestMembers} members)</span>
            </div>
            <div className="flex justify-between items-center text-amber-900">
              <span>Core Hosts & Organizers:</span>
              <span className="font-bold text-amber-800">👑 {masterStats.organizerFamilies} families ({masterStats.organizerMembers} members)</span>
            </div>
          </div>

          {/* Room Split */}
          <div className="bg-gray-50/70 rounded-2xl p-3 space-y-1.5 border border-gray-100 text-xs">
            <p className="font-extrabold text-gray-800 text-[11px] uppercase tracking-wider flex items-center gap-1.5">
              <Home size={13} className="text-amber-600" />
              <span>Room Allocations</span>
            </p>
            <div className="flex justify-between items-center text-gray-600 pt-0.5">
              <span>Guest Allocated Rooms:</span>
              <span className="font-bold text-gray-900">{masterStats.guestRoomsInUse} rooms in use</span>
            </div>
            <div className="flex justify-between items-center text-amber-900">
              <span>Host Reserved (Blocked):</span>
              <span className="font-bold text-amber-800">
                👑 {masterStats.organizerReservedRoomsCount} rooms reserved
                {masterStats.organizerRoomsWithGuests > 0 && ` (${masterStats.organizerRoomsWithGuests} hosting guests)`}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ────────────────────────────────────────────────────────── */}
      {/* 🧭 Category Navigation Tabs (Mobile Horizontally Scrollable) */}
      {/* ────────────────────────────────────────────────────────── */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide py-1">
        {availableTabs.map((tab) => {
          const Icon = tab.icon
          const isCurrent = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                playTap()
                setActiveTab(tab.id)
              }}
              className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 border ${
                isCurrent
                  ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                  : 'bg-white text-gray-700 hover:text-amber-900 hover:bg-amber-50/70 border-gray-200'
              }`}
            >
              <Icon size={15} className={isCurrent ? 'text-white' : 'text-amber-600'} />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>

      {/* ────────────────────────────────────────────────────────── */}
      {/* TAB 1: 🎪 EVENT SETUP (General Event Config)             */}
      {/* ────────────────────────────────────────────────────────── */}
      {activeTab === 'event' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl shadow-xs p-4 border border-gray-200 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <Calendar size={18} className="text-amber-600" />
                <div>
                  <h3 className="font-extrabold text-gray-900 text-sm">Event Configuration</h3>
                  <p className="text-[11px] text-gray-500">Dates, title, venue & daily meal timings</p>
                </div>
              </div>
            </div>

            {isAdmin ? (
              <div className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Event Name
                  </label>
                  <input
                    type="text"
                    value={eventForm.name}
                    onChange={(e) => setEventForm({ ...eventForm, name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Venue
                  </label>
                  <input
                    type="text"
                    value={eventForm.venue}
                    onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={eventForm.startDate}
                      onChange={(e) => setEventForm({ ...eventForm, startDate: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      Total Days
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="30"
                      value={eventForm.totalDays}
                      onChange={(e) => setEventForm({ ...eventForm, totalDays: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-bold"
                    />
                  </div>
                </div>

                {/* Daily Meal Timings */}
                <div className="pt-2 border-t border-gray-100 space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider">
                      Daily Meal Timings (Used for WhatsApp Slips & Kitchen Estimates)
                    </label>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      Specify time ranges (e.g. 07:30 AM to 08:00 AM) or tap quick presets below.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {/* Breakfast */}
                    <div className="bg-amber-50/50 border border-amber-200/70 rounded-xl p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                          <span>🌅</span> Breakfast (નાસ્તો)
                        </label>
                      </div>
                      <div className="relative">
                        <Clock size={14} className="absolute left-2.5 top-2.5 text-amber-600" />
                        <input
                          type="text"
                          className="w-full pl-8 pr-2.5 py-1.5 bg-white border border-amber-300 rounded-lg text-xs font-semibold text-gray-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                          placeholder="07:00 થી 08:00 AM"
                          value={eventForm.breakfastTime}
                          onChange={(e) => setEventForm((prev) => ({ ...prev, breakfastTime: e.target.value }))}
                        />
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {['07:00 થી 08:00 AM', '07:30 થી 08:30 AM', '08:00 થી 09:00 AM'].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => {
                              triggerHaptic('light')
                              setEventForm((prev) => ({ ...prev, breakfastTime: preset }))
                            }}
                            className={`text-[10px] px-2 py-0.5 rounded-md font-medium transition-all ${
                              eventForm.breakfastTime === preset
                                ? 'bg-amber-600 text-white shadow-2xs font-bold'
                                : 'bg-white border border-amber-200 text-amber-800 hover:bg-amber-100'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Lunch */}
                    <div className="bg-orange-50/50 border border-orange-200/70 rounded-xl p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-orange-950 flex items-center gap-1.5">
                          <span>🌞</span> Lunch (બપોરે ભોજન)
                        </label>
                      </div>
                      <div className="relative">
                        <Clock size={14} className="absolute left-2.5 top-2.5 text-orange-600" />
                        <input
                          type="text"
                          className="w-full pl-8 pr-2.5 py-1.5 bg-white border border-orange-300 rounded-lg text-xs font-semibold text-gray-800 focus:outline-none focus:ring-2 focus:ring-orange-500"
                          placeholder="11:30 થી 12:30 PM"
                          value={eventForm.lunchTime}
                          onChange={(e) => setEventForm((prev) => ({ ...prev, lunchTime: e.target.value }))}
                        />
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {['11:30 થી 12:30 PM', '12:00 થી 01:30 PM'].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => {
                              triggerHaptic('light')
                              setEventForm((prev) => ({ ...prev, lunchTime: preset }))
                            }}
                            className={`text-[10px] px-2 py-0.5 rounded-md font-medium transition-all ${
                              eventForm.lunchTime === preset
                                ? 'bg-orange-600 text-white shadow-2xs font-bold'
                                : 'bg-white border border-orange-200 text-orange-800 hover:bg-orange-100'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Dinner */}
                    <div className="bg-indigo-50/50 border border-indigo-200/70 rounded-xl p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                          <span>🌙</span> Dinner (વાળુ / સાંજ)
                        </label>
                      </div>
                      <div className="relative">
                        <Clock size={14} className="absolute left-2.5 top-2.5 text-indigo-600" />
                        <input
                          type="text"
                          className="w-full pl-8 pr-2.5 py-1.5 bg-white border border-indigo-300 rounded-lg text-xs font-semibold text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          placeholder="06:30 થી 07:30 PM"
                          value={eventForm.dinnerTime}
                          onChange={(e) => setEventForm((prev) => ({ ...prev, dinnerTime: e.target.value }))}
                        />
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {['06:30 થી 07:30 PM', '07:00 થી 08:30 PM'].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => {
                              triggerHaptic('light')
                              setEventForm((prev) => ({ ...prev, dinnerTime: preset }))
                            }}
                            className={`text-[10px] px-2 py-0.5 rounded-md font-medium transition-all ${
                              eventForm.dinnerTime === preset
                                ? 'bg-indigo-600 text-white shadow-2xs font-bold'
                                : 'bg-white border border-indigo-200 text-indigo-800 hover:bg-indigo-100'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* WhatsApp Slip Live Preview */}
                  <div className="text-[11px] bg-gray-50 border border-gray-200 rounded-lg p-2.5 text-gray-700 flex items-start gap-2">
                    <span className="text-base select-none">🍽️</span>
                    <div>
                      <span className="font-semibold text-gray-800">WhatsApp Slip Line Preview:</span>
                      <p className="font-mono text-gray-900 mt-0.5 break-all">
                        🍽️ ભોજન સમય: સવારે નાસ્તો {eventForm.breakfastTime || '07:00 થી 08:00 AM'} | બપોરે {eventForm.lunchTime || '11:30 થી 12:30 PM'} | સાંજે {eventForm.dinnerTime || '06:30 થી 07:30 PM'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Coordinator Details */}
                <div className="pt-2 border-t border-gray-100 space-y-2">
                  <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider">
                    Coordinator Contact Info (WhatsApp Slip)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">
                        Coordinator Name
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Katha Coordinator"
                        value={eventForm.coordinatorName}
                        onChange={(e) => setEventForm({ ...eventForm, coordinatorName: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">
                        Contact Phone Number
                      </label>
                      <input
                        type="tel"
                        placeholder="10-digit mobile"
                        value={eventForm.coordinatorPhone}
                        onChange={(e) => setEventForm({ ...eventForm, coordinatorPhone: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSaveEvent}
                  className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl transition-all shadow-xs"
                >
                  Save Event Settings
                </button>
              </div>
            ) : (
              <div className="space-y-2 text-xs text-gray-600">
                <p><strong>Title:</strong> {config?.name || 'Shreemad Bhagwat Katha - SalangpurDham'}</p>
                <p><strong>Venue:</strong> {config?.venue || 'SalangpurDham'}</p>
                <p><strong>Total Days:</strong> {config?.totalDays || 7} Days</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ────────────────────────────────────────────────────────── */}
      {/* TAB 2: 📊 DATA, REPORTS & BACKUPS                          */}
      {/* ────────────────────────────────────────────────────────── */}
      {activeTab === 'data' && (
        <div className="space-y-4">
          {/* Reports Navigation */}
          <div className="bg-white rounded-2xl shadow-xs p-4 border border-gray-200">
            <button
              onClick={() => {
                playTap()
                setShowReports(true)
              }}
              className="w-full flex items-center gap-3 text-left hover:opacity-90 transition-opacity"
            >
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center flex-shrink-0">
                <BarChart3 size={20} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-extrabold text-gray-900 text-sm">Reports & Occupancy Analytics</p>
                <p className="text-xs text-gray-500">
                  Head counts, meal estimates, full room matrix & stay statistics
                </p>
              </div>
              <span className="text-gray-400 font-bold text-base">→</span>
            </button>
          </div>

          {/* Quick Share on WhatsApp */}
          <div className="bg-white rounded-2xl shadow-xs p-4 border border-gray-200 space-y-3">
            <div className="flex items-center gap-2">
              <Copy size={16} className="text-amber-600" />
              <h3 className="font-extrabold text-gray-900 text-sm">Quick Share (WhatsApp)</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleCopyGuestList}
                className="flex items-center gap-2.5 p-3 bg-gray-50 hover:bg-gray-100 rounded-xl border border-gray-200 text-left transition-all active:scale-[0.98]"
              >
                <ClipboardList size={18} className="text-amber-700 shrink-0" />
                <div>
                  <div className="text-xs font-bold text-gray-800">Share Guest List</div>
                  <div className="text-[11px] text-gray-500">Copy formatted summary for WhatsApp</div>
                </div>
              </button>
              <button
                type="button"
                onClick={handleCopyRoomSummary}
                className="flex items-center gap-2.5 p-3 bg-gray-50 hover:bg-gray-100 rounded-xl border border-gray-200 text-left transition-all active:scale-[0.98]"
              >
                <Home size={18} className="text-amber-700 shrink-0" />
                <div>
                  <div className="text-xs font-bold text-gray-800">Share Room Plan</div>
                  <div className="text-[11px] text-gray-500">Occupancy status per floor & bed</div>
                </div>
              </button>
            </div>
          </div>

          {/* ────────────────────────────────────────────────────────── */}
          {/* In-App Auto-Snapshots Engine (IndexedDB)                    */}
          {/* ────────────────────────────────────────────────────────── */}
          <div className="bg-white rounded-2xl shadow-xs border border-gray-200 overflow-hidden">
            {/* Header with Live Status */}
            <div className="p-4 bg-gradient-to-r from-emerald-50 via-teal-50/50 to-white border-b border-emerald-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0">
                  <Database size={18} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-extrabold text-gray-900 text-sm">Auto-Snapshots Engine</h4>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Active
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    Saved silently in browser storage every 2 hours • 100% Free
                  </p>
                </div>
              </div>
            </div>

            {/* Action Bar */}
            <div className="p-3 bg-gray-50/70 border-b border-gray-100 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCreateManualSnapshot}
                disabled={isCreatingSnapshot}
                className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white rounded-xl text-xs font-bold shadow-xs transition-all disabled:opacity-50"
              >
                <Sparkles size={14} />
                <span>{isCreatingSnapshot ? 'Saving...' : 'Snapshot Now'}</span>
              </button>

              <button
                type="button"
                onClick={handleExport}
                className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 py-2 bg-white hover:bg-gray-100 active:scale-95 text-gray-700 border border-gray-300 rounded-xl text-xs font-bold transition-all shadow-xs"
              >
                <Download size={14} className="text-blue-600" />
                <span>Download All (JSON)</span>
              </button>
            </div>

            {/* Snapshots List */}
            <div className="p-3 space-y-2">
              <div className="flex items-center justify-between text-xs text-gray-500 font-semibold px-1">
                <span className="flex items-center gap-1">
                  <History size={13} className="text-gray-400" />
                  Rolling History ({snapshots.length} of 10)
                </span>
                <span className="text-[11px] text-gray-400">Auto-pruned</span>
              </div>

              {loadingSnapshots ? (
                <div className="p-4 text-center text-xs text-gray-400">Loading snapshots...</div>
              ) : snapshots.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-gray-200 text-center bg-gray-50/50">
                  <Clock size={20} className="mx-auto text-gray-300 mb-1" />
                  <p className="text-xs font-semibold text-gray-600">No snapshots captured yet</p>
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    Tap "Snapshot Now" above to create your first backup point on this device.
                  </p>
                </div>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {snapshots.map((snap) => (
                    <div
                      key={snap.id}
                      className="p-2.5 rounded-xl border border-gray-200 hover:border-emerald-300 bg-white transition-all shadow-2xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                              snap.source === 'manual'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {snap.source || 'auto'}
                          </span>
                          <span className="text-xs font-bold text-gray-900">
                            {snap.dateFormatted}
                          </span>
                        </div>
                        <span className="text-[10px] text-gray-400 font-mono">
                          {snap.sizeKb || 0} KB
                        </span>
                      </div>

                      {/* Counts breakdown */}
                      <div className="flex items-center gap-1.5 flex-wrap mt-1.5 text-[11px] text-gray-600 font-medium">
                        <span className="bg-amber-50 text-amber-900 border border-amber-200 px-1.5 py-0.5 rounded">
                          👥 {snap.counts?.mehman ?? 0} Mehman
                        </span>
                        <span className="bg-blue-50 text-blue-900 border border-blue-200 px-1.5 py-0.5 rounded">
                          🏠 {snap.counts?.rooms ?? 0} Rooms
                        </span>
                        <span className="bg-purple-50 text-purple-900 border border-purple-200 px-1.5 py-0.5 rounded">
                          👤 {snap.counts?.guests ?? 0} Room Guests
                        </span>
                        <span className="bg-emerald-50 text-emerald-900 border border-emerald-200 px-1.5 py-0.5 rounded">
                          🔑 {snap.counts?.allocations ?? 0} Allocations
                        </span>
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center justify-end gap-2 mt-2 pt-2 border-t border-gray-100">
                        <button
                          type="button"
                          onClick={() => downloadSnapshotFile(snap)}
                          className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-gray-700 hover:text-gray-900 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                          title="Save to device file storage"
                        >
                          <Download size={12} className="text-blue-600" />
                          <span>Save File</span>
                        </button>

                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => setRestoreTargetSnapshot(snap)}
                            className="flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-emerald-800 hover:text-emerald-900 bg-emerald-100 hover:bg-emerald-200 rounded-lg transition-colors"
                            title="Restore database to this snapshot"
                          >
                            <RotateCcw size={12} className="text-emerald-700" />
                            <span>Restore</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={(e) => handleDeleteSnapshot(snap.id, e)}
                          className="p-1 text-gray-400 hover:text-red-600 transition-colors rounded"
                          title="Delete snapshot"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Admin External Database Tools */}
          {isAdmin && (
            <div className="space-y-3">
              {/* Restore From External JSON File */}
              <div className="bg-white rounded-2xl shadow-xs p-4 border border-gray-200">
                <label className="w-full flex items-center gap-3 cursor-pointer">
                  <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center flex-shrink-0">
                    <Upload size={20} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-extrabold text-gray-900 text-sm">
                      {importing ? (restoreProgressMsg || 'Importing Data...') : 'Restore from JSON File'}
                    </p>
                    <p className="text-xs text-gray-500">
                      Upload an exported .json backup file from computer or phone
                    </p>
                  </div>
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleImport}
                    className="hidden"
                    disabled={importing}
                  />
                </label>
              </div>

              {/* Danger Zone: Clear Data */}
              <div className="bg-red-50/50 rounded-2xl p-4 border border-red-200 space-y-2">
                <h4 className="font-bold text-red-800 text-xs uppercase tracking-wider">
                  Danger Zone
                </h4>
                <button
                  type="button"
                  onClick={() => setShowClearConfirm(true)}
                  className="w-full flex items-center gap-3 p-3 bg-white hover:bg-red-50 rounded-xl border border-red-200 transition-all text-left"
                >
                  <Trash2 size={18} className="text-red-600 shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-red-800">Clear All Rooms, Guests & Allocations</p>
                    <p className="text-[11px] text-red-600">Permanently resets the live cloud database</p>
                  </div>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ────────────────────────────────────────────────────────── */}
      {/* TAB 3: 🏠 KATHA ROOMS (Accommodation, Slips, Organizers)   */}
      {/* ────────────────────────────────────────────────────────── */}
      {activeTab === 'rooms' && (
        <div className="space-y-4">
          {/* Core Organizers & Host Families */}
          <div className="bg-white rounded-2xl shadow-xs p-4 border border-gray-200 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <Crown size={18} className="text-amber-600" />
                <div>
                  <h3 className="font-extrabold text-gray-900 text-sm">Core Organizers & Hosts</h3>
                  <p className="text-[11px] text-gray-500">Core Host Families & Committees ({organizers.length}) · Reserved accommodations</p>
                </div>
              </div>

              {isAdmin && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingOrg(null)
                      setShowOrgModal(true)
                    }}
                    className="flex items-center gap-1 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 rounded-xl shadow-xs active:scale-95 transition-all"
                  >
                    <Plus size={14} />
                    <span>Add Host</span>
                  </button>
                </div>
              )}
            </div>

            {/* List of organizer families */}
            <div className="space-y-2.5">
              {organizers.map((org) => {
                const cleanPhone = (org.phone || '').replace(/\D/g, '').slice(-10)
                return (
                  <div
                    key={org.id}
                    className="bg-amber-50/40 border border-amber-200/80 rounded-xl p-3 text-xs space-y-1.5 transition-all hover:border-amber-300"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-sm text-gray-900">{org.name}</span>
                          {org.status === 'checked_out' && (
                            <span className="text-[10px] font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                              Checked Out
                            </span>
                          )}
                          {org.role && (
                            <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md border border-amber-200">
                              {org.role}
                            </span>
                          )}
                        </div>
                        {org.head && (
                          <p className="text-[11px] text-gray-600 mt-0.5">
                            Head: <strong className="text-gray-800">{org.head}</strong>
                            {org.memberCount ? ` · ${org.memberCount} members` : ''}
                          </p>
                        )}
                      </div>

                      {isAdmin && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingOrg(org)
                              setShowOrgModal(true)
                            }}
                            className="p-1.5 text-gray-400 hover:text-amber-700 hover:bg-amber-100 rounded-lg transition-all"
                            title="Edit"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (window.confirm(`Delete organizer "${org.name}"?`)) {
                                await deleteOrganizer(org.id)
                                playTap()
                                showToast('Organizer deleted')
                              }
                            }}
                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                            title="Delete"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      )}
                    </div>

                    {org.roomNumbers && (
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-900 bg-amber-100/70 px-2.5 py-1 rounded-lg w-fit">
                        <Home size={12} className="text-amber-700" />
                        <span>Designated Room: {org.roomNumbers}</span>
                      </div>
                    )}

                    {org.memberNames && (
                      <p className="text-[11px] text-amber-950 font-medium bg-white/70 px-2.5 py-1 rounded-lg border border-amber-200/60">
                        <span className="font-bold text-gray-600">Members:</span> {org.memberNames}
                      </p>
                    )}

                    {cleanPhone && (
                      <div className="flex items-center gap-2 pt-1 border-t border-amber-200/50">
                        <a
                          href={`tel:${cleanPhone}`}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-700 bg-white border border-gray-200 px-2 py-0.5 rounded-lg hover:bg-gray-50"
                        >
                          <Phone size={11} className="text-amber-600" />
                          Call {formatPhone(cleanPhone)}
                        </a>
                      </div>
                    )}
                  </div>
                )
              })}

              {organizers.length === 0 && (
                <div className="text-center py-6 px-4 bg-amber-50/50 rounded-xl border border-dashed border-amber-200 space-y-2">
                  <p className="text-xs text-gray-500">No core organizer families added yet.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingOrg(null)
                      setShowOrgModal(true)
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 rounded-xl shadow-xs active:scale-95 transition-all"
                  >
                    <Plus size={13} />
                    <span>Add Host Family</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Katha Rooms Toggles & Slips (Admin Only) */}
          {isAdmin && (
            <div className="bg-white rounded-2xl shadow-xs p-4 border border-gray-200 space-y-4">
              <div className="pb-2 border-b border-gray-100 flex items-center gap-2">
                <Sliders size={18} className="text-amber-600" />
                <div>
                  <h3 className="font-extrabold text-gray-900 text-sm">Room Features & WhatsApp Slips</h3>
                  <p className="text-[11px] text-gray-500">Key handover, check-in tracking & message template</p>
                </div>
              </div>

            {/* Toggle 1: Send Room Slip on WhatsApp */}
            <div className="bg-gray-50/70 rounded-xl border border-gray-200 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
                    <Send size={14} className="text-emerald-600" />
                    <span>Send Room Slip on WhatsApp</span>
                  </p>
                  <p className="text-[11px] text-gray-500">
                    Show 1-tap WhatsApp room slip button on guest cards
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-2">
                  <input
                    type="checkbox"
                    checked={featureSettings.enableWhatsAppSlip}
                    onChange={(e) =>
                      setFeatureSettings((prev) => ({
                        ...prev,
                        enableWhatsAppSlip: e.target.checked,
                      }))
                    }
                    className="sr-only peer"
                  />
                  <div className="w-10 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                </label>
              </div>

              {/* Template Editor */}
              {featureSettings.enableWhatsAppSlip && (
                <div className="pt-2 border-t border-gray-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-[11px] font-bold text-gray-700">
                      Message Template
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setFeatureSettings((prev) => ({
                          ...prev,
                          whatsappSlipTemplate: DEFAULT_WHATSAPP_SLIP_TEMPLATE,
                        }))
                      }
                      className="text-[10px] text-amber-700 hover:underline flex items-center gap-1 font-semibold"
                    >
                      <RotateCcw size={10} /> Reset Default
                    </button>
                  </div>

                  <textarea
                    rows={5}
                    value={featureSettings.whatsappSlipTemplate}
                    onChange={(e) =>
                      setFeatureSettings((prev) => ({
                        ...prev,
                        whatsappSlipTemplate: e.target.value,
                      }))
                    }
                    className="w-full p-2.5 border border-gray-300 rounded-xl text-xs font-mono bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />

                  {/* Placeholders */}
                  <div className="flex flex-wrap gap-1">
                    {[
                      '{guestName}',
                      '{roomDetails}',
                      '{roomNumber}',
                      '{floor}',
                      '{members}',
                      '{stayDates}',
                      '{kathaTitle}',
                      '{venue}',
                      '{coordinatorName}',
                      '{coordinatorPhone}',
                    ].map((ph) => (
                      <button
                        key={ph}
                        type="button"
                        onClick={() => handleInsertPlaceholder(ph)}
                        className="px-2 py-0.5 bg-gray-100 hover:bg-amber-100 hover:text-amber-800 text-[10px] font-mono rounded text-gray-700 transition-all border border-gray-200"
                      >
                        +{ph}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Toggle 2: Key Handover & Check-in Tracking */}
            <div className="bg-gray-50/70 rounded-xl border border-gray-200 p-3 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
                  <Key size={14} className="text-amber-600" />
                  <span>Key Handover & Check-in Tracking</span>
                </p>
                <p className="text-[11px] text-gray-500">
                  Show 'Key Given' and 'Arrived' status badges on room cards
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-2">
                <input
                  type="checkbox"
                  checked={featureSettings.enableKeyHandover}
                  onChange={(e) =>
                    setFeatureSettings((prev) => ({
                      ...prev,
                      enableKeyHandover: e.target.checked,
                    }))
                  }
                  className="sr-only peer"
                />
                <div className="w-10 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-600"></div>
              </label>
            </div>

            <button
              type="button"
              onClick={handleSaveFeatureSettings}
              className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl transition-all shadow-xs"
            >
              Save Room Feature Settings
            </button>
          </div>
          )}
        </div>
      )}

      {/* ────────────────────────────────────────────────────────── */}
      {/* TAB 4: 👥 KATHA GUESTS (Mehman Tags & Categories)          */}
      {/* ────────────────────────────────────────────────────────── */}
      {activeTab === 'mehman' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl shadow-xs p-4 border border-gray-200 space-y-4">
            <div className="pb-2 border-b border-gray-100 flex items-center gap-2">
              <Users size={18} className="text-amber-600" />
              <div>
                <h3 className="font-extrabold text-gray-900 text-sm">Katha Guests Configuration</h3>
                <p className="text-[11px] text-gray-500">Guest category tags & sample seed data</p>
              </div>
            </div>

            {/* Category Tags */}
            <div className="bg-gray-50/70 rounded-xl border border-gray-200 p-3.5 space-y-3">
              <div>
                <p className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
                  <Tag size={14} className="text-amber-600" />
                  <span>Category Tags for Mehman Registration</span>
                </p>
                <p className="text-[11px] text-gray-500">
                  Selectable tags when registering arriving listeners (e.g. VIP, Family Relative, Samaj Leader)
                </p>
              </div>

              {/* Tag Chips */}
              <div className="flex flex-wrap gap-1.5">
                {(config?.guestTags || ['VIP', 'Family Relative', 'Samaj Leader', 'Trustee', 'Special Guest']).map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 font-medium"
                  >
                    <span>{tag}</span>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleRemoveGuestTag(tag)}
                        className="w-4 h-4 rounded-full hover:bg-amber-200 flex items-center justify-center text-amber-700 font-bold ml-0.5"
                        title={`Remove ${tag}`}
                      >
                        ×
                      </button>
                    )}
                  </span>
                ))}
              </div>

              {/* Add New Tag (Admin Only) */}
              {isAdmin && (
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    placeholder="New category tag name..."
                    value={newGuestTag}
                    onChange={(e) => setNewGuestTag(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        handleAddGuestTag()
                      }
                    }}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-xl text-xs bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
                  />
                  <button
                    type="button"
                    onClick={handleAddGuestTag}
                    className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl transition-all shadow-xs flex items-center gap-1"
                  >
                    <Plus size={14} />
                    <span>Add Tag</span>
                  </button>
                </div>
              )}
            </div>

            {/* Complete Guest Report (Admin) */}
            {isAdmin && (
              <div className="bg-amber-50/60 rounded-xl border border-amber-200 p-3.5 space-y-3">
                <div className="flex items-start gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-amber-700 text-white flex items-center justify-center shrink-0">
                    <ReportIcon size={18} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-gray-900">Complete Guest Report (PDF)</p>
                    <p className="text-[11px] text-gray-600">
                      Every guest with entry time & who added them, Bhet handed, Haar, Aarti, last update,
                      plus city / reference / team / day-wise summaries.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light')
                    printCompleteGuestReport(Array.isArray(mehmans) ? mehmans : [])
                  }}
                  disabled={!mehmans || mehmans.length === 0}
                  className="w-full py-2.5 px-4 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.98]"
                >
                  <ReportIcon size={15} />
                  <span>Generate Complete Report ({mehmans?.length || 0} guests)</span>
                </button>
              </div>
            )}

          </div>
        </div>
      )}

      {/* ────────────────────────────────────────────────────────── */}
      {/* TAB 5: 🔐 PASSWORDS & SECURITY                             */}
      {/* ────────────────────────────────────────────────────────── */}
      {isAdmin && activeTab === 'security' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl shadow-xs p-4 border border-gray-200 space-y-4">
            <div className="pb-2 border-b border-gray-100 flex items-center gap-2">
              <Lock size={18} className="text-amber-600" />
              <div>
                <h3 className="font-extrabold text-gray-900 text-sm">Team Passwords & Role Access</h3>
                <p className="text-[11px] text-gray-500">Independent passwords for Katha Rooms and Katha Guests</p>
              </div>
            </div>

            {/* Master Admin Info */}
            <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3 text-xs text-amber-950 space-y-1">
              <div className="font-bold flex items-center gap-1.5 text-amber-900">
                <Crown size={14} />
                <span>Master Admin: Devadmin</span>
              </div>
              <p className="text-[11px] text-amber-800">
                Master password grants full control over both modules, database resets, and passwords.
              </p>
            </div>

            {/* Katha Rooms Password */}
            <div className="bg-gray-50/70 p-3.5 rounded-xl border border-gray-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-800">🏠 Katha Rooms Team Password</span>
                <span className="text-xs font-mono bg-white px-2.5 py-1 rounded-lg border border-gray-200 font-bold text-amber-900">
                  {config?.roomPassword || config?.password || 'Rooms'}
                </span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="New room password..."
                  value={newRoomPassword}
                  onChange={(e) => setNewRoomPassword(e.target.value)}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-xl text-xs bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono"
                />
                <button
                  type="button"
                  onClick={handleChangeRoomPassword}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 active:scale-95 text-white text-xs font-bold rounded-xl transition-all whitespace-nowrap shadow-xs"
                >
                  Update
                </button>
              </div>
            </div>

            {/* Katha Mehman Password */}
            <div className="bg-gray-50/70 p-3.5 rounded-xl border border-gray-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-800">👥 Katha Guests Team Password</span>
                <span className="text-xs font-mono bg-white px-2.5 py-1 rounded-lg border border-gray-200 font-bold text-amber-900">
                  {config?.mehmanPassword || 'Mehman'}
                </span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="New guest password..."
                  value={newMehmanPassword}
                  onChange={(e) => setNewMehmanPassword(e.target.value)}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-xl text-xs bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono"
                />
                <button
                  type="button"
                  onClick={handleChangeMehmanPassword}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 active:scale-95 text-white text-xs font-bold rounded-xl transition-all whitespace-nowrap shadow-xs"
                >
                  Update
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PWA Install Banner */}
      <PwaInstallBanner showAlwaysInSettings={true} />

      {/* Dialogs */}
      <ConfirmDialog
        isOpen={showClearConfirm}
        onClose={() => setShowClearConfirm(false)}
        onConfirm={handleClearAll}
        title="⚠️ Clear Event Guest & Room Data?"
        message="This will delete visiting rooms, guests, and allocations from the database. Note: Core Organizers & Host Families (12 families) will be SAFELY PRESERVED and will NOT be deleted."
        confirmText="Yes, Clear Data"
        confirmColor="red"
      />

      {/* Restore Snapshot Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(restoreTargetSnapshot)}
        onClose={() => setRestoreTargetSnapshot(null)}
        onConfirm={() => handleRestoreSnapshot(restoreTargetSnapshot)}
        title="🔄 Restore Database From Snapshot?"
        message={
          restoreTargetSnapshot
            ? `Are you sure you want to restore the database to ${restoreTargetSnapshot.dateFormatted}? This will replace current records with: ${restoreTargetSnapshot.counts?.mehman ?? 0} Mehman, ${restoreTargetSnapshot.counts?.rooms ?? 0} Rooms, ${restoreTargetSnapshot.counts?.guests ?? 0} Room Guests, ${restoreTargetSnapshot.counts?.allocations ?? 0} Allocations.`
            : ''
        }
        confirmText="Yes, Restore Data"
        confirmColor="emerald"
      />

      {/* Restore Progress Modal Overlay */}
      {importing && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full text-center shadow-xl space-y-4">
            <div className="w-12 h-12 mx-auto rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center animate-spin">
              <RotateCcw size={24} />
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900">Restoring Database...</h3>
              <p className="text-xs text-gray-500 mt-1">
                {restoreProgressMsg || 'Please wait while records are written to cloud...'}
              </p>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden">
              <div className="bg-emerald-600 h-1.5 rounded-full animate-pulse w-full" />
            </div>
          </div>
        </div>
      )}

      {/* Organizer Add/Edit Modal */}
      {showOrgModal && (
        <OrganizerModal
          organizer={editingOrg}
          onClose={() => {
            setShowOrgModal(false)
            setEditingOrg(null)
          }}
          onSave={async (formData) => {
            try {
              if (editingOrg) {
                await updateOrganizer(editingOrg.id, formData)
                showToast('Organizer updated')
              } else {
                await addOrganizer(formData)
                showToast('Organizer family added')
              }
              setShowOrgModal(false)
              setEditingOrg(null)
            } catch (e) {
              console.error(e)
              showToast('Failed to save organizer', 'error')
            }
          }}
        />
      )}
    </div>
  )
}
