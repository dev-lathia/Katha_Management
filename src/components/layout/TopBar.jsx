import React from 'react'
import {
  Crown,
  LayoutDashboard,
  DoorOpen,
  Users,
  GitMerge,
  MoreHorizontal,
  Gift,
} from 'lucide-react'
import appLogo from '../../assets/logo.png'
import { isFirebaseConfigured } from '../../utils/firebase'
import { useAuth } from '../../hooks/useAuth'

const ROOMS_NAV_TABS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'rooms', label: 'Rooms', icon: DoorOpen },
  { id: 'guests', label: 'Guests', icon: Users },
  { id: 'allocate', label: 'Allocate', icon: GitMerge },
  { id: 'more', label: 'More', icon: MoreHorizontal },
]

const GUESTS_NAV_TABS = [
  { id: 'mehman_feed', label: 'Guest Feed', icon: Users },
  { id: 'mehman_stage', label: 'Stage Desk', icon: Gift },
  { id: 'more', label: 'More', icon: MoreHorizontal },
]

export default function TopBar({
  title,
  activeTab,
  onTabChange,
  activeModule = 'rooms',
  onModuleChange,
}) {
  const { user, isAdmin } = useAuth()
  const desktopTabs = activeModule === 'mehman' ? GUESTS_NAV_TABS : ROOMS_NAV_TABS

  return (
    <header className="fixed top-0 left-0 right-0 z-30 h-12 md:h-14 bg-white border-b border-gray-200 flex items-center justify-between px-3 md:px-4 shadow-2xs">
      {/* Mobile Branding & Module Switcher */}
      <div className="flex md:hidden items-center justify-between w-full">
        <div className="flex items-center gap-1.5 min-w-0">
          <img
            src={appLogo}
            alt="Logo"
            className="h-7 w-7 object-contain shrink-0"
          />
          <span className="text-xs font-black tracking-tight text-amber-800 uppercase">
            {activeModule === 'mehman' ? 'Katha Guests' : 'Katha Rooms'}
          </span>
          <span className="text-gray-300 font-bold text-xs">·</span>
          <span className="text-xs font-bold text-gray-700 truncate max-w-[85px]">
            {user?.name || 'Team'}
          </span>
          {isAdmin && (
            <span className="inline-flex items-center gap-0.5 text-[8px] font-bold text-amber-700 bg-amber-100 px-1 py-0.2 rounded shrink-0">
              <Crown size={8} /> Admin
            </span>
          )}
        </div>

        {/* Mobile Admin Module Switcher */}
        {isAdmin && onModuleChange && (
          <div className="flex rounded-lg bg-amber-50 p-0.5 border border-amber-200 shrink-0 ml-2">
            <button
              onClick={() => onModuleChange('rooms')}
              className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${
                activeModule === 'rooms'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-amber-900 hover:text-amber-950'
              }`}
            >
              Rooms
            </button>
            <button
              onClick={() => onModuleChange('mehman')}
              className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${
                activeModule === 'mehman'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-amber-900 hover:text-amber-950'
              }`}
            >
              Guests
            </button>
          </div>
        )}
      </div>

      {/* Desktop view: Left branding */}
      <div className="hidden md:flex items-center gap-2.5 min-w-0 pr-2">
        <img
          src={appLogo}
          alt="Logo"
          className="h-9 w-9 object-contain shrink-0"
        />
        <div className="flex flex-col min-w-0">
          <h1 className="text-xs sm:text-sm font-black text-gray-900 truncate leading-tight flex items-center gap-1.5">
            <span>{title || 'Bhagwat Katha - SalangpurDham'}</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded font-extrabold uppercase bg-amber-100 text-amber-800">
              {activeModule === 'mehman' ? 'Katha Guests' : 'Katha Rooms'}
            </span>
          </h1>
          <span className="text-[11px] text-gray-500 truncate leading-tight flex items-center gap-1 mt-0.5">
            <span>Hi, <strong className="text-gray-700 font-medium">{user?.name || 'Team'}</strong></span>
            {isAdmin && (
              <span className="inline-flex items-center gap-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-700 bg-amber-100 px-1.5 py-0.2 rounded">
                <Crown size={10} /> Admin
              </span>
            )}
          </span>
        </div>
      </div>

      {/* Desktop Admin Module Switcher */}
      {isAdmin && onModuleChange && (
        <div className="hidden md:flex items-center rounded-xl bg-amber-50 p-1 border border-amber-200">
          <button
            onClick={() => onModuleChange('rooms')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeModule === 'rooms'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-amber-900 hover:bg-amber-100/70'
            }`}
          >
            <DoorOpen size={14} />
            <span>Katha Rooms</span>
          </button>
          <button
            onClick={() => onModuleChange('mehman')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeModule === 'mehman'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-amber-900 hover:bg-amber-100/70'
            }`}
          >
            <Gift size={14} />
            <span>Katha Guests</span>
          </button>
        </div>
      )}

      {/* Desktop Navigation Tabs */}
      <nav className="hidden md:flex items-center gap-1.5">
        {desktopTabs.map((tab) => {
          const isActive =
            activeTab === tab.id ||
            (activeModule === 'mehman' && (activeTab === 'mehman' || !activeTab) && tab.id === 'mehman_feed')
          const Icon = tab.icon
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange && onTabChange(tab.id)}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                isActive
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-gray-600 hover:text-amber-800 hover:bg-amber-50/70'
              }`}
            >
              <Icon size={14} />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </nav>

      {/* Desktop Sync Status */}
      <div className="hidden md:flex items-center gap-2 flex-shrink-0">
        {isFirebaseConfigured ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-green-50 text-green-700 border border-green-200">
            <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span>
            Cloud Sync
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-50 text-amber-700 border border-amber-200">
            🟡 Local
          </span>
        )}
      </div>
    </header>
  )
}
