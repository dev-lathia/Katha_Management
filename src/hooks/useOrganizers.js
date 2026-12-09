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

const STORAGE_KEY = 'salangpur_organizers'

export const DEFAULT_ORGANIZERS = [
  {
    id: 'org-1',
    name: 'દેવભાઈ પટેલ પરિવાર (મુખ્ય યજમાન)',
    head: 'દેવભાઈ પટેલ',
    role: 'Main Host / મુખ્ય યજમાન',
    roomNumbers: '101, 102',
    memberCount: 6,
    phone: '9825012345',
    notes: 'મુખ્ય યજમાન પરિવાર — કથા પૂજન અને સવારે આરતી સેવા. ગ્રાઉન્ડ ફ્લોર રૂમ.',
  },
  {
    id: 'org-2',
    name: 'હિતેશભાઈ વ્યાસ (કથા મંચ સંયોજક)',
    head: 'હિતેશભાઈ વ્યાસ',
    role: 'Stage & Katha Coordinator',
    roomNumbers: '103',
    memberCount: 3,
    phone: '9898011223',
    notes: 'વ્યાસપીઠ પૂજન, સાઉન્ડ સિસ્ટમ અને સંતો-વક્તાશ્રી સંકલન સમિતિ.',
  },
  {
    id: 'org-3',
    name: 'વિપુલભાઈ શાહ પરિવાર (રસોડા સમિતિ)',
    head: 'વિપુલભાઈ શાહ',
    role: 'Kitchen & Prasad Seva',
    roomNumbers: '104',
    memberCount: 4,
    phone: '9426033445',
    notes: 'રસોડા વ્યવસ્થા, સવાર નાસ્તો અને બપોર-સાંજ મહાપ્રસાદ સંચાલન.',
  },
  {
    id: 'org-4',
    name: 'મહેશભાઈ પટેલ (સ્વાગત & વાહન સમિતિ)',
    head: 'મહેશભાઈ પટેલ',
    role: 'Guest Welcome & Transport',
    roomNumbers: '105',
    memberCount: 4,
    phone: '9712355667',
    notes: 'રેલવે સ્ટેશન/બસ ડેપોથી મહેમાનોનું સ્વાગત અને રૂમ ચાવી ફાળવણી.',
  },
  {
    id: 'org-5',
    name: 'કિરીટભાઈ પંડ્યા (કાર્યાલય & હિસાબ)',
    head: 'કિરીટભાઈ પંડ્યા',
    role: 'Accounts & Logistics',
    roomNumbers: '201',
    memberCount: 3,
    phone: '9879044556',
    notes: 'મહેમાન નોંધણી, કાર્યાલય વ્યવસ્થા અને આયોજન સંકલન.',
  },
]

export function useOrganizers() {
  const [organizers, setOrganizers] = useState(() => {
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

    const sortOrganizersByName = (a, b) =>
      String(a.name || '').localeCompare(String(b.name || ''))

    const cleanup = setupLiveCollectionSync({
      collectionName: 'organizers',
      storageKey: STORAGE_KEY,
      sortFn: sortOrganizersByName,
      pollIntervalMs: 6000,
      onData: (data) => {
        setOrganizers(data)
        setLoading(false)
      },
    })

    return cleanup
  }, [])

  const addOrganizer = async (data) => {
    const newOrg = {
      name: data.name?.trim() || '',
      head: data.head?.trim() || '',
      role: data.role?.trim() || 'Core Organizer',
      roomNumbers: data.roomNumbers?.trim() || '',
      memberCount: Number(data.memberCount) || 1,
      memberNames: data.memberNames?.trim() || '',
      phone: data.phone?.trim() || '',
      notes: data.notes?.trim() || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }

    // Optimistic add
    setOrganizers((prev) => [...prev, { ...newOrg, id: `org-${Date.now()}` }])

    if (!isFirebaseConfigured || !db) {
      const updated = [...organizers, { ...newOrg, id: `org-${Date.now()}` }]
      setOrganizers(updated)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
      return
    }

    await addDoc(collection(db, 'organizers'), newOrg)
    notifySyncChange('organizers')
  }

  const updateOrganizer = async (id, data) => {
    const updatePayload = {
      name: data.name?.trim() || '',
      head: data.head?.trim() || '',
      role: data.role?.trim() || 'Core Organizer',
      roomNumbers: data.roomNumbers?.trim() || '',
      memberCount: Number(data.memberCount) || 1,
      memberNames: data.memberNames?.trim() || '',
      phone: data.phone?.trim() || '',
      notes: data.notes?.trim() || '',
      updatedAt: serverTimestamp(),
    }

    // Optimistic update
    setOrganizers((prev) => prev.map((o) => (o.id === id ? { ...o, ...updatePayload } : o)))

    if (!isFirebaseConfigured || !db) {
      const updated = organizers.map((o) => (o.id === id ? { ...o, ...updatePayload } : o))
      setOrganizers(updated)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
      return
    }

    const ref = doc(db, 'organizers', id)
    await updateDoc(ref, updatePayload)
    notifySyncChange('organizers')
  }

  const deleteOrganizer = async (id) => {
    // Optimistic delete
    setOrganizers((prev) => prev.filter((o) => o.id !== id))

    if (!isFirebaseConfigured || !db) {
      const updated = organizers.filter((o) => o.id !== id)
      setOrganizers(updated)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
      return
    }

    const ref = doc(db, 'organizers', id)
    await deleteDoc(ref)
    notifySyncChange('organizers')
  }

  const seedDummyOrganizers = async () => {
    if (!isFirebaseConfigured || !db) {
      setOrganizers(DEFAULT_ORGANIZERS)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_ORGANIZERS))
      return { success: true, count: DEFAULT_ORGANIZERS.length }
    }

    try {
      for (const org of DEFAULT_ORGANIZERS) {
        const { id, ...orgData } = org
        await addDoc(collection(db, 'organizers'), {
          ...orgData,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      }
      return { success: true, count: DEFAULT_ORGANIZERS.length }
    } catch (err) {
      console.error('Failed to seed organizers:', err)
      return { success: false, error: err.message }
    }
  }

  return {
    organizers,
    loading,
    addOrganizer,
    updateOrganizer,
    deleteOrganizer,
    seedDummyOrganizers,
  }
}
