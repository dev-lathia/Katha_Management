/**
 * Contact Picker API integration for mobile devices.
 * Supported on Chrome for Android, Chromium-based mobile browsers (Samsung Internet, Edge mobile, etc.)
 */

export function isContactPickerSupported() {
  return typeof navigator !== 'undefined' && 'contacts' in navigator && 'ContactsManager' in window
}

export async function pickContactFromDevice() {
  if (!isContactPickerSupported()) {
    return { supported: false, contact: null, reason: 'unsupported' }
  }

  try {
    let contacts
    try {
      contacts = await navigator.contacts.select(['tel'], { multiple: false })
    } catch {
      // Fallback if browser specifically requires name in props
      contacts = await navigator.contacts.select(['name', 'tel'], { multiple: false })
    }

    if (!contacts || !contacts.length) {
      return { supported: true, contact: null, reason: 'cancelled' }
    }

    const c = contacts[0]
    let phone = (c.tel && c.tel[0]) ? c.tel[0].trim() : ''

    // Clean phone number: strip spaces, dashes, +91 prefix to get clean 10-digit mobile number
    const digits = phone.replace(/\D/g, '')
    if (digits.length >= 10) {
      phone = digits.slice(-10)
    }

    return {
      supported: true,
      contact: {
        phone,
      },
    }
  } catch (err) {
    if (err.name === 'AbortError' || err.name === 'SecurityError') {
      return { supported: true, contact: null, reason: 'cancelled' }
    }
    console.warn('Contact Picker API error:', err)
    return { supported: true, contact: null, error: err.message }
  }
}
