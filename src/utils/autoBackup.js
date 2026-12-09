import {
  db,
  collection,
  doc,
  getDocs,
  setDoc,
  writeBatch,
  serverTimestamp,
} from './firebase'

const DB_NAME = 'SalangpurKatha_Backups'
const DB_VERSION = 1
const STORE_NAME = 'snapshots'
const MAX_SNAPSHOTS = 10
const AUTO_BACKUP_INTERVAL_MS = 2 * 60 * 60 * 1000 // 2 hours

// ──────────────────────────────────────────────────────────
// 📦 Native IndexedDB Promise Wrapper
// ──────────────────────────────────────────────────────────
function openBackupDB() {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB not supported in this environment'))
      return
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION)

    request.onupgradeneeded = (event) => {
      const idb = event.target.result
      if (!idb.objectStoreNames.contains(STORE_NAME)) {
        idb.createObjectStore(STORE_NAME, { keyPath: 'id' })
      }
    }

    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

// ──────────────────────────────────────────────────────────
// 📋 Snapshot CRUD Operations
// ──────────────────────────────────────────────────────────
export async function getAllSnapshots() {
  try {
    const idb = await openBackupDB()
    return new Promise((resolve, reject) => {
      const tx = idb.transaction(STORE_NAME, 'readonly')
      const store = tx.objectStore(STORE_NAME)
      const request = store.getAll()

      request.onsuccess = () => {
        const list = request.result || []
        // Sort newest first
        list.sort((a, b) => (b.id || 0) - (a.id || 0))
        resolve(list)
      }
      request.onerror = () => reject(request.error)
    })
  } catch (err) {
    console.warn('[AutoBackup] Failed to read snapshots from IndexedDB:', err)
    return []
  }
}

export async function saveSnapshot(snapshotData) {
  try {
    const idb = await openBackupDB()
    await new Promise((resolve, reject) => {
      const tx = idb.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      const request = store.put(snapshotData)

      request.onsuccess = () => resolve(true)
      request.onerror = () => reject(request.error)
    })

    // Prune older snapshots if exceeding MAX_SNAPSHOTS
    await pruneOldSnapshots()
    return true
  } catch (err) {
    console.error('[AutoBackup] Failed to save snapshot:', err)
    return false
  }
}

export async function deleteSnapshotById(id) {
  try {
    const idb = await openBackupDB()
    return new Promise((resolve, reject) => {
      const tx = idb.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      const request = store.delete(id)

      request.onsuccess = () => resolve(true)
      request.onerror = () => reject(request.error)
    })
  } catch (err) {
    console.error('[AutoBackup] Failed to delete snapshot:', err)
    return false
  }
}

export async function pruneOldSnapshots(keepCount = MAX_SNAPSHOTS) {
  try {
    const all = await getAllSnapshots()
    if (all.length <= keepCount) return

    const toDelete = all.slice(keepCount)
    const idb = await openBackupDB()
    const tx = idb.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)

    toDelete.forEach((item) => {
      store.delete(item.id)
    })
  } catch (err) {
    console.warn('[AutoBackup] Pruning skipped:', err)
  }
}

// ──────────────────────────────────────────────────────────
// 🛠️ Payload Builder
// ──────────────────────────────────────────────────────────
export function buildBackupPayload({
  config = null,
  rooms = [],
  guests = [],
  allocations = [],
  mehmans = [],
  organizers = [],
  source = 'auto',
}) {
  const now = new Date()
  const dateFormatted = now.toLocaleDateString('en-IN', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

  const payload = {
    version: 2,
    exportedAt: now.toISOString(),
    config: config || {},
    rooms: rooms || [],
    guests: guests || [],
    allocations: allocations || [],
    mehman: mehmans || [],
    organizers: organizers || [],
  }

  const jsonStr = JSON.stringify(payload)
  const sizeBytes = new Blob([jsonStr]).size

  return {
    id: now.getTime(),
    isoDate: now.toISOString(),
    dateFormatted,
    source, // 'auto' | 'manual'
    sizeKb: Math.round(sizeBytes / 1024),
    counts: {
      rooms: rooms.length,
      guests: guests.length,
      allocations: allocations.length,
      mehman: mehmans.length,
      organizers: organizers.length,
    },
    payload,
  }
}

// ──────────────────────────────────────────────────────────
// 🔄 Auto-Snapshot Trigger (Called on app load / data changes)
// ──────────────────────────────────────────────────────────
export async function checkAndPerformAutoSnapshot(data) {
  const { rooms = [], guests = [], allocations = [], mehmans = [] } = data

  // Don't auto-backup an empty database
  const totalRecords = rooms.length + guests.length + allocations.length + mehmans.length
  if (totalRecords === 0) return false

  const lastBackupTime = Number(localStorage.getItem('salangpur_last_auto_backup_time') || 0)
  const now = Date.now()

  // Only take auto-snapshot if interval has passed
  if (now - lastBackupTime < AUTO_BACKUP_INTERVAL_MS) {
    return false
  }

  try {
    const snapshot = buildBackupPayload({ ...data, source: 'auto' })
    const success = await saveSnapshot(snapshot)

    if (success) {
      localStorage.setItem('salangpur_last_auto_backup_time', now.toString())
      localStorage.setItem(
        'salangpur_last_backup_meta',
        JSON.stringify({
          id: snapshot.id,
          dateFormatted: snapshot.dateFormatted,
          counts: snapshot.counts,
          sizeKb: snapshot.sizeKb,
        })
      )
      console.log(
        `[AutoBackup] Created auto-snapshot: ${snapshot.dateFormatted} (${totalRecords} total records, ${snapshot.sizeKb} KB)`
      )
      return true
    }
  } catch (err) {
    console.warn('[AutoBackup] Auto-snapshot error:', err)
  }

  return false
}

// ──────────────────────────────────────────────────────────
// 📸 Manual Snapshot Trigger
// ──────────────────────────────────────────────────────────
export async function createManualSnapshot(data) {
  const snapshot = buildBackupPayload({ ...data, source: 'manual' })
  const success = await saveSnapshot(snapshot)
  if (success) {
    localStorage.setItem('salangpur_last_auto_backup_time', Date.now().toString())
    localStorage.setItem(
      'salangpur_last_backup_meta',
      JSON.stringify({
        id: snapshot.id,
        dateFormatted: snapshot.dateFormatted,
        counts: snapshot.counts,
        sizeKb: snapshot.sizeKb,
      })
    )
  }
  return snapshot
}

// ──────────────────────────────────────────────────────────
// 💾 Download Helper (Saves JSON to device storage)
// ──────────────────────────────────────────────────────────
export function downloadSnapshotFile(snapshotOrPayload) {
  const payload = snapshotOrPayload.payload || snapshotOrPayload
  const dateStr = (snapshotOrPayload.isoDate || new Date().toISOString())
    .split('T')[0]
  const filename = `salangpur-backup-${dateStr}-${Date.now().toString().slice(-4)}.json`

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

// ──────────────────────────────────────────────────────────
// 🚀 Complete Database Restore Engine (Chunked for Firestore limits)
// ──────────────────────────────────────────────────────────
async function commitBatchChunk(items, writeItemFn) {
  const CHUNK_SIZE = 250 // Firestore limit is 500 ops per batch
  for (let i = 0; i < items.length; i += CHUNK_SIZE) {
    const chunk = items.slice(i, i + CHUNK_SIZE)
    const batch = writeBatch(db)
    chunk.forEach((item) => writeItemFn(batch, item))
    await batch.commit()
  }
}

export async function restoreDatabaseFromSnapshot(rawPayload, onProgress = () => {}) {
  const payload = rawPayload.payload || rawPayload

  if (!payload || typeof payload !== 'object') {
    throw new Error('Invalid backup file format: Payload is empty')
  }

  const {
    config,
    rooms = [],
    guests = [],
    allocations = [],
    mehman = [],
    mehmans = [],
    organizers = [],
  } = payload

  const mehmanList = mehman.length > 0 ? mehman : mehmans

  onProgress('Restoring event configuration...')
  if (config && Object.keys(config).length > 0) {
    await setDoc(doc(db, 'config', 'event'), config, { merge: true })
  }

  // 1. Rooms
  onProgress(`Restoring ${rooms.length} rooms...`)
  if (rooms.length > 0) {
    await commitBatchChunk(rooms, (batch, room) => {
      const { id, ...roomData } = room
      const ref = id ? doc(db, 'rooms', id) : doc(collection(db, 'rooms'))
      batch.set(ref, { ...roomData, updatedAt: serverTimestamp() }, { merge: true })
    })
  }

  // 2. Room Guests
  onProgress(`Restoring ${guests.length} room guests...`)
  if (guests.length > 0) {
    await commitBatchChunk(guests, (batch, guest) => {
      const { id, ...guestData } = guest
      const ref = id ? doc(db, 'guests', id) : doc(collection(db, 'guests'))
      batch.set(ref, { ...guestData, updatedAt: serverTimestamp() }, { merge: true })
    })
  }

  // 3. Allocations
  onProgress(`Restoring ${allocations.length} allocations...`)
  if (allocations.length > 0) {
    await commitBatchChunk(allocations, (batch, alloc) => {
      const { id, ...allocData } = alloc
      const ref = id ? doc(db, 'allocations', id) : doc(collection(db, 'allocations'))
      batch.set(ref, { ...allocData, updatedAt: serverTimestamp() }, { merge: true })
    })
  }

  // 4. Katha Mehman Honored Guests
  onProgress(`Restoring ${mehmanList.length} Katha Mehman guests...`)
  if (mehmanList.length > 0) {
    await commitBatchChunk(mehmanList, (batch, m) => {
      const { id, ...mehmanData } = m
      const ref = id ? doc(db, 'mehman', id) : doc(collection(db, 'mehman'))
      batch.set(ref, { ...mehmanData, updatedAt: serverTimestamp() }, { merge: true })
    })
  }

  // 5. Organizers
  if (organizers.length > 0) {
    onProgress(`Restoring ${organizers.length} organizers...`)
    await commitBatchChunk(organizers, (batch, org) => {
      const { id, ...orgData } = org
      const ref = id ? doc(db, 'organizers', id) : doc(collection(db, 'organizers'))
      batch.set(ref, { ...orgData, updatedAt: serverTimestamp() }, { merge: true })
    })
  }

  onProgress('Restore complete!')
  return {
    success: true,
    counts: {
      rooms: rooms.length,
      guests: guests.length,
      allocations: allocations.length,
      mehman: mehmanList.length,
      organizers: organizers.length,
    },
  }
}
