import React from 'react'
import {
  LayoutDashboard,
  DoorOpen,
  Users,
  GitMerge,
  MoreHorizontal,
  Gift,
} from 'lucide-react'
import { triggerHaptic } from '../../utils/audio'

const ROOMS_TABS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'rooms', label: 'Rooms', icon: DoorOpen },
  { id: 'guests', label: 'Guests', icon: Users },
  { id: 'allocate', label: 'Allocate', icon: GitMerge },
  { id: 'more', label: 'More', icon: MoreHorizontal },
]

const GUESTS_TABS = [
  { id: 'mehman_feed', label: 'Guest Feed', icon: Users },
  { id: 'mehman_stage', label: 'Stage Desk', icon: Gift },
  { id: 'more', label: 'More', icon: MoreHorizontal },
]

export default function BottomNav({ activeTab, onTabChange, activeModule = 'rooms' }) {
  const tabs = activeModule === 'mehman' ? GUESTS_TABS : ROOMS_TABS

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-gray-200 shadow-[0_-2px_10px_rgba(0,0,0,0.05)] pb-safe">
      <div className="flex items-center justify-around h-16">
        {tabs.map((tab) => {
          const isActive =
            activeTab === tab.id ||
            (activeModule === 'mehman' && (activeTab === 'mehman' || !activeTab) && tab.id === 'mehman_feed')
          const Icon = tab.icon

          return (
            <button
              key={tab.id}
              onClick={() => {
                triggerHaptic('light')
                onTabChange(tab.id)
              }}
              className={`flex flex-col items-center justify-center flex-1 h-full gap-0.5 transition-all duration-200 ${
                isActive ? 'text-amber-600' : 'text-gray-400'
              }`}
              aria-label={tab.label}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon
                size={22}
                strokeWidth={isActive ? 2.5 : 1.5}
                className={isActive ? 'text-amber-600' : 'text-gray-400'}
              />
              <span
                className={`text-[10px] font-medium transition-colors ${
                  isActive ? 'text-amber-600 font-bold' : 'text-gray-400'
                }`}
              >
                {tab.label}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
