import { useState, useEffect } from 'react'
import {
  db,
  doc,
  setDoc,
  isFirebaseConfigured,
} from '../utils/firebase'
import { setupLiveDocumentSync, notifySyncChange } from '../utils/liveSync'

import { DEFAULT_WHATSAPP_SLIP_TEMPLATE } from '../utils/whatsappSlip'

const DEFAULT_CONFIG = {
  name: 'શ્રીમદ્ ભાગવત કથા - સાળંગપુરધામ',
  venue: 'SalangpurDham, Gujarat',
  startDate: '2026-11-10',
  totalDays: 7,
  password: 'Rooms',
  roomPassword: 'Rooms',
  mehmanPassword: 'Mehman',
  guestTags: ['VIP', 'Family Relative', 'Samaj Leader', 'Trustee', 'Special Guest'],
  breakfastTime: '07:00 થી 08:00 AM',
  lunchTime: '11:30 થી 12:30 PM',
  dinnerTime: '06:30 થી 07:30 PM',
  coordinatorName: 'કથા કાર્યાલય',
  coordinatorPhone: '9825195907 / 8866345543',
  features: {
    enableWhatsAppSlip: true,
    enableKeyHandover: true,
  },
  whatsappSlipTemplate: DEFAULT_WHATSAPP_SLIP_TEMPLATE,
}

export function useEventConfig() {
  const [config, setConfig] = useState(DEFAULT_CONFIG)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!isFirebaseConfigured || !db) {
      const stored = localStorage.getItem('salangpur_config')
      if (stored) {
        try {
          setConfig(JSON.parse(stored))
        } catch (e) {
          setConfig(DEFAULT_CONFIG)
        }
      } else {
        localStorage.setItem('salangpur_config', JSON.stringify(DEFAULT_CONFIG))
        setConfig(DEFAULT_CONFIG)
      }
      setLoading(false)
      return
    }

    const cleanup = setupLiveDocumentSync({
      docPath: ['config', 'event'],
      storageKey: 'salangpur_config',
      pollIntervalMs: 6000,
      onData: (data) => {
        if (
          !data.whatsappSlipTemplate ||
          data.whatsappSlipTemplate.includes('જય શ્રી કૃષ્ણ') ||
          data.whatsappSlipTemplate.includes('{coordinatorContact}')
        ) {
          data.whatsappSlipTemplate = DEFAULT_WHATSAPP_SLIP_TEMPLATE
        }
        setConfig(data)
        setLoading(false)
      },
    })

    return cleanup
  }, [])

  const updateConfig = async (updates) => {
    const updated = { ...config, ...updates }
    setConfig(updated)
    localStorage.setItem('salangpur_config', JSON.stringify(updated))

    if (isFirebaseConfigured && db) {
      try {
        await setDoc(doc(db, 'config', 'event'), updated, { merge: true })
        notifySyncChange('config')
      } catch (e) {
        console.error('Failed to sync config with Firebase:', e)
      }
    }
  }

  return { config, updateConfig, loading }
}
