/**
 * Bulletproof, reference-counted scroll-lock manager for mobile & desktop.
 * Ensures that nested or sequential modals never leave document.body frozen.
 */

let lockCount = 0

export function lockScroll() {
  lockCount++
  if (lockCount === 1) {
    document.body.style.overflow = 'hidden'
    document.documentElement.style.overflow = 'hidden'
  }
}

export function unlockScroll() {
  lockCount = Math.max(0, lockCount - 1)
  if (lockCount === 0) {
    document.body.style.overflow = ''
    document.documentElement.style.overflow = ''
  }
}

export function forceUnlockScroll() {
  lockCount = 0
  document.body.style.overflow = ''
  document.documentElement.style.overflow = ''
}
