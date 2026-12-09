import { useState, useCallback, useRef } from 'react'

/**
 * Toast notification hook.
 * Usage: const { toast, showToast } = useToast()
 *        showToast('Room added!', 'success')
 */
export function useToast() {
  const [toast, setToast] = useState(null)
  const timerRef = useRef(null)

  const showToast = useCallback((message, type = 'success') => {
    if (timerRef.current) clearTimeout(timerRef.current)
    setToast({ message, type })
    timerRef.current = setTimeout(() => {
      setToast(null)
      timerRef.current = null
    }, 3000)
  }, [])

  return { toast, showToast }
}
