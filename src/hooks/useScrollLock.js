import { useEffect } from 'react'
import { lockScroll, unlockScroll } from '../utils/scrollLock'

/**
 * React hook to lock body scrolling when a modal or overlay is open.
 * Safely releases the lock when closed or unmounted.
 */
export function useScrollLock(isOpen = true) {
  useEffect(() => {
    if (!isOpen) return
    lockScroll()
    return () => {
      unlockScroll()
    }
  }, [isOpen])
}

export default useScrollLock
