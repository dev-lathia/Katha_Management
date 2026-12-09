import { useState, useEffect, createContext, useContext, useMemo } from 'react'
import { Loader2 } from 'lucide-react'

// Hooks
import { useAuth } from './hooks/useAuth'
import { useRooms } from './hooks/useRooms'
import { useGuests } from './hooks/useGuests'
import { useAllocations } from './hooks/useAllocations'
import { useOrganizers } from './hooks/useOrganizers'
import { useEventConfig } from './hooks/useEventConfig'
import { useToast } from './hooks/useToast'
import { useMehman } from './hooks/useMehman'

// Utils
import { generateDays, getInitialEventDay } from './utils/helpers'
import { setRoomEventStart } from './utils/roomAvailability'
import { buildOccupancyMap } from './utils/allocation-engine'
import { forceUnlockScroll } from './utils/scrollLock'
import { checkAndPerformAutoSnapshot } from './utils/autoBackup'

// Layout
import Layout from './components/layout/Layout'
import LoginScreen from './components/layout/LoginScreen'
import Toast from './components/common/Toast'
import DaySelector from './components/common/DaySelector'
import UpdateNotificationBanner from './components/common/UpdateNotificationBanner'

// Pages
import Dashboard from './components/dashboard/Dashboard'
import RoomList from './components/rooms/RoomList'
import GuestList from './components/guests/GuestList'
import AllocateView from './components/allocation/AllocateView'
import Settings from './components/settings/Settings'
import MehmanView from './components/mehman/MehmanView'

// Detail modals
import RoomDetail from './components/rooms/RoomDetail'
import GuestDetail from './components/guests/GuestDetail'
import AddGuestModal from './components/guests/AddGuestModal'
import AllocateGuestModal from './components/guests/AllocateGuestModal'

// Contexts
import { ToastContext, DataContext } from './context/AppContext'
export { ToastContext, DataContext } from './context/AppContext'

// ── Loading Screen ──────────────────────────────────
function LoadingScreen() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50">
      <Loader2 size={40} className="text-amber-600 animate-spin mb-4" />
      <p className="text-gray-500 text-sm">Loading rooms data...</p>
    </div>
  )
}

// ── Main App ────────────────────────────────────────
export default function App() {
  // UI state
  const [activeTab, setActiveTab] = useState('dashboard')
  const [selectedDay, setSelectedDay] = useState(() =>
    getInitialEventDay('2026-11-10', 7)
  )
  const [selectedRoom, setSelectedRoom] = useState(null)
  const [selectedGuest, setSelectedGuest] = useState(null)
  const [editingGuest, setEditingGuest] = useState(null)
  const [allocatingGuest, setAllocatingGuest] = useState(null)

  // Data hooks
  const auth = useAuth()
  const { config, updateConfig, loading: configLoading } = useEventConfig()
  const { rooms, addRoom, updateRoom, deleteRoom, bulkAddRooms, loading: roomsLoading } = useRooms()
  const { guests, addGuest, updateGuest, deleteGuest, loading: guestsLoading } = useGuests()
  const { organizers = [] } = useOrganizers()
  const {
    allocations,
    allocateGuest,
    deallocateGuest,
    deallocateAllGuestRooms,
    updateAllocationsStayDates,
    loading: allocLoading,
  } = useAllocations()
  const {
    mehmans,
    addMehman,
    updateMehman,
    deleteMehman,
    toggleGiftStatus,
    toggleHaarStatus,
    toggleAnnounceStatus,
    toggleAartiStatus,
    bulkMarkGifts,
    loading: mehmanLoading,
  } = useMehman()
  const { toast, showToast } = useToast()

  // Auto-sync initial day to match system date within event window
  useEffect(() => {
    if (config?.startDate) {
      const initialDay = getInitialEventDay(config.startDate, config.totalDays || 7)
      setSelectedDay(initialDay)
    }
  }, [config?.startDate, config?.totalDays])

  // Derived data
  const days = useMemo(() => {
    // Rooms count from the event day they were added, so the helper needs the start date
    setRoomEventStart(config?.startDate || '2026-11-10')
    return generateDays(config?.startDate || '2026-11-10', config?.totalDays || 7)
  }, [config?.startDate, config?.totalDays])

  // Ensure that on login / authentication, activeTab is ALWAYS reset to the main view
  useEffect(() => {
    if (auth.isAuthenticated) {
      if (auth.activeModule === 'mehman') {
        setActiveTab('mehman_feed')
      } else {
        setActiveTab('dashboard')
      }
    }
  }, [auth.isAuthenticated])

  const occupancyMap = useMemo(
    () => buildOccupancyMap(rooms, guests, allocations, config?.totalDays || 7),
    [rooms, guests, allocations, config?.totalDays]
  )

  // Safety cleanup on mount / activeTab change
  useEffect(() => {
    forceUnlockScroll()
  }, [activeTab])

  // In-app silent auto-backup to IndexedDB (zero-cost rolling snapshots on device)
  useEffect(() => {
    if (auth.isAuthenticated && !configLoading && !roomsLoading && !guestsLoading && !allocLoading && !mehmanLoading) {
      checkAndPerformAutoSnapshot({
        config,
        rooms,
        guests,
        allocations,
        mehmans,
        organizers,
      })
    }
  }, [
    auth.isAuthenticated,
    configLoading,
    roomsLoading,
    guestsLoading,
    allocLoading,
    mehmanLoading,
    rooms?.length,
    guests?.length,
    allocations?.length,
    mehmans?.length,
  ])

  const isLoading = auth.loading || configLoading || roomsLoading || guestsLoading || allocLoading || mehmanLoading

  // ── Auth gate ──────────────────────────────────
  if (auth.loading) {
    return <LoadingScreen />
  }

  if (!auth.isAuthenticated) {
    return (
      <>
        <LoginScreen onLogin={auth.login} />
        <Toast toast={toast} />
      </>
    )
  }

  if (isLoading) {
    return <LoadingScreen />
  }

  // ── Context values ─────────────────────────────
  const dataValue = {
    config,
    updateConfig,
    rooms,
    addRoom,
    updateRoom,
    deleteRoom,
    bulkAddRooms,
    guests,
    addGuest,
    updateGuest,
    deleteGuest,
    allocations,
    allocateGuest,
    deallocateGuest,
    deallocateAllGuestRooms,
    updateAllocationsStayDates,
    organizers,
    mehmans,
    addMehman,
    updateMehman,
    deleteMehman,
    toggleGiftStatus,
    toggleAnnounceStatus,
    bulkMarkGifts,
    days,
    occupancyMap,
    selectedDay,
    setSelectedDay,
    user: auth.user,
    isAdmin: auth.isAdmin,
    activeModule: auth.activeModule,
    setActiveModule: auth.setActiveModule,
    logout: () => {
      setActiveTab('dashboard')
      auth.logout()
    },
  }

  // ── Tab & Modal handlers ─────────────────────
  const handleTabChange = (tab) => {
    setActiveTab(tab)
    setSelectedRoom(null)
    setSelectedGuest(null)
    setEditingGuest(null)
    setAllocatingGuest(null)
    window.scrollTo({ top: 0, behavior: 'instant' })
    forceUnlockScroll()
  }


  // ── Room click handler ─────────────────────────
  const handleRoomClick = (room) => {
    setSelectedRoom(room)
  }

  const handleGuestClick = (guest) => {
    setSelectedGuest(guest)
  }

  // ── Render active tab ──────────────────────────
  const renderContent = () => {
    if (activeTab === 'more') {
      return <Settings />
    }

    if (auth.activeModule === 'mehman') {
      return (
        <MehmanView
          mehmans={mehmans}
          addMehman={addMehman}
          updateMehman={updateMehman}
          deleteMehman={deleteMehman}
          toggleGiftStatus={toggleGiftStatus}
          toggleHaarStatus={toggleHaarStatus}
          toggleAnnounceStatus={toggleAnnounceStatus}
          toggleAartiStatus={toggleAartiStatus}
          selectedDay={selectedDay}
          activeTab={activeTab}
          onTabChange={handleTabChange}
          days={days}
          user={auth.user}
          showToast={showToast}
          config={config}
        />
      )
    }

    switch (activeTab) {
      case 'dashboard':
        return (
          <Dashboard
            selectedDay={selectedDay}
            days={days}
            rooms={rooms}
            guests={guests}
            allocations={allocations}
            organizers={organizers}
            onRoomClick={handleRoomClick}
            onGuestClick={handleGuestClick}
          />
        )
      case 'rooms':
        return (
          <RoomList
            rooms={rooms}
            guests={guests}
            allocations={allocations}
            selectedDay={selectedDay}
            days={days}
            onRoomClick={handleRoomClick}
          />
        )
      case 'guests':
        return (
          <GuestList
            guests={guests}
            rooms={rooms}
            allocations={allocations}
            selectedDay={selectedDay}
            days={days}
            onGuestClick={handleGuestClick}
          />
        )
      case 'allocate':
        return (
          <AllocateView
            rooms={rooms}
            guests={guests}
            allocations={allocations}
            selectedDay={selectedDay}
            days={days}
          />
        )
      default:
        return (
          <Dashboard
            selectedDay={selectedDay}
            days={days}
            rooms={rooms}
            guests={guests}
            allocations={allocations}
            organizers={organizers}
            onRoomClick={handleRoomClick}
            onGuestClick={handleGuestClick}
          />
        )
    }
  }

  return (
    <ToastContext.Provider value={{ toast, showToast }}>
      <DataContext.Provider value={dataValue}>
        <Layout
          activeTab={activeTab}
          onTabChange={handleTabChange}
          activeModule={auth.activeModule}
          onModuleChange={(module) => {
            auth.setActiveModule(module)
            if (module === 'mehman') {
              setActiveTab('mehman_feed')
            } else {
              setActiveTab('dashboard')
            }
          }}
          config={config || { name: 'Bhagwat Katha - SalangpurDham', venue: 'SalangpurDham' }}
        >
          {/* Day selector — visible on Rooms tabs except More */}
          {auth.activeModule !== 'mehman' && activeTab !== 'more' && (
            <div className="mb-4">
              <DaySelector
                days={days}
                selectedDay={selectedDay}
                onSelectDay={setSelectedDay}
              />
            </div>
          )}

          {/* Tab content */}
          {renderContent()}
        </Layout>

        {/* Toast notifications & Update banner */}
        <Toast toast={toast} />
        <UpdateNotificationBanner />

        {/* Room detail modal */}
        {selectedRoom && (
          <RoomDetail
            room={selectedRoom}
            rooms={rooms}
            days={days}
            guests={guests}
            allocations={allocations}
            occupancyMap={occupancyMap}
            organizers={organizers}
            onClose={() => setSelectedRoom(null)}
            onGuestClick={(guest) => {
              setSelectedRoom(null)
              setSelectedGuest(guest)
            }}
            onMoveGuest={(guest) => {
              setSelectedRoom(null)
              setAllocatingGuest(guest)
            }}
            onDeallocate={(allocId) => {
              deallocateGuest(allocId)
              showToast('Guest removed from room')
            }}
          />
        )}

        {/* Guest detail modal */}
        {selectedGuest && (
          <GuestDetail
            guest={selectedGuest}
            days={days}
            rooms={rooms}
            allocations={allocations}
            occupancyMap={occupancyMap}
            config={config}
            onClose={() => setSelectedGuest(null)}
            onEdit={(guest) => {
              setSelectedGuest(null)
              setEditingGuest(guest)
            }}
            onOpenAllocate={(guest) => {
              setSelectedGuest(null)
              setAllocatingGuest(guest)
            }}
          />
        )}

        {/* Edit guest modal */}
        {editingGuest && (
          <AddGuestModal
            isOpen={true}
            guest={editingGuest}
            onClose={() => setEditingGuest(null)}
            onSave={async (guestData) => {
              try {
                await updateGuest(editingGuest.id, guestData)
                if (
                  updateAllocationsStayDates &&
                  (editingGuest.arrivalDay !== guestData.arrivalDay ||
                    editingGuest.departureDay !== guestData.departureDay)
                ) {
                  await updateAllocationsStayDates(
                    editingGuest.id,
                    guestData.arrivalDay,
                    guestData.departureDay
                  )
                }
                showToast('Guest updated successfully!', 'success')
                setEditingGuest(null)
              } catch (err) {
                showToast('Failed to update guest', 'error')
              }
            }}
            days={days}
            currentDay={selectedDay}
          />
        )}

        {/* Allocate / Move room modal */}
        {allocatingGuest && (
          <AllocateGuestModal
            isOpen={true}
            guest={allocatingGuest}
            onClose={() => setAllocatingGuest(null)}
            onAllocateSuccess={() => {
              showToast('Room assigned successfully!', 'success')
              setAllocatingGuest(null)
            }}
          />
        )}
      </DataContext.Provider>
    </ToastContext.Provider>
  )
}
