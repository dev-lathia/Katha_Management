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
import { INITIAL_ROOMS } from '../utils/mockData'

const STORAGE_KEY = 'salangpur_rooms'

export function useRooms() {
  const [rooms, setRooms] = useState(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed)) return parsed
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

    const sortRoomsByNumber = (a, b) => {
      const numA = parseInt(a.number, 10) || 0
      const numB = parseInt(b.number, 10) || 0
      if (numA !== numB) return numA - numB
      return String(a.number).localeCompare(String(b.number), undefined, { numeric: true })
    }

    const cleanup = setupLiveCollectionSync({
      collectionName: 'rooms',
      storageKey: STORAGE_KEY,
      sortFn: sortRoomsByNumber,
      pollIntervalMs: 5000,
      onData: (data) => {
        setRooms(data)
        setLoading(false)
      },
    })

    return cleanup
  }, [])

  const addRoom = async (roomData) => {
    const newRoom = {
      id: 'room_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      number: roomData.number || '',
      capacity: Number(roomData.capacity) || 5,
      floor: roomData.floor || '',
      notes: roomData.notes || '',
      // Event day from which this room counts (rooms added mid-event don't count on earlier days)
      ...(Number(roomData.fromDay) >= 1 ? { fromDay: Number(roomData.fromDay) } : {}),
      createdAt: new Date().toISOString(),
    }

    // Optimistic add
    setRooms((prev) => {
      const updated = [...prev, newRoom].sort((a, b) => {
        const numA = parseInt(a.number, 10) || 0
        const numB = parseInt(b.number, 10) || 0
        if (numA !== numB) return numA - numB
        return String(a.number).localeCompare(String(b.number), undefined, { numeric: true })
      })
      return updated
    })

    if (isFirebaseConfigured && db) {
      try {
        const docRef = await addDoc(collection(db, 'rooms'), {
          number: roomData.number || '',
          capacity: Number(roomData.capacity) || 5,
          floor: roomData.floor || '',
          notes: roomData.notes || '',
          ...(Number(roomData.fromDay) >= 1 ? { fromDay: Number(roomData.fromDay) } : {}),
          createdAt: serverTimestamp(),
        })
        newRoom.id = docRef.id
        notifySyncChange('rooms')
      } catch (e) {
        console.error('Firebase addRoom error:', e)
      }
    } else {
      setRooms((prev) => {
        const updated = [...prev, newRoom].sort((a, b) =>
          String(a.number).localeCompare(String(b.number), undefined, { numeric: true })
        )
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
        return updated
      })
    }
  }

  const updateRoom = async (id, updates) => {
    // Optimistic update
    setRooms((prev) => prev.map((r) => (r.id === id ? { ...r, ...updates } : r)))

    if (isFirebaseConfigured && db) {
      try {
        await updateDoc(doc(db, 'rooms', id), updates)
        notifySyncChange('rooms')
      } catch (e) {
        console.error('Firebase updateRoom error:', e)
      }
    } else {
      setRooms((prev) => {
        const updated = prev.map((r) => (r.id === id ? { ...r, ...updates } : r))
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
        return updated
      })
    }
  }

  const deleteRoom = async (id) => {
    // Optimistic delete
    setRooms((prev) => prev.filter((r) => r.id !== id))

    if (isFirebaseConfigured && db) {
      try {
        await deleteDoc(doc(db, 'rooms', id))
        notifySyncChange('rooms')
      } catch (e) {
        console.error('Firebase deleteRoom error:', e)
      }
    } else {
      setRooms((prev) => {
        const updated = prev.filter((r) => r.id !== id)
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
        return updated
      })
    }
  }

  const bulkAddRooms = async (roomsArray) => {
    if (isFirebaseConfigured && db) {
      try {
        const batch = writeBatch(db)
        roomsArray.forEach((roomData) => {
          const ref = doc(collection(db, 'rooms'))
          batch.set(ref, {
            number: String(roomData.number),
            capacity: Number(roomData.capacity) || 5,
            floor: roomData.floor || '',
            notes: roomData.notes || '',
            createdAt: serverTimestamp(),
          })
        })
        await batch.commit()
        notifySyncChange('rooms')
      } catch (e) {
        console.error('Firebase bulkAdd error:', e)
      }
    } else {
      setRooms((prev) => {
        const newRooms = roomsArray.map((r, i) => ({
          id: 'room_' + Date.now().toString(36) + i,
          number: String(r.number),
          capacity: Number(r.capacity) || 5,
          floor: r.floor || '',
          notes: r.notes || '',
          createdAt: new Date().toISOString(),
        }))
        const updated = [...prev, ...newRooms].sort((a, b) =>
          String(a.number).localeCompare(String(b.number), undefined, { numeric: true })
        )
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
        return updated
      })
    }
  }

  return { rooms, addRoom, updateRoom, deleteRoom, bulkAddRooms, loading }
}
