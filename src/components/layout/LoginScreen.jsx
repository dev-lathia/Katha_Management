import React, { useState } from 'react'
import { LogIn, User, Lock, ShieldCheck } from 'lucide-react'
import appLogo from '../../assets/logo.png'
import { useAuth } from '../../hooks/useAuth'
import PwaInstallBanner from '../common/PwaInstallBanner'
import UpdateNotificationBanner from '../common/UpdateNotificationBanner'

export default function LoginScreen({ onLogin }) {
  const auth = useAuth()
  const loginFn = onLogin || auth.login

  const [name, setName] = useState(() => localStorage.getItem('salangpur_last_name') || '')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    const trimmedName = name.trim()
    const trimmedPass = password.trim()

    if (!trimmedName) {
      setError('Please enter your name')
      return
    }
    if (!trimmedPass) {
      setError('Please enter the password')
      return
    }

    setError('')
    setLoading(true)

    try {
      localStorage.setItem('salangpur_last_name', trimmedName)
      const res = await loginFn(trimmedName, trimmedPass)
      if (!res.success) {
        setError(res.error || 'Incorrect password. Please try again.')
        setPassword('')
      }
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4 py-8 relative">
      <UpdateNotificationBanner isLoginScreen={true} />
      <div className="w-full max-w-sm">
        <div className="bg-white rounded-2xl shadow-sm p-7 border border-gray-100">
          {/* App Logo */}
          <div className="flex justify-center mb-3">
            <img
              src={appLogo}
              alt="Shreemad Bhagwat Katha"
              className="w-24 h-24 object-contain drop-shadow-sm"
            />
          </div>

          {/* Title */}
          <h1 className="text-xl font-black text-gray-900 text-center mb-0.5 tracking-tight">
            Shreemad Bhagwat Katha
          </h1>
          <p className="text-xs text-amber-800 font-bold text-center mb-5">
            SalangpurDham · Management Portal
          </p>

          {/* PWA Install Alert */}
          <div className="mb-4">
            <PwaInstallBanner compact />
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Name Input */}
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Your Name
              </label>
              <div className="relative">
                <User size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value)
                    if (error) setError('')
                  }}
                  placeholder="Name"
                  className="w-full h-11 pl-10 pr-4 rounded-xl border border-gray-300 text-sm outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all"
                />
              </div>
            </div>

            {/* Password input */}
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Access Password
              </label>
              <div className="relative">
                <Lock size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    if (error) setError('')
                  }}
                  placeholder="Password"
                  autoComplete="current-password"
                  className={`w-full h-11 pl-10 pr-4 rounded-xl border text-sm outline-none transition-all ${
                    error
                      ? 'border-red-300 focus:ring-2 focus:ring-red-500 focus:border-red-500'
                      : 'border-gray-300 focus:ring-2 focus:ring-amber-500 focus:border-amber-500'
                  }`}
                />
              </div>
            </div>

            {/* Error message */}
            {error && (
              <p className="text-xs text-red-600 bg-red-50 py-2 px-3 rounded-lg text-center" role="alert">
                {error}
              </p>
            )}

            {/* Submit button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-xl bg-amber-600 text-white font-semibold text-sm hover:bg-amber-700 active:scale-[0.98] transition-all disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-sm"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <LogIn size={16} />
                  Enter Portal
                </>
              )}
            </button>
          </form>
        </div>

        {/* Info */}
        <div className="text-center text-xs text-gray-400 mt-5 space-y-1">
          <p>Each team member uses their own name.</p>
          <p>Guests & rooms you manage will be tagged with your name.</p>
        </div>
      </div>
    </div>
  )
}
