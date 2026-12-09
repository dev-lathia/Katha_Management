import React, { useState, useContext } from 'react'
import MehmanList from './MehmanList'
import StageChecklistView from './StageChecklistView'
import AddMehmanModal from './AddMehmanModal'
import MehmanDetailModal from './MehmanDetailModal'
import MehmanExportModal from './MehmanExportModal'
import ConfirmDialog from '../common/ConfirmDialog'
import { DataContext } from '../../context/AppContext'

export default function MehmanView({
  mehmans = [],
  addMehman,
  updateMehman,
  deleteMehman,
  toggleGiftStatus,
  toggleHaarStatus,
  toggleAnnounceStatus,
  toggleAartiStatus,
  activeTab = 'mehman_feed',
  onTabChange,
  days = [],
  selectedDay = 1,
  user,
  showToast,
  config,
}) {
  const contextData = useContext(DataContext)
  const currentConfig = config || contextData?.config

  const [isAddOpen, setIsAddOpen] = useState(false)
  const [isExportOpen, setIsExportOpen] = useState(false)
  const [editingMehman, setEditingMehman] = useState(null)
  // Guest waiting for delete confirmation (from the card's trash button)
  const [pendingDelete, setPendingDelete] = useState(null)

  const isStageTab = activeTab === 'mehman_stage'
  // Name saved with each change (who handed Bhet, gave Haar, edited, etc.)
  const actor = user?.name || 'Team'

  const handleAdd = async (entry) => {
    const res = await addMehman(entry)
    if (res?.success) {
      if (showToast) showToast('Guest registered successfully!', 'success')
    }
  }

  const handleUpdate = async (id, updates) => {
    const res = await updateMehman(id, { ...updates, _actor: actor })
    if (res?.success) {
      if (showToast) showToast('Details updated successfully!', 'success')
    }
  }

  const handleDelete = async (id) => {
    const res = await deleteMehman(id)
    if (res?.success) {
      if (showToast) showToast('Guest record deleted.', 'info')
    }
  }

  const handleToggleGift = async (id) => {
    await toggleGiftStatus(id, actor)
  }

  const handleToggleHaar = async (id) => {
    if (toggleHaarStatus) {
      await toggleHaarStatus(id, actor)
    }
  }

  const handleToggleAnnounce = async (id) => {
    await toggleAnnounceStatus(id)
  }

  const handleToggleAarti = async (id) => {
    if (toggleAartiStatus) {
      await toggleAartiStatus(id, actor)
    }
  }

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      {/* Content View — Controlled cleanly by desktop TopBar or mobile BottomNav */}
      {isStageTab ? (
        <StageChecklistView
          mehmans={mehmans}
          onToggleGift={handleToggleGift}
          onToggleHaar={handleToggleHaar}
          onToggleAarti={handleToggleAarti}
          onAddClick={() => setIsAddOpen(true)}
          onExportClick={() => setIsExportOpen(true)}
        />
      ) : (
        <MehmanList
          mehmans={mehmans}
          onToggleGift={handleToggleGift}
          onToggleHaar={handleToggleHaar}
          onToggleAarti={handleToggleAarti}
          onAddClick={() => setIsAddOpen(true)}
          onExportClick={() => setIsExportOpen(true)}
          onEditClick={(m) => setEditingMehman(m)}
          onDeleteClick={(m) => setPendingDelete(m)}
        />
      )}

      {/* Modals */}
      <AddMehmanModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        onAdd={handleAdd}
        existingMehmans={mehmans}
        configTags={currentConfig?.guestTags}
        user={user}
        days={days}
        currentDay={selectedDay}
      />

      <MehmanDetailModal
        isOpen={!!editingMehman}
        onClose={() => setEditingMehman(null)}
        mehman={editingMehman}
        onUpdate={handleUpdate}
        onDelete={handleDelete}
        configTags={currentConfig?.guestTags}
        days={days}
      />

      <ConfirmDialog
        isOpen={!!pendingDelete}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => pendingDelete && handleDelete(pendingDelete.id)}
        title="Delete guest?"
        message={
          pendingDelete
            ? `"${pendingDelete.name}" will be permanently removed for everyone. This cannot be undone.`
            : ''
        }
        confirmText="Delete"
        confirmColor="red"
      />

      <MehmanExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        mehmans={mehmans}
        days={days}
      />
    </div>
  )
}
