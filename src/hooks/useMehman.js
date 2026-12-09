import { useState, useEffect } from 'react'
import {
  db,
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  writeBatch,
  isFirebaseConfigured,
} from '../utils/firebase'
import { setupLiveCollectionSync, notifySyncChange } from '../utils/liveSync'
import { SAMPLE_MEHMAN_DATA } from '../utils/dummyMehman'

const STORAGE_KEY = 'salangpur_mehman'

// Entry time in ms. Handles Firestore Timestamps, their cached JSON form and ISO strings.
// A brand-new entry whose server time is not back yet counts as "now", so it stays at the top
// (this is what used to make the list jump around right after adding a guest).
function entryTimeMs(createdAt) {
  if (!createdAt) return Number.MAX_SAFE_INTEGER
  if (typeof createdAt.toMillis === 'function') return createdAt.toMillis()
  if (typeof createdAt.seconds === 'number') {
    return createdAt.seconds * 1000 + Math.floor((createdAt.nanoseconds || 0) / 1e6)
  }
  const t = new Date(createdAt).getTime()
  return Number.isNaN(t) ? Number.MAX_SAFE_INTEGER : t
}

// Guests are listed newest first: the latest entry is always at the top.
// All lists, the Stage Desk and every export (PDF / Excel / CSV / WhatsApp) use this order.
// Completion flags → when / by-whom fields recorded for the Complete Guest Report
const COMPLETION_STAMPS = [
  ['isGiftCompleted', 'giftCompletedAt', 'giftCompletedBy'],
  ['isHaarCompleted', 'haarCompletedAt', 'haarCompletedBy'],
  ['isAartiCompleted', 'aartiCompletedAt', 'aartiCompletedBy'],
]

export function sortMehmanByEntryOrder(a, b) {
  const diff = entryTimeMs(b.createdAt) - entryTimeMs(a.createdAt)
  if (diff !== 0) return diff
  return String(b.id).localeCompare(String(a.id))
}

export function useMehman() {
  const [mehmans, setMehmans] = useState(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed)) return [...parsed].sort(sortMehmanByEntryOrder)
      }
    } catch {}
    return []
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!isFirebaseConfigured || !db) {
      setLoading(false)
      return
    }

    const cleanup = setupLiveCollectionSync({
      collectionName: 'mehman',
      storageKey: STORAGE_KEY,
      sortFn: sortMehmanByEntryOrder,
      pollIntervalMs: 5000,
      onData: (data) => {
        setMehmans(data)
        setLoading(false)
      },
    })

    return cleanup
  }, [])

  // Sync state to local storage when offline or testing
  const saveLocal = (newList) => {
    setMehmans(newList)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newList))
    } catch (e) {}
  }

  // Add new guest/family
  const addMehman = async (entry) => {
    const hasBhet =
      entry.hasBhet !== undefined
        ? !!entry.hasBhet
        : (parseInt(entry.giftUnits, 10) || 0) > 0
    const giftUnits = hasBhet ? Math.max(1, parseInt(entry.giftUnits, 10) || 1) : 0
    const peopleCount = Math.max(1, parseInt(entry.peopleCount, 10) || 1)

    const newEntry = {
      name: (entry.name || '').trim(),
      phone: (entry.phone || '').trim(),
      cityOrVillage: (entry.cityOrVillage || '').trim(),
      reference: (entry.reference || '').trim(),
      dayNum: parseInt(entry.dayNum, 10) || 1,
      peopleCount,
      hasBhet,
      giftUnits,
      additionalNames: hasBhet ? (entry.additionalNames || '').trim() : '',
      giftsGivenCount: hasBhet
        ? entry.isGiftCompleted
          ? giftUnits
          : parseInt(entry.giftsGivenCount, 10) || 0
        : 0,
      isGiftCompleted: hasBhet ? !!entry.isGiftCompleted : false,
      hasHaar: entry.hasHaar !== undefined ? !!entry.hasHaar : true,
      isHaarCompleted: !!entry.isHaarCompleted,
      isAnnounced: !!entry.isAnnounced,
      hasAarti: !!entry.hasAarti,
      isAartiCompleted: !!entry.isAartiCompleted,
      tags: Array.isArray(entry.tags) ? entry.tags : [],
      notes: (entry.notes || '').trim(),
      createdBy: entry.createdBy || 'Reception Team',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }

    // Anything already marked done at registration is stamped with the entry time
    const nowIso = newEntry.createdAt
    const stampedFields = []
    COMPLETION_STAMPS.forEach(([flag, atField, byField]) => {
      if (newEntry[flag]) {
        newEntry[atField] = nowIso
        newEntry[byField] = newEntry.createdBy
        stampedFields.push(atField)
      }
    })

    if (isFirebaseConfigured && db) {
      try {
        const serverStamps = Object.fromEntries(stampedFields.map((f) => [f, serverTimestamp()]))
        const docRef = await addDoc(collection(db, 'mehman'), {
          ...newEntry,
          ...serverStamps,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
        notifySyncChange('mehman')
        return { success: true, id: docRef.id }
      } catch (err) {
        console.error('Failed to add mehman to Firebase:', err)
      }
    }

    // Local fallback
    const id = 'mehman_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5)
    const localItem = { id, ...newEntry }
    saveLocal([localItem, ...mehmans])
    notifySyncChange('mehman')
    return { success: true, id }
  }

  // Update existing guest
  // `updates._actor` (optional) = name of the logged-in user making the change
  const updateMehman = async (id, rawUpdates) => {
    const { _actor: actor, ...updates } = rawUpdates || {}
    const target = mehmans.find((m) => m.id === id)
    const cleanUpdates = {
      ...updates,
      updatedAt: new Date().toISOString(),
    }
    if (actor) cleanUpdates.updatedBy = actor

    if (updates.hasBhet !== undefined) {
      cleanUpdates.hasBhet = !!updates.hasBhet
      if (!cleanUpdates.hasBhet) {
        cleanUpdates.giftUnits = 0
        cleanUpdates.giftsGivenCount = 0
        cleanUpdates.isGiftCompleted = false
        cleanUpdates.additionalNames = ''
      }
    }

    if (
      cleanUpdates.hasBhet !== false &&
      (updates.giftUnits !== undefined || updates.giftsGivenCount !== undefined)
    ) {
      const units =
        updates.giftUnits !== undefined
          ? Math.max(0, parseInt(updates.giftUnits, 10) || 0)
          : undefined
      if (units !== undefined) cleanUpdates.giftUnits = units

      if (cleanUpdates.isGiftCompleted !== undefined) {
        if (cleanUpdates.isGiftCompleted) {
          cleanUpdates.giftsGivenCount = units !== undefined ? units : cleanUpdates.giftsGivenCount || 1
        }
      }
    }

    if (updates.peopleCount !== undefined) {
      cleanUpdates.peopleCount = Math.max(1, parseInt(updates.peopleCount, 10) || 1)
    }

    if (updates.dayNum !== undefined) {
      cleanUpdates.dayNum = parseInt(updates.dayNum, 10) || 1
    }

    if (updates.hasHaar !== undefined) {
      cleanUpdates.hasHaar = !!updates.hasHaar
    }

    if (updates.isHaarCompleted !== undefined) {
      cleanUpdates.isHaarCompleted = !!updates.isHaarCompleted
    }

    if (updates.hasAarti !== undefined) {
      cleanUpdates.hasAarti = !!updates.hasAarti
    }

    if (updates.isAartiCompleted !== undefined) {
      cleanUpdates.isAartiCompleted = !!updates.isAartiCompleted
    }

    // Record when (and by whom) Bhet / Haar / Aarti was marked done; clear it if un-marked
    const serverStamps = {}
    COMPLETION_STAMPS.forEach(([flag, atField, byField]) => {
      if (cleanUpdates[flag] === undefined) return
      const wasDone = !!target?.[flag]
      const isDone = !!cleanUpdates[flag]
      if (isDone && !wasDone) {
        cleanUpdates[atField] = new Date().toISOString()
        cleanUpdates[byField] = actor || 'Team'
        serverStamps[atField] = serverTimestamp()
      } else if (!isDone && wasDone) {
        cleanUpdates[atField] = null
        cleanUpdates[byField] = null
      }
    })

    // Optimistic local update for instantaneous UI feedback
    setMehmans((prev) => prev.map((m) => (m.id === id ? { ...m, ...cleanUpdates } : m)))

    if (isFirebaseConfigured && db) {
      try {
        await updateDoc(doc(db, 'mehman', id), {
          ...cleanUpdates,
          ...serverStamps,
          updatedAt: serverTimestamp(),
        })
        notifySyncChange('mehman')
        return { success: true }
      } catch (err) {
        console.error('Failed to update mehman in Firebase:', err)
      }
    }

    // Local fallback
    const updated = mehmans.map((m) => (m.id === id ? { ...m, ...cleanUpdates } : m))
    saveLocal(updated)
    notifySyncChange('mehman')
    return { success: true }
  }

  // Delete guest
  const deleteMehman = async (id) => {
    // Optimistic delete
    setMehmans((prev) => prev.filter((m) => m.id !== id))

    if (isFirebaseConfigured && db) {
      try {
        await deleteDoc(doc(db, 'mehman', id))
        notifySyncChange('mehman')
        return { success: true }
      } catch (err) {
        console.error('Failed to delete mehman from Firebase:', err)
      }
    }

    const updated = mehmans.filter((m) => m.id !== id)
    saveLocal(updated)
    notifySyncChange('mehman')
    return { success: true }
  }

  // 1-Tap Toggle Bhet completion (Stage feature)
  const toggleGiftStatus = async (id, actor) => {
    const target = mehmans.find((m) => m.id === id)
    if (!target) return
    const hasBhet =
      target.hasBhet !== undefined
        ? !!target.hasBhet
        : (parseInt(target.giftUnits, 10) || 0) > 0
    if (!hasBhet) return

    const newCompleted = !target.isGiftCompleted
    const units = Math.max(1, parseInt(target.giftUnits, 10) || 1)
    const newCount = newCompleted ? units : 0

    return updateMehman(id, {
      isGiftCompleted: newCompleted,
      giftsGivenCount: newCount,
      _actor: actor,
    })
  }

  // 1-Tap Toggle Haar completion (Included for all guests by default)
  const toggleHaarStatus = async (id, actor) => {
    const target = mehmans.find((m) => m.id === id)
    if (!target) return

    return updateMehman(id, {
      isHaarCompleted: !target.isHaarCompleted,
      _actor: actor,
    })
  }

  // 1-Tap Toggle Stage Announcement
  const toggleAnnounceStatus = async (id) => {
    const target = mehmans.find((m) => m.id === id)
    if (!target) return

    return updateMehman(id, {
      isAnnounced: !target.isAnnounced,
    })
  }

  // 1-Tap Toggle Aarti Call / Done
  const toggleAartiStatus = async (id, actor) => {
    const target = mehmans.find((m) => m.id === id)
    if (!target) return

    return updateMehman(id, {
      isAartiCompleted: !target.isAartiCompleted,
      _actor: actor,
    })
  }

  // Seed sample dummy data
  const seedSampleData = async () => {
    if (isFirebaseConfigured && db) {
      try {
        const batch = writeBatch(db)
        SAMPLE_MEHMAN_DATA.forEach((item) => {
          const newDoc = doc(collection(db, 'mehman'))
          batch.set(newDoc, {
            ...item,
            giftsGivenCount: item.isGiftCompleted ? item.giftUnits : 0,
            createdBy: 'Demo Seeder',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        })
        await batch.commit()
        return { success: true, count: SAMPLE_MEHMAN_DATA.length }
      } catch (err) {
        console.error('Batch seed failed:', err)
      }
    }

    // Local fallback
    const localItems = SAMPLE_MEHMAN_DATA.map((item, idx) => ({
      id: 'demo_' + idx + '_' + Date.now(),
      ...item,
      giftsGivenCount: item.isGiftCompleted ? item.giftUnits : 0,
      createdBy: 'Demo Seeder',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }))
    saveLocal([...localItems, ...mehmans])
    return { success: true, count: localItems.length }
  }

  return {
    mehmans,
    loading,
    addMehman,
    updateMehman,
    deleteMehman,
    toggleGiftStatus,
    toggleHaarStatus,
    toggleAnnounceStatus,
    toggleAartiStatus,
    seedSampleData,
  }
}
