import { useState, useEffect } from 'react'
import {
  db,
  collection,
  addDoc,
  deleteDoc,
  doc,
  query,
  where,
  getDocs,
  writeBatch,
  serverTimestamp,
  isFirebaseConfigured,
} from '../utils/firebase'
import { setupLiveCollectionSync, notifySyncChange } from '../utils/liveSync'
import { INITIAL_ALLOCATIONS } from '../utils/mockData'

const STORAGE_KEY = 'salangpur_allocations'

export function useAllocations() {
  const [allocations, setAllocations] = useState(() => {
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

    const sortAllocationsDesc = (a, b) => {
      const tA = a.createdAt?.seconds ? a.createdAt.seconds * 1000 : (new Date(a.createdAt || 0).getTime())
      const tB = b.createdAt?.seconds ? b.createdAt.seconds * 1000 : (new Date(b.createdAt || 0).getTime())
      return tB - tA
    }

    const cleanup = setupLiveCollectionSync({
      collectionName: 'allocations',
      storageKey: STORAGE_KEY,
      sortFn: sortAllocationsDesc,
      pollIntervalMs: 5000,
      onData: (data) => {
        setAllocations(data)
        setLoading(false)
      },
    })

    return cleanup
  }, [])

  /**
   * allocateGuest — Allocate guest to room with explicit member count, split label, and extra beds
   */
  const allocateGuest = async (
    guestId,
    roomId,
    fromDay,
    toDay,
    memberCount = null,
    splitLabel = '',
    extraBeds = 0
  ) => {
    const count = memberCount !== null ? Number(memberCount) : null
    const numExtraBeds = Number(extraBeds) || 0

    const newAlloc = {
      id: `alloc-${Date.now()}`,
      guestId,
      roomId,
      fromDay: Number(fromDay),
      toDay: Number(toDay),
      memberCount: count,
      splitLabel: splitLabel ? String(splitLabel).trim() : '',
      extraBeds: numExtraBeds,
      createdAt: new Date().toISOString(),
    }

    // Optimistic allocate
    setAllocations((prev) => [newAlloc, ...prev])

    if (isFirebaseConfigured && db) {
      try {
        const payload = {
          guestId,
          roomId,
          fromDay: Number(fromDay),
          toDay: Number(toDay),
          createdAt: serverTimestamp(),
        }
        if (count !== null) payload.memberCount = count
        if (splitLabel) payload.splitLabel = String(splitLabel).trim()
        if (numExtraBeds > 0) payload.extraBeds = numExtraBeds

        const docRef = await addDoc(collection(db, 'allocations'), payload)
        newAlloc.id = docRef.id
        notifySyncChange('allocations')
      } catch (e) {
        console.error('Firebase allocateGuest error:', e)
      }
    } else {
      setAllocations((prev) => {
        const updated = [newAlloc, ...prev]
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
        return updated
      })
    }
    return newAlloc
  }

  const deallocateGuest = async (allocationId) => {
    // Optimistic deallocate
    setAllocations((prev) => prev.filter((a) => a.id !== allocationId))

    if (isFirebaseConfigured && db) {
      try {
        await deleteDoc(doc(db, 'allocations', allocationId))
        notifySyncChange('allocations')
      } catch (e) {
        console.error('Firebase deallocateGuest error:', e)
      }
    } else {
      setAllocations((prev) => {
        const updated = prev.filter((a) => a.id !== allocationId)
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
        return updated
      })
    }
  }

  /**
   * deallocateAllGuestRooms — Frees ALL rooms that this family occupies across all floors
   */
  const deallocateAllGuestRooms = async (guestId) => {
    // Optimistic deallocate all
    setAllocations((prev) => prev.filter((a) => a.guestId !== guestId))

    if (isFirebaseConfigured && db) {
      try {
        const q = query(collection(db, 'allocations'), where('guestId', '==', guestId))
        const snapshot = await getDocs(q)
        if (!snapshot.empty) {
          const batch = writeBatch(db)
          snapshot.docs.forEach((docSnap) => {
            batch.delete(docSnap.ref)
          })
          await batch.commit()
          notifySyncChange('allocations')
        }
      } catch (e) {
        console.error('Firebase deallocateAllGuestRooms error:', e)
      }
    } else {
      setAllocations((prev) => {
        const updated = prev.filter((a) => a.guestId !== guestId)
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
        return updated
      })
    }
  }

  /**
   * updateAllocationsStayDates — Keeps all allocated rooms in sync when arrival/departure changes
   */
  const updateAllocationsStayDates = async (guestId, arrivalDay, departureDay) => {
    // Optimistic update stay dates
    setAllocations((prev) =>
      prev.map((a) =>
        a.guestId === guestId
          ? { ...a, fromDay: Number(arrivalDay), toDay: Number(departureDay) }
          : a
      )
    )

    if (isFirebaseConfigured && db) {
      try {
        const q = query(collection(db, 'allocations'), where('guestId', '==', guestId))
        const snapshot = await getDocs(q)
        if (!snapshot.empty) {
          const batch = writeBatch(db)
          snapshot.docs.forEach((docSnap) => {
            batch.update(docSnap.ref, {
              fromDay: Number(arrivalDay),
              toDay: Number(departureDay),
            })
          })
          await batch.commit()
          notifySyncChange('allocations')
        }
      } catch (e) {
        console.error('Firebase updateAllocationsStayDates error:', e)
      }
    } else {
      setAllocations((prev) => {
        const updated = prev.map((a) =>
          a.guestId === guestId
            ? { ...a, fromDay: Number(arrivalDay), toDay: Number(departureDay) }
            : a
        )
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
        return updated
      })
    }
  }

  return {
    allocations,
    allocateGuest,
    deallocateGuest,
    deallocateAllGuestRooms,
    updateAllocationsStayDates,
    loading,
  }
}
