import { useState, useEffect } from 'react'
import {
  db,
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  isFirebaseConfigured,
} from '../utils/firebase'
import { setupLiveCollectionSync, notifySyncChange } from '../utils/liveSync'
import { INITIAL_GUESTS } from '../utils/mockData'

const STORAGE_KEY = 'salangpur_guests'

export function useGuests() {
  const [guests, setGuests] = useState(() => {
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

    const sortGuestsDesc = (a, b) => {
      const tA = a.createdAt?.seconds ? a.createdAt.seconds * 1000 : (new Date(a.createdAt || 0).getTime())
      const tB = b.createdAt?.seconds ? b.createdAt.seconds * 1000 : (new Date(b.createdAt || 0).getTime())
      return tB - tA
    }

    const cleanup = setupLiveCollectionSync({
      collectionName: 'guests',
      storageKey: STORAGE_KEY,
      sortFn: sortGuestsDesc,
      pollIntervalMs: 5000,
      onData: (data) => {
        setGuests(data)
        setLoading(false)
      },
    })

    return cleanup
  }, [])

  const addGuest = async (guestData) => {
    const currentUserName = localStorage.getItem('salangpur_user_name') || 'Team'
    const newGuest = {
      id: 'guest_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name: guestData.name || '',
      headOfGroup: guestData.headOfGroup || '',
      memberCount: Number(guestData.memberCount) || 1,
      memberNames: guestData.memberNames || '',
      phone: guestData.phone || '',
      arrivalDay: Number(guestData.arrivalDay) || 1,
      departureDay: Number(guestData.departureDay) || 7,
      arrivalTime: guestData.arrivalTime || '',
      departureTime: guestData.departureTime || '',
      familyTag: guestData.familyTag || '',
      notes: guestData.notes || '',
      status: guestData.status || 'confirmed',
      createdBy: guestData.createdBy || currentUserName,
      createdAt: new Date().toISOString(),
    }

    // Optimistic add
    setGuests((prev) => [newGuest, ...prev])

    if (isFirebaseConfigured && db) {
      try {
        const docRef = await addDoc(collection(db, 'guests'), {
          name: guestData.name || '',
          headOfGroup: guestData.headOfGroup || '',
          memberCount: Number(guestData.memberCount) || 1,
          memberNames: guestData.memberNames || '',
          phone: guestData.phone || '',
          arrivalDay: Number(guestData.arrivalDay) || 1,
          departureDay: Number(guestData.departureDay) || 7,
          arrivalTime: guestData.arrivalTime || '',
          departureTime: guestData.departureTime || '',
          familyTag: guestData.familyTag || '',
          notes: guestData.notes || '',
          status: guestData.status || 'confirmed',
          createdBy: guestData.createdBy || currentUserName,
          createdAt: serverTimestamp(),
        })
        newGuest.id = docRef.id
        notifySyncChange('guests')
      } catch (e) {
        console.error('Firebase addGuest error:', e)
      }
    } else {
      setGuests((prev) => {
        const updated = [newGuest, ...prev]
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
        return updated
      })
    }
    return newGuest
  }

  const updateGuest = async (id, updates) => {
    const currentUserName = localStorage.getItem('salangpur_user_name') || 'Team'

    // Optimistic update
    setGuests((prev) =>
      prev.map((g) => (g.id === id ? { ...g, ...updates, updatedBy: currentUserName } : g))
    )

    if (isFirebaseConfigured && db) {
      try {
        await updateDoc(doc(db, 'guests', id), {
          ...updates,
          updatedBy: currentUserName,
        })
        notifySyncChange('guests')
      } catch (e) {
        console.error('Firebase updateGuest error:', e)
      }
    } else {
      setGuests((prev) => {
        const updated = prev.map((g) => (g.id === id ? { ...g, ...updates, updatedBy: currentUserName } : g))
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
        return updated
      })
    }
    return true
  }

  const deleteGuest = async (id) => {
    // Optimistic delete
    setGuests((prev) => prev.filter((g) => g.id !== id))

    if (isFirebaseConfigured && db) {
      try {
        await deleteDoc(doc(db, 'guests', id))
        notifySyncChange('guests')
      } catch (e) {
        console.error('Firebase deleteGuest error:', e)
      }
    } else {
      setGuests((prev) => {
        const updated = prev.filter((g) => g.id !== id)
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
        return updated
      })
    }
    return true
  }

  return { guests, addGuest, updateGuest, deleteGuest, loading }
}
