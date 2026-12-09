import React, { useState, useEffect, useCallback } from 'react'
import { Sparkles, RotateCcw, X } from 'lucide-react'
import { playTap, playSuccess } from '../../utils/audio'

export default function UpdateNotificationBanner({ isLoginScreen = false }) {
  const [hasUpdate, setHasUpdate] = useState(false)
  const [isUpdating, setIsUpdating] = useState(false)
  const [dismissed, setDismissed] = useState(false)

  // Current client bundle build time (injected by Vite)
  const currentBuildTime = typeof __APP_BUILD_TIME__ !== 'undefined' ? __APP_BUILD_TIME__ : 0

  const checkForUpdate = useCallback(async () => {
    if (!currentBuildTime) return

    try {
      // Direct network fetch with cache-busting timestamp
      const res = await fetch(`/version.json?t=${Date.now()}`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache',
          Pragma: 'no-cache',
        },
      })

      if (res.ok) {
        const data = await res.json()
        if (data && data.buildTime && data.buildTime > currentBuildTime) {
          console.log(
            `[AppUpdate] New version detected: server=${data.buildTime}, client=${currentBuildTime}`
          )
          setHasUpdate(true)

          // If user is just on login screen and hasn't logged in yet, auto-reload seamlessly!
          if (isLoginScreen && !isUpdating) {
            triggerHardRefresh()
          }
        }
      }
    } catch (err) {
      // Offline or network error - silently skip
    }
  }, [currentBuildTime, isLoginScreen, isUpdating])

  const triggerHardRefresh = async () => {
    setIsUpdating(true)
    playTap()

    try {
      // 1. Wipe all CacheStorage caches
      if ('caches' in window) {
        const cacheKeys = await caches.keys()
        await Promise.all(cacheKeys.map((key) => caches.delete(key)))
      }

      // 2. Update service worker registration
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations()
        for (const reg of registrations) {
          await reg.update()
        }
      }
    } catch (e) {
      console.warn('Update clear cache error:', e)
    }

    // 3. Force reload with cache-busting parameter
    const url = new URL(window.location.href)
    url.searchParams.set('_upd', Date.now().toString())
    window.location.href = url.toString()
  }

  useEffect(() => {
    // Initial check on mount
    checkForUpdate()

    // Check when user returns to app (switch tabs, wake phone)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkForUpdate()
      }
    }

    const handleFocus = () => {
      checkForUpdate()
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('focus', handleFocus)

    // Periodic check every 2 minutes
    const interval = setInterval(checkForUpdate, 2 * 60 * 1000)

    // Listen to service worker controller change
    let refreshing = false
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!refreshing) {
          refreshing = true
          setHasUpdate(true)
        }
      })
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('focus', handleFocus)
      clearInterval(interval)
    }
  }, [checkForUpdate])

  if (!hasUpdate || dismissed) return null

  return (
    <div className="fixed top-2 sm:top-4 left-1/2 -translate-x-1/2 z-50 max-w-md w-[94%] bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 text-white p-3 rounded-2xl shadow-2xl border border-amber-300/60 flex items-center justify-between gap-2.5 animate-bounce-subtle">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
          <Sparkles size={16} className="text-amber-200" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold leading-tight">New Update Available!</p>
          <p className="text-[11px] text-amber-100 truncate">Tap to reload the latest version</p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={triggerHardRefresh}
          disabled={isUpdating}
          className="px-3 py-1.5 bg-white text-amber-900 font-extrabold text-xs rounded-xl shadow-xs hover:bg-amber-50 active:scale-95 transition-all flex items-center gap-1.5 disabled:opacity-60"
        >
          <RotateCcw size={12} className={isUpdating ? 'animate-spin' : ''} />
          <span>{isUpdating ? 'Updating...' : 'Update'}</span>
        </button>

        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="p-1 text-white/70 hover:text-white rounded-lg transition-colors"
          title="Dismiss"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  )
}
