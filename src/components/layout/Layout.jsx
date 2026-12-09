import React from 'react'
import TopBar from './TopBar'
import BottomNav from './BottomNav'

export default function Layout({
  children,
  activeTab,
  onTabChange,
  activeModule = 'rooms',
  onModuleChange,
  config,
  onSearchClick,
}) {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Top bar */}
      <TopBar
        title={config?.name}
        subtitle={config?.venue}
        onSearchClick={onSearchClick}
        activeTab={activeTab}
        onTabChange={onTabChange}
        activeModule={activeModule}
        onModuleChange={onModuleChange}
      />

      {/* Scrollable content area: pb-20 on mobile (for bottom bar), pb-6 on desktop */}
      <main className="flex-1 pt-16 md:pt-20 pb-20 md:pb-6 px-3 sm:px-4 max-w-7xl w-full mx-auto">
        {children}
      </main>

      {/* Bottom navigation: mobile only */}
      <BottomNav
        activeTab={activeTab}
        onTabChange={onTabChange}
        activeModule={activeModule}
      />
    </div>
  )
}
