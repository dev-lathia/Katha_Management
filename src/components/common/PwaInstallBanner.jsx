import React, { useState, useEffect } from 'react'
import { Download, Share, PlusSquare, X, Smartphone, Monitor, CheckCircle2, HelpCircle } from 'lucide-react'
import appLogo from '../../assets/logo.png'

export default function PwaInstallBanner({ compact = false, showAlwaysInSettings = false }) {
  const [deferredPrompt, setDeferredPrompt] = useState(window.deferredPrompt || null)
  const [isIos, setIsIos] = useState(false)
  const [isAndroid, setIsAndroid] = useState(false)
  const [isStandalone, setIsStandalone] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [showGuide, setShowGuide] = useState(false)

  useEffect(() => {
    // Check if already running in installed standalone mode
    const standaloneMode =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true ||
      document.referrer.includes('android-app://')

    if (standaloneMode) {
      setIsStandalone(true)
      return
    }

    // Check pre-existing prompt from early index.html capture
    if (window.deferredPrompt) {
      setDeferredPrompt(window.deferredPrompt)
    }

    // Listen for custom event if prompt arrived early
    const handlePromptReady = () => {
      if (window.deferredPrompt) {
        setDeferredPrompt(window.deferredPrompt)
      }
    }

    // Android / Chrome PWA install event
    const handleBeforeInstall = (e) => {
      e.preventDefault()
      window.deferredPrompt = e
      setDeferredPrompt(e)
    }

    // App installed event
    const handleAppInstalled = () => {
      setIsStandalone(true)
      setDeferredPrompt(null)
      window.deferredPrompt = null
    }

    // Platform detection
    const ua = window.navigator.userAgent.toLowerCase()
    const ios = /iphone|ipad|ipod/.test(ua) && !window.MSStream
    const android = /android/.test(ua)

    setIsIos(ios)
    setIsAndroid(android)

    window.addEventListener('pwa-prompt-ready', handlePromptReady)
    window.addEventListener('beforeinstallprompt', handleBeforeInstall)
    window.addEventListener('appinstalled', handleAppInstalled)

    return () => {
      window.removeEventListener('pwa-prompt-ready', handlePromptReady)
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall)
      window.removeEventListener('appinstalled', handleAppInstalled)
    }
  }, [])

  const handleInstallClick = async () => {
    const promptEvent = deferredPrompt || window.deferredPrompt
    if (!promptEvent) {
      setShowGuide(true)
      return
    }

    try {
      promptEvent.prompt()
      const { outcome } = await promptEvent.userChoice
      if (outcome === 'accepted') {
        setDeferredPrompt(null)
        window.deferredPrompt = null
        setIsStandalone(true)
      }
    } catch (err) {
      console.warn('Install prompt error:', err)
      setShowGuide(true)
    }
  }

  // Already running as installed app
  if (isStandalone) {
    if (!showAlwaysInSettings) return null
    return (
      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center gap-2.5 text-xs text-emerald-800">
        <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
        <div>
          <p className="font-bold">App Installed & Active</p>
          <p className="text-[11px] text-emerald-600">You are running Bhagwat Katha Portal in standalone app mode.</p>
        </div>
      </div>
    )
  }

  // If dismissed on banner mode (unless in Settings)
  if (dismissed && !showAlwaysInSettings) return null

  // 1. Android / Chrome 1-Click Install Prompt is Ready
  if (deferredPrompt) {
    return (
      <div className={`bg-gradient-to-r from-amber-600 to-amber-700 text-white rounded-xl shadow-md p-3 flex items-center justify-between gap-3 ${
        compact ? 'text-xs' : 'text-sm'
      }`}>
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={appLogo}
            alt="Logo"
            className="w-10 h-10 rounded-xl object-contain bg-black p-1 flex-shrink-0 shadow-xs border border-amber-400/50"
          />
          <div className="min-w-0">
            <p className="font-bold truncate">Install Bhagwat Katha App</p>
            <p className="text-[11px] text-amber-100 truncate">Fast 1-tap offline-ready mobile app</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button
            onClick={handleInstallClick}
            className="px-3 py-1.5 bg-white text-amber-800 text-xs font-bold rounded-lg shadow-sm hover:bg-amber-50 active:scale-95 transition-all flex items-center gap-1"
          >
            <Download size={13} />
            Install
          </button>
          {!showAlwaysInSettings && (
            <button
              onClick={() => setDismissed(true)}
              className="p-1 text-white/80 hover:text-white"
              title="Dismiss"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>
    )
  }

  // 2. iOS Safari Instructions
  if (isIos) {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900 shadow-sm relative">
        {!showAlwaysInSettings && (
          <button
            onClick={() => setDismissed(true)}
            className="absolute right-2.5 top-2.5 text-amber-500 hover:text-amber-700 p-0.5"
          >
            <X size={14} />
          </button>
        )}
        <p className="font-bold flex items-center gap-1.5 text-amber-900 mb-1">
          📱 Install on iPhone / iPad:
        </p>
        <p className="text-gray-600 leading-relaxed text-[11px]">
          1. Tap Safari's <span className="font-bold text-amber-800">Share icon <Share size={12} className="inline mx-0.5" /></span> in the bottom toolbar.
          <br />
          2. Scroll down and tap <span className="font-bold text-amber-800">"Add to Home Screen" <PlusSquare size={12} className="inline mx-0.5" /></span>.
        </p>
      </div>
    )
  }

  // 3. Android or Desktop Chrome / Edge where beforeinstallprompt is handled by browser menu / omnibox
  return (
    <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-xl p-3 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
            {isAndroid ? <Smartphone size={18} /> : <Monitor size={18} />}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-gray-900">Install as App on this Device</p>
            <p className="text-[11px] text-gray-500 truncate">
              {isAndroid ? 'Add Bhagwat Katha icon to phone app drawer' : 'Install onto your PC/desktop'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => setShowGuide(!showGuide)}
            className="px-2.5 py-1 bg-amber-600 text-white rounded-lg text-[11px] font-semibold hover:bg-amber-700 active:scale-95 transition-all flex items-center gap-1 shadow-xs"
          >
            <Download size={12} />
            {showGuide ? 'Hide' : 'Install Guide'}
          </button>
          {!showAlwaysInSettings && (
            <button
              onClick={() => setDismissed(true)}
              className="p-1 text-gray-400 hover:text-gray-600"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {showGuide && (
        <div className="mt-2.5 pt-2.5 border-t border-amber-200/60 text-[11px] text-gray-700 space-y-1.5 leading-relaxed bg-white/60 p-2.5 rounded-lg">
          {isAndroid ? (
            <>
              <p className="font-semibold text-amber-900 flex items-center gap-1">
                🤖 Google Chrome on Android:
              </p>
              <p>
                1. Tap Chrome's <strong className="text-gray-900">3 dots (⋮)</strong> at the top-right corner.
              </p>
              <p>
                2. Tap <strong className="text-amber-800">"Install app"</strong> or <strong className="text-amber-800">"Add to Home screen"</strong>.
              </p>
              <p>3. Tap <strong>Install</strong> to confirm. The app icon will appear on your home screen!</p>
            </>
          ) : (
            <>
              <p className="font-semibold text-amber-900 flex items-center gap-1">
                💻 Google Chrome / Edge on Computer:
              </p>
              <p>
                1. Look at the right side of the address bar at the top: click the <strong className="text-amber-800">Install icon (⊕)</strong>.
              </p>
              <p>
                2. Or click Chrome's <strong className="text-gray-900">3 dots (⋮)</strong> → <strong className="text-amber-800">"Save and share"</strong> → <strong className="text-amber-800">"Install page as app..."</strong>.
              </p>
              <p>3. Click <strong>Install</strong> to launch it in full-screen standalone window!</p>
            </>
          )}
        </div>
      )}
    </div>
  )
}
