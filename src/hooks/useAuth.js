import { useState, useEffect } from 'react'
import { db, doc, getDoc, isFirebaseConfigured } from '../utils/firebase'

const SESSION_KEY = 'salangpur_auth'
const USER_NAME_KEY = 'salangpur_user_name'
const USER_ROLE_KEY = 'salangpur_user_role'
const ACTIVE_MODULE_KEY = 'salangpur_active_module'

const ADMIN_MASTER_PASSWORD = 'Devadmin'
const DEFAULT_ROOM_PASSWORD = 'Rooms'
const DEFAULT_MEHMAN_PASSWORD = 'Mehman'

export function useAuth() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return localStorage.getItem(SESSION_KEY) === 'true'
  })

  const [user, setUser] = useState(() => {
    const name = localStorage.getItem(USER_NAME_KEY) || 'Team Member'
    const role = localStorage.getItem(USER_ROLE_KEY) || 'rooms_member'
    return { name, role }
  })

  const [activeModule, setActiveModuleState] = useState(() => {
    const saved = localStorage.getItem(ACTIVE_MODULE_KEY)
    if (saved === 'mehman' || saved === 'rooms') return saved
    const role = localStorage.getItem(USER_ROLE_KEY)
    return role === 'mehman_member' ? 'mehman' : 'rooms'
  })

  const [loading, setLoading] = useState(false)

  const setActiveModule = (module) => {
    setActiveModuleState(module)
    localStorage.setItem(ACTIVE_MODULE_KEY, module)
  }

  useEffect(() => {
    const handleStorageChange = () => {
      const isAuth = localStorage.getItem(SESSION_KEY) === 'true'
      setIsAuthenticated(isAuth)
      const name = localStorage.getItem(USER_NAME_KEY) || 'Team Member'
      const role = localStorage.getItem(USER_ROLE_KEY) || 'rooms_member'
      setUser({ name, role })

      const savedModule = localStorage.getItem(ACTIVE_MODULE_KEY)
      if (savedModule === 'mehman' || savedModule === 'rooms') {
        setActiveModuleState(savedModule)
      } else if (role === 'mehman_member') {
        setActiveModuleState('mehman')
      } else {
        setActiveModuleState('rooms')
      }
    }
    window.addEventListener('storage', handleStorageChange)
    window.addEventListener('auth_state_changed', handleStorageChange)
    return () => {
      window.removeEventListener('storage', handleStorageChange)
      window.removeEventListener('auth_state_changed', handleStorageChange)
    }
  }, [])

  const login = async (inputName, inputPassword) => {
    const name = (inputName || '').trim()
    const password = (inputPassword || '').trim()

    if (!name) {
      return { success: false, error: 'Please enter your name' }
    }
    if (!password) {
      return { success: false, error: 'Please enter the access password' }
    }

    try {
      // 1. Check if ADMIN Master Password matches
      if (password === ADMIN_MASTER_PASSWORD) {
        localStorage.setItem(SESSION_KEY, 'true')
        localStorage.setItem(USER_NAME_KEY, name)
        localStorage.setItem(USER_ROLE_KEY, 'admin')
        setIsAuthenticated(true)
        setUser({ name, role: 'admin' })
        window.dispatchEvent(new Event('auth_state_changed'))
        return { success: true, role: 'admin' }
      }

      // Fetch dynamic passwords from Firestore or LocalStorage
      let roomPass = DEFAULT_ROOM_PASSWORD
      let mehmanPass = DEFAULT_MEHMAN_PASSWORD

      if (isFirebaseConfigured && db) {
        try {
          const configDoc = await getDoc(doc(db, 'config', 'event'))
          if (configDoc.exists()) {
            const data = configDoc.data()
            if (data.roomPassword) roomPass = data.roomPassword
            else if (data.password) roomPass = data.password

            if (data.mehmanPassword) mehmanPass = data.mehmanPassword
          }
        } catch (e) {
          console.warn('Firebase password check fallback:', e)
        }
      }

      const localConfig = localStorage.getItem('salangpur_config')
      if (localConfig) {
        try {
          const parsed = JSON.parse(localConfig)
          if (parsed.roomPassword) roomPass = parsed.roomPassword
          else if (parsed.password) roomPass = parsed.password

          if (parsed.mehmanPassword) mehmanPass = parsed.mehmanPassword
        } catch {}
      }

      // 2. Check Mehman / Stage team password
      if (password === mehmanPass) {
        localStorage.setItem(SESSION_KEY, 'true')
        localStorage.setItem(USER_NAME_KEY, name)
        localStorage.setItem(USER_ROLE_KEY, 'mehman_member')
        localStorage.setItem(ACTIVE_MODULE_KEY, 'mehman')
        setIsAuthenticated(true)
        setUser({ name, role: 'mehman_member' })
        setActiveModuleState('mehman')
        window.dispatchEvent(new Event('auth_state_changed'))
        return { success: true, role: 'mehman_member' }
      }

      // 3. Check Room team password
      if (password === roomPass || password === DEFAULT_ROOM_PASSWORD) {
        localStorage.setItem(SESSION_KEY, 'true')
        localStorage.setItem(USER_NAME_KEY, name)
        localStorage.setItem(USER_ROLE_KEY, 'rooms_member')
        localStorage.setItem(ACTIVE_MODULE_KEY, 'rooms')
        setIsAuthenticated(true)
        setUser({ name, role: 'rooms_member' })
        setActiveModuleState('rooms')
        window.dispatchEvent(new Event('auth_state_changed'))
        return { success: true, role: 'rooms_member' }
      }

      return { success: false, error: 'Incorrect password. Please verify with your team coordinator.' }
    } catch (err) {
      console.error('Login error:', err)
      return { success: false, error: 'An error occurred during sign in. Please try again.' }
    }
  }

  const logout = () => {
    localStorage.removeItem(SESSION_KEY)
    localStorage.removeItem(USER_NAME_KEY)
    localStorage.removeItem(USER_ROLE_KEY)
    setIsAuthenticated(false)
    setUser({ name: '', role: 'rooms_member' })
    window.dispatchEvent(new Event('auth_state_changed'))
  }

  return {
    isAuthenticated,
    user,
    isAdmin: user.role === 'admin',
    isRoomsMember: user.role === 'rooms_member' || user.role === 'member' || user.role === 'admin',
    isMehmanMember: user.role === 'mehman_member' || user.role === 'admin',
    activeModule,
    setActiveModule,
    loading,
    login,
    logout,
  }
}
