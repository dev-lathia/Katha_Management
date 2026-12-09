import {
  db,
  collection,
  doc,
  getDocs,
  getDocsFromServer,
  getDoc,
  getDocFromServer,
  onSnapshot,
  isFirebaseConfigured,
} from './firebase'

// Global BroadcastChannel for instant cross-tab sync without roundtrips
let globalBroadcastChannel = null
try {
  if (typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined') {
    globalBroadcastChannel = new BroadcastChannel('salangpur_live_sync')
  }
} catch (e) {
  // BroadcastChannel unavailable in this environment
}

/**
 * Check if the user currently has focus inside an editable form control.
 * Used to avoid triggering background React state updates / re-renders while typing,
 * which can disrupt mobile virtual keyboards or reset controlled form states.
 */
function isInputFocused() {
  if (typeof document === 'undefined') return false
  const active = document.activeElement
  if (!active) return false
  const tag = active.tagName?.toUpperCase()
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    active.isContentEditable === true
  )
}

/**
 * Notify other open tabs/windows that a collection was updated locally.
 * @param {string} type - e.g. 'mehman', 'rooms', 'guests', 'allocations', 'config'
 */
export function notifySyncChange(type) {
  try {
    if (globalBroadcastChannel) {
      globalBroadcastChannel.postMessage({ type, timestamp: Date.now() })
    }
  } catch (e) {}
}

/**
 * Setup high-reliability real-time sync with:
 * 1. Primary real-time Firestore onSnapshot with automatic reconnect on errors
 * 2. Silent background auto-polling every 5 seconds (bypassing stale caches)
 * 3. Instant sync on tab visibilitychange or online reconnect
 * 4. Keyboard-safe buffering: defers UI updates while user is typing in any input/textarea
 * 5. Zero view-blinking: only triggers React state updates if data actually changed
 *
 * @param {Object} options
 * @param {string} options.collectionName - Name of Firestore collection ('mehman', 'rooms', etc.)
 * @param {string} options.storageKey - LocalStorage key for offline cache
 * @param {Function} options.onData - Callback when new data arrives
 * @param {Function} [options.sortFn] - In-memory sort comparator
 * @param {number} [options.pollIntervalMs=5000] - Silent polling interval in ms (default: 5000)
 * @returns {Function} cleanup - Function to unmount and clear listeners
 */
export function setupLiveCollectionSync({
  collectionName,
  storageKey,
  onData,
  sortFn = null,
  pollIntervalMs = 5000,
}) {
  let isSubscribed = true
  let unsubscribeSnapshot = null
  let pollTimer = null
  let reconnectTimer = null
  let flushTimer = null
  let isPollingBusy = false
  let lastDataHash = ''
  let pendingRawDocs = null

  const processAndNotify = (rawDocs) => {
    if (!isSubscribed) return
    const docs = rawDocs.map((d) => ({ id: d.id, ...d.data() }))
    if (sortFn) docs.sort(sortFn)

    // Compare signature with last known data to prevent unnecessary React re-renders & blinks
    const hash = JSON.stringify(docs)
    if (hash === lastDataHash) {
      pendingRawDocs = null
      return
    }

    // If user is actively typing in an input/textarea, buffer update until blur
    // so React state updates never drop mobile keyboard focus
    if (isInputFocused()) {
      pendingRawDocs = rawDocs
      return
    }

    pendingRawDocs = null
    lastDataHash = hash

    onData(docs)
    if (storageKey) {
      try {
        localStorage.setItem(storageKey, hash)
      } catch (e) {}
    }
  }

  // 1. Silent Background Poller (bypasses cache using getDocsFromServer)
  const performSilentSync = async () => {
    if (!isSubscribed || !isFirebaseConfigured || !db || isPollingBusy || isInputFocused()) return
    isPollingBusy = true
    try {
      const colRef = collection(db, collectionName)
      let snap
      try {
        // Force fresh fetch directly from server
        snap = await getDocsFromServer(colRef)
      } catch (serverErr) {
        // Fallback to cached getDocs if network has a transient glitch
        snap = await getDocs(colRef)
      }

      if (isSubscribed && snap) {
        processAndNotify(snap.docs)
      }
    } catch (err) {
      // Silently catch and ignore polling errors so the UI never blinks or shows errors
    } finally {
      isPollingBusy = false
    }
  }

  // 2. Primary Realtime onSnapshot Listener with resilient auto-reconnect
  const startSnapshotListener = () => {
    if (!isSubscribed || !isFirebaseConfigured || !db) return

    try {
      const colRef = collection(db, collectionName)
      unsubscribeSnapshot = onSnapshot(
        colRef,
        { includeMetadataChanges: false },
        (snapshot) => {
          if (!isSubscribed) return
          processAndNotify(snapshot.docs)
        },
        (error) => {
          console.warn(`[LiveSync] onSnapshot for "${collectionName}" connection dropped:`, error?.message || error)
          // Reconnect automatically after 3 seconds
          if (isSubscribed) {
            clearTimeout(reconnectTimer)
            reconnectTimer = setTimeout(() => {
              if (isSubscribed) {
                if (unsubscribeSnapshot) {
                  try { unsubscribeSnapshot() } catch {}
                  unsubscribeSnapshot = null
                }
                startSnapshotListener()
                performSilentSync()
              }
            }, 3000)
          }
        }
      )
    } catch (e) {
      console.warn(`[LiveSync] Setup failed for "${collectionName}":`, e)
    }
  }

  // Initial listener start
  startSnapshotListener()

  // 3. Silent Periodic Polling every 5 seconds
  pollTimer = setInterval(() => {
    if (isSubscribed && (typeof document === 'undefined' || document.visibilityState === 'visible' || !document.hidden)) {
      performSilentSync()
    }
  }, pollIntervalMs)

  // 4. Instant Sync on Tab Visibility (User switches back from WhatsApp/Lock Screen)
  // NOTE: Intentionally NOT binding window 'focus' because mobile virtual keyboard
  // popups fire window focus/resize events which would trigger immediate state re-renders.
  const handleVisibility = () => {
    if (
      isSubscribed &&
      (typeof document === 'undefined' || document.visibilityState === 'visible') &&
      !isInputFocused()
    ) {
      performSilentSync()
      if (!unsubscribeSnapshot) {
        startSnapshotListener()
      }
    }
  }

  // Flush any buffered updates once the user finishes typing & leaves form fields
  const handleFocusOut = () => {
    if (!isSubscribed) return
    clearTimeout(flushTimer)
    flushTimer = setTimeout(() => {
      if (isSubscribed && pendingRawDocs && !isInputFocused()) {
        processAndNotify(pendingRawDocs)
      }
    }, 180)
  }

  if (typeof window !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibility)
    document.addEventListener('focusout', handleFocusOut)
    window.addEventListener('online', handleVisibility)
  }

  // 5. Cross-Tab Sync Listener
  let tabUnsub = null
  if (globalBroadcastChannel) {
    const handleBroadcast = (event) => {
      if (event?.data?.type === collectionName) {
        performSilentSync()
      }
    }
    globalBroadcastChannel.addEventListener('message', handleBroadcast)
    tabUnsub = () => {
      try {
        globalBroadcastChannel.removeEventListener('message', handleBroadcast)
      } catch {}
    }
  }

  // Cleanup
  return () => {
    isSubscribed = false
    if (unsubscribeSnapshot) {
      try { unsubscribeSnapshot() } catch {}
      unsubscribeSnapshot = null
    }
    if (pollTimer) clearInterval(pollTimer)
    if (reconnectTimer) clearTimeout(reconnectTimer)
    if (flushTimer) clearTimeout(flushTimer)
    if (tabUnsub) tabUnsub()
    if (typeof window !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibility)
      document.removeEventListener('focusout', handleFocusOut)
      window.removeEventListener('online', handleVisibility)
    }
  }
}

/**
 * Setup live synchronization for a single document (like config/event)
 */
export function setupLiveDocumentSync({
  docPath,
  storageKey,
  onData,
  pollIntervalMs = 7000,
}) {
  let isSubscribed = true
  let unsubscribeSnapshot = null
  let pollTimer = null
  let reconnectTimer = null
  let flushTimer = null
  let lastDataHash = ''
  let pendingDocSnap = null

  const processAndNotify = (docSnap) => {
    if (!isSubscribed || !docSnap.exists()) return
    const data = docSnap.data()
    const hash = JSON.stringify(data)
    if (hash === lastDataHash) {
      pendingDocSnap = null
      return
    }

    if (isInputFocused()) {
      pendingDocSnap = docSnap
      return
    }

    pendingDocSnap = null
    lastDataHash = hash

    onData(data)
    if (storageKey) {
      try {
        localStorage.setItem(storageKey, hash)
      } catch {}
    }
  }

  const performSilentSync = async () => {
    if (!isSubscribed || !isFirebaseConfigured || !db || isInputFocused()) return
    try {
      const docRef = doc(db, ...docPath)
      let snap
      try {
        snap = await getDocFromServer(docRef)
      } catch {
        snap = await getDoc(docRef)
      }
      if (isSubscribed && snap) {
        processAndNotify(snap)
      }
    } catch {}
  }

  const startSnapshotListener = () => {
    if (!isSubscribed || !isFirebaseConfigured || !db) return
    try {
      const docRef = doc(db, ...docPath)
      unsubscribeSnapshot = onSnapshot(
        docRef,
        (snap) => {
          if (!isSubscribed) return
          processAndNotify(snap)
        },
        (err) => {
          console.warn(`[LiveSync] onSnapshot for doc [${docPath.join('/')}] dropped:`, err)
          if (isSubscribed) {
            clearTimeout(reconnectTimer)
            reconnectTimer = setTimeout(() => {
              if (isSubscribed) {
                if (unsubscribeSnapshot) {
                  try { unsubscribeSnapshot() } catch {}
                }
                startSnapshotListener()
                performSilentSync()
              }
            }, 4000)
          }
        }
      )
    } catch (e) {}
  }

  startSnapshotListener()

  pollTimer = setInterval(() => {
    if (isSubscribed && (typeof document === 'undefined' || document.visibilityState === 'visible')) {
      performSilentSync()
    }
  }, pollIntervalMs)

  const handleVisibility = () => {
    if (
      isSubscribed &&
      (typeof document === 'undefined' || document.visibilityState === 'visible') &&
      !isInputFocused()
    ) {
      performSilentSync()
      if (!unsubscribeSnapshot) {
        startSnapshotListener()
      }
    }
  }

  const handleFocusOut = () => {
    if (!isSubscribed) return
    clearTimeout(flushTimer)
    flushTimer = setTimeout(() => {
      if (isSubscribed && pendingDocSnap && !isInputFocused()) {
        processAndNotify(pendingDocSnap)
      }
    }, 180)
  }

  if (typeof window !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibility)
    document.addEventListener('focusout', handleFocusOut)
    window.addEventListener('online', handleVisibility)
  }

  return () => {
    isSubscribed = false
    if (unsubscribeSnapshot) {
      try { unsubscribeSnapshot() } catch {}
    }
    if (pollTimer) clearInterval(pollTimer)
    if (reconnectTimer) clearTimeout(reconnectTimer)
    if (flushTimer) clearTimeout(flushTimer)
    if (typeof window !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibility)
      document.removeEventListener('focusout', handleFocusOut)
      window.removeEventListener('online', handleVisibility)
    }
  }
}
