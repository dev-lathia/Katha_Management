/**
 * Interactive Web Audio API Sound Effects & Haptic Vibration Feedback
 * Lightweight, zero-asset, zero-lag synthesized UI sounds and tactile vibrations
 */

let audioCtx = null

function getAudioContext() {
  if (typeof window === 'undefined') return null
  try {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext
      if (AudioContextClass) {
        audioCtx = new AudioContextClass()
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume()
    }
    return audioCtx
  } catch (e) {
    return null
  }
}

/**
 * Haptic Vibration Feedback for Mobile Browsers & Installed PWAs
 */
export function triggerHaptic(type = 'light') {
  if (typeof window === 'undefined') return
  try {
    const nav = window.navigator
    if (!nav || typeof nav.vibrate !== 'function') return

    switch (type) {
      case 'light':
      case 'tap':
        nav.vibrate(12) // crisp subtle micro-tap
        break
      case 'medium':
      case 'chime':
        nav.vibrate([20, 30, 25]) // pleasant double pulse
        break
      case 'success':
        nav.vibrate([18, 40, 25, 40, 35]) // celebratory arpeggio vibration
        break
      case 'heavy':
      case 'warning':
      case 'alert':
        nav.vibrate([45, 30, 50]) // distinct tactile alert
        break
      default:
        nav.vibrate(15)
    }
  } catch (e) {
    // silently catch in case vibration permission is denied
  }
}

/**
 * 1. Melodic Chime (Prasad handed, key return, check-in completion)
 */
export function playChime() {
  triggerHaptic('chime')
  try {
    const ctx = getAudioContext()
    if (!ctx) return
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(587.33, ctx.currentTime) // D5
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12) // A5
    gain.gain.setValueAtTime(0.18, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.16)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.16)
  } catch (e) {}
}

/**
 * 2. Soft Pop / Tap (Stage call announcement, toggle buttons, filters)
 */
export function playTap() {
  triggerHaptic('tap')
  try {
    const ctx = getAudioContext()
    if (!ctx) return
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(440, ctx.currentTime) // A4
    osc.frequency.exponentialRampToValueAtTime(320, ctx.currentTime + 0.06)
    gain.gain.setValueAtTime(0.12, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.07)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.07)
  } catch (e) {}
}

/**
 * 3. Warm Success Arpeggio (Add guest success, room allocate success, copy text)
 */
export function playSuccess() {
  triggerHaptic('success')
  try {
    const ctx = getAudioContext()
    if (!ctx) return
    const now = ctx.currentTime
    const notes = [523.25, 659.25, 783.99] // C5, E5, G5
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      const start = now + idx * 0.06
      const end = start + 0.14
      gain.gain.setValueAtTime(0.12, start)
      gain.gain.exponentialRampToValueAtTime(0.01, end)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(start)
      osc.stop(end)
    })
  } catch (e) {}
}

/**
 * 4. Pleasant Notification Bell (for reminders, alerts)
 */
export function playNotification() {
  triggerHaptic('medium')
  try {
    const ctx = getAudioContext()
    if (!ctx) return
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(659.25, ctx.currentTime) // E5
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.08) // A5
    gain.gain.setValueAtTime(0.15, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.22)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.22)
  } catch (e) {}
}
