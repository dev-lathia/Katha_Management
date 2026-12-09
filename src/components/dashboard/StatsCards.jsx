import React from 'react'

/**
 * Circular progress indicator for occupancy percentage.
 */
function CircularProgress({ percentage }) {
  const radius = 18
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (percentage / 100) * circumference

  return (
    <svg width="46" height="46" viewBox="0 0 46 46" className="shrink-0">
      <circle
        cx="23"
        cy="23"
        r={radius}
        fill="none"
        stroke="#f3f4f6"
        strokeWidth="4.5"
      />
      <circle
        cx="23"
        cy="23"
        r={radius}
        fill="none"
        stroke={percentage >= 75 ? '#16a34a' : percentage >= 40 ? '#d97706' : '#dc2626'}
        strokeWidth="4.5"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform="rotate(-90 23 23)"
        className="transition-all duration-500"
      />
      <text
        x="23"
        y="23"
        textAnchor="middle"
        dominantBaseline="central"
        className="fill-gray-800 text-[10px] font-bold"
      >
        {percentage}%
      </text>
    </svg>
  )
}

/**
 * StatsCards — 2x2 Grid of primary metric cards for the dashboard.
 * @param {{ stats: ReturnType<import('../../utils/allocation-engine').getDayStats> }} props
 */
export default function StatsCards({ stats }) {
  const hasReserved = (stats.reservedRooms || 0) > 0
  const totalOccupiedRooms = (stats.roomsInUse || 0) + (stats.reservedRooms || 0)

  return (
    <div className="grid grid-cols-2 gap-2.5">
      {/* 1. Total Guests */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-3.5 flex flex-col justify-between min-h-[96px]">
        <p className="text-xs font-medium text-gray-500">👥 Total Guests</p>
        <div className="my-1">
          <span className="text-2xl font-black text-gray-900 tracking-tight">
            {stats.totalGuests}
          </span>
          <span className="text-xs text-gray-400 font-normal ml-1">guests</span>
        </div>
        <div>
          <p className="text-[10px] text-gray-400 font-medium">
            of {stats.totalCapacity} capacity
          </p>
          {stats.organizerMembers > 0 && (
            <p className="text-[10px] text-amber-800 font-bold truncate mt-0.5">
              👑 +{stats.organizerMembers} Host Members ({stats.organizerFamilies} fam)
            </p>
          )}
        </div>
      </div>

      {/* 2. Rooms In Use */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-3.5 flex flex-col justify-between min-h-[96px]">
        <p className="text-xs font-medium text-gray-500">🏠 Rooms In Use</p>
        <div className="my-1">
          <span className="text-2xl font-black text-gray-900 tracking-tight">
            {totalOccupiedRooms}
          </span>
          <span className="text-xs text-gray-400 font-normal ml-1">/ {stats.totalRooms}</span>
        </div>
        <p className="text-[10px] text-gray-500 font-medium truncate">
          {hasReserved
            ? `${stats.vacantForGuests} vacant · 👑 ${stats.reservedRooms} reserved`
            : `${stats.emptyRooms} vacant room${stats.emptyRooms !== 1 ? 's' : ''}`}
        </p>
      </div>

      {/* 3. Occupancy */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-3.5 flex items-center justify-between min-h-[96px]">
        <div className="flex flex-col justify-between h-full py-0.5">
          <p className="text-xs font-medium text-gray-500">📊 Occupancy</p>
          <div>
            <span className="text-xl font-black text-gray-900">
              {stats.occupancyPct}%
            </span>
            <p className="text-[10px] text-gray-400 font-medium">
              {stats.occupancyPct >= 80 ? 'Near Capacity' : stats.occupancyPct >= 50 ? 'Moderate' : 'Spacious'}
            </p>
          </div>
        </div>
        <CircularProgress percentage={stats.occupancyPct} />
      </div>

      {/* 4. Room Status */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-3.5 flex flex-col justify-between min-h-[96px]">
        <p className="text-xs font-medium text-gray-500">🏷️ Room Status</p>
        {hasReserved ? (
          <div className="grid grid-cols-4 gap-1 text-center pt-1">
            <div className="bg-amber-100/80 rounded-lg py-1 border border-amber-300">
              <span className="text-xs font-black text-amber-900 block leading-tight">
                {stats.reservedRooms}
              </span>
              <span className="text-[8px] font-bold text-amber-800 uppercase">Res.</span>
            </div>
            <div className="bg-gray-100/90 rounded-lg py-1 border border-gray-200">
              <span className="text-xs font-bold text-gray-700 block leading-tight">
                {stats.vacantForGuests}
              </span>
              <span className="text-[8px] font-bold text-gray-600 uppercase">Vac.</span>
            </div>
            <div className="bg-amber-50 rounded-lg py-1 border border-amber-200">
              <span className="text-xs font-bold text-amber-700 block leading-tight">
                {stats.partialRooms}
              </span>
              <span className="text-[8px] font-semibold text-amber-600 uppercase">Part</span>
            </div>
            <div className="bg-green-50 rounded-lg py-1 border border-green-200">
              <span className="text-xs font-bold text-green-700 block leading-tight">
                {stats.fullRooms}
              </span>
              <span className="text-[8px] font-semibold text-green-600 uppercase">Full</span>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1 text-center pt-1">
            <div className="bg-green-50/80 rounded-lg py-1 border border-green-100">
              <span className="text-sm font-bold text-green-700 block leading-tight">
                {stats.fullRooms}
              </span>
              <span className="text-[9px] font-semibold text-green-600 uppercase">Full</span>
            </div>
            <div className="bg-amber-50/80 rounded-lg py-1 border border-amber-100">
              <span className="text-sm font-bold text-amber-700 block leading-tight">
                {stats.partialRooms}
              </span>
              <span className="text-[9px] font-semibold text-amber-600 uppercase">Part</span>
            </div>
            <div className="bg-red-50/80 rounded-lg py-1 border border-red-100">
              <span className="text-sm font-bold text-red-600 block leading-tight">
                {stats.emptyRooms}
              </span>
              <span className="text-[9px] font-semibold text-red-500 uppercase">Empty</span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
