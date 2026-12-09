import { useMemo } from 'react'
import { BarChart3, UtensilsCrossed, Users, Copy, Clock } from 'lucide-react'
import { buildOccupancyMap, getDayStats } from '../../utils/allocation-engine'
import { copyToClipboard, formatPhone, parseTimeToHour, parseMealRange } from '../../utils/helpers'

export default function Reports({ rooms, guests, allocations, days, config }) {
  const occupancyMap = useMemo(
    () => buildOccupancyMap(rooms, guests, allocations),
    [rooms, guests, allocations]
  )

  const dayStats = useMemo(
    () => days.map((day) => ({ ...day, stats: getDayStats(day.dayNum, rooms, occupancyMap) })),
    [days, rooms, occupancyMap]
  )

  // Max guest count for scaling bars
  const maxGuests = Math.max(...dayStats.map((d) => d.stats.totalGuests), 1)
  const totalCapacity = rooms.reduce((s, r) => s + r.capacity, 0)

  // Configured Meal Ranges
  const bRange = useMemo(
    () => parseMealRange(config?.breakfastTime, 'breakfast', { start: 7.5, end: 8 }),
    [config?.breakfastTime]
  )
  const lRange = useMemo(
    () => parseMealRange(config?.lunchTime, 'lunch', { start: 11.5, end: 12.5 }),
    [config?.lunchTime]
  )
  const dRange = useMemo(
    () => parseMealRange(config?.dinnerTime, 'dinner', { start: 18.5, end: 19.5 }),
    [config?.dinnerTime]
  )

  // Calculate dynamic meals per day based on guest arrival & departure hours
  const mealStats = useMemo(() => {
    return days.map((day) => {
      const dayNum = day.dayNum
      let breakfast = 0
      let lunch = 0
      let dinner = 0

      // Only count active confirmed guests (not cancelled)
      guests
        .filter((g) => g.status !== 'cancelled')
        .forEach((g) => {
          const arr = g.arrivalDay || 1
          const dep = g.departureDay || arr
          if (dayNum < arr || dayNum > dep) return

          const count = parseInt(g.memberCount, 10) || 1
          const arrH = parseTimeToHour(g.arrivalTime)
          const depH = parseTimeToHour(g.departureTime)

          // Case 1: Same day arrival and departure
          if (dayNum === arr && dayNum === dep) {
            const hasB = (arrH === null || arrH <= bRange.end) && (depH === null || depH >= bRange.start)
            const hasL = (arrH === null || arrH <= lRange.end) && (depH === null || depH >= lRange.start)
            const hasD = (arrH === null || arrH <= dRange.end) && (depH === null || depH >= dRange.start)
            if (hasB) breakfast += count
            if (hasL) lunch += count
            if (hasD) dinner += count
          }
          // Case 2: Multi-day stay - Arrival Day
          else if (dayNum === arr) {
            if (arrH === null || arrH <= bRange.end) breakfast += count
            if (arrH === null || arrH <= lRange.end) lunch += count
            if (arrH === null || arrH <= dRange.end) dinner += count
          }
          // Case 3: Multi-day stay - Departure Day
          else if (dayNum === dep) {
            if (depH === null || depH >= bRange.start) breakfast += count
            if (depH === null || depH >= lRange.start) lunch += count
            if (depH === null || depH >= dRange.start) dinner += count
          }
          // Case 4: Middle Full-Stay Day
          else {
            breakfast += count
            lunch += count
            dinner += count
          }
        })

      return {
        ...day,
        breakfast,
        lunch,
        dinner,
        totalMeals: breakfast + lunch + dinner,
      }
    })
  }, [days, guests, bRange, lRange, dRange])

  // Group guests by family tag
  const guestsByTag = useMemo(() => {
    const grouped = {}
    guests.forEach((g) => {
      const tag = g.familyTag || 'Others'
      if (!grouped[tag]) grouped[tag] = []
      grouped[tag].push(g)
    })
    return grouped
  }, [guests])

  const handleCopyReport = async () => {
    let text = `📊 Report — Shreemad Bhagwat Katha - SalangpurDham\n\n`

    text += `📅 Head Count Per Day\n`
    dayStats.forEach(({ shortLabel, label, stats }) => {
      text += `  ${shortLabel} (${label}): ${stats.totalGuests} persons | ${stats.roomsInUse}/${stats.totalRooms} rooms | ${stats.occupancyPct}% occupancy\n`
    })

    text += `\n🍽️ Meal Planning (Scheduled Timings: Breakfast ${config?.breakfastTime || '07:00 થી 08:00 AM'}, Lunch ${config?.lunchTime || '11:30 થી 12:30 PM'}, Dinner ${config?.dinnerTime || '06:30 થી 07:30 PM'})\n`
    mealStats.forEach(({ shortLabel, label, breakfast, lunch, dinner, totalMeals }) => {
      text += `  ${shortLabel} (${label}): 🌅 ${breakfast} Breakfast | 🌞 ${lunch} Lunch | 🌙 ${dinner} Dinner (Total: ${totalMeals})\n`
    })

    text += `\n🏷️ Guests by Family\n`
    Object.entries(guestsByTag).forEach(([tag, guestList]) => {
      const count = guestList.reduce((s, g) => s + g.memberCount, 0)
      text += `  ${tag}: ${guestList.length} groups, ${count} persons\n`
    })

    text += `\n━━━━━━━━━━━━━━\n`
    text += `Total: ${rooms.length} rooms (${totalCapacity} capacity) | ${guests.length} groups (${guests.reduce((s, g) => s + g.memberCount, 0)} persons)\n`

    const ok = await copyToClipboard(text)
  }

  return (
    <div className="space-y-4 pb-4">
      {/* Head Count Per Day */}
      <div className="bg-white rounded-xl shadow-sm p-4">
        <div className="flex items-center gap-2 mb-4">
          <Users size={18} className="text-amber-600" />
          <h3 className="font-semibold text-gray-800">Head Count Per Day</h3>
        </div>
        <div className="space-y-3">
          {dayStats.map(({ dayNum, shortLabel, label, stats }) => (
            <div key={dayNum} className="flex items-center gap-3">
              <div className="w-12 text-xs font-medium text-gray-600 flex-shrink-0">
                {shortLabel}
              </div>
              <div className="flex-1">
                <div className="h-7 bg-gray-100 rounded-full overflow-hidden relative">
                  <div
                    className="h-full bg-amber-500 rounded-full transition-all duration-500 flex items-center justify-end pr-2"
                    style={{
                      width: `${Math.max((stats.totalGuests / maxGuests) * 100, 8)}%`,
                    }}
                  >
                    <span className="text-xs font-bold text-white">
                      {stats.totalGuests}
                    </span>
                  </div>
                </div>
              </div>
              <div className="w-14 text-right text-xs text-gray-500 flex-shrink-0">
                {stats.occupancyPct}%
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Room Utilisation Per Day */}
      <div className="bg-white rounded-xl shadow-sm p-4">
        <div className="flex items-center gap-2 mb-4">
          <BarChart3 size={18} className="text-amber-600" />
          <h3 className="font-semibold text-gray-800">Room Utilisation</h3>
        </div>
        <div className="space-y-3">
          {dayStats.map(({ dayNum, shortLabel, stats }) => (
            <div key={dayNum} className="flex items-center gap-3">
              <div className="w-12 text-xs font-medium text-gray-600 flex-shrink-0">
                {shortLabel}
              </div>
              <div className="flex-1 flex gap-1">
                <div className="flex items-center gap-1 text-xs">
                  <span className="inline-block w-3 h-3 rounded-sm bg-green-500"></span>
                  <span className="text-gray-600">{stats.fullRooms}</span>
                </div>
                <div className="flex items-center gap-1 text-xs">
                  <span className="inline-block w-3 h-3 rounded-sm bg-amber-400"></span>
                  <span className="text-gray-600">{stats.partialRooms}</span>
                </div>
                <div className="flex items-center gap-1 text-xs">
                  <span className="inline-block w-3 h-3 rounded-sm bg-red-300"></span>
                  <span className="text-gray-600">{stats.emptyRooms}</span>
                </div>
              </div>
              <div className="w-20 text-right text-xs text-gray-500 flex-shrink-0">
                {stats.roomsInUse}/{stats.totalRooms} used
              </div>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-4 mt-3 pt-3 border-t border-gray-100 text-xs text-gray-500">
          <div className="flex items-center gap-1">
            <span className="inline-block w-3 h-3 rounded-sm bg-green-500"></span>
            Full
          </div>
          <div className="flex items-center gap-1">
            <span className="inline-block w-3 h-3 rounded-sm bg-amber-400"></span>
            Partial
          </div>
          <div className="flex items-center gap-1">
            <span className="inline-block w-3 h-3 rounded-sm bg-red-300"></span>
            Empty
          </div>
        </div>
      </div>

      {/* Meal Planning */}
      <div className="bg-white rounded-xl shadow-sm p-4">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <UtensilsCrossed size={18} className="text-amber-600" />
            <h3 className="font-semibold text-gray-800">Meal Planning & Headcount</h3>
          </div>
        </div>

        {/* Meal Timings Info Banner */}
        <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl px-3 py-2 mb-3 flex items-center justify-between flex-wrap gap-2 text-xs">
          <div className="flex items-center gap-1.5 text-amber-900 font-bold">
            <Clock size={13} className="text-amber-700" />
            <span>Scheduled Timings:</span>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-semibold text-amber-800 flex-wrap">
            <span>🌅 Breakfast: <span className="font-bold text-gray-900">{config?.breakfastTime || '07:00 થી 08:00 AM'}</span></span>
            <span>•</span>
            <span>🌞 Lunch: <span className="font-bold text-gray-900">{config?.lunchTime || '11:30 થી 12:30 PM'}</span></span>
            <span>•</span>
            <span>🌙 Dinner: <span className="font-bold text-gray-900">{config?.dinnerTime || '06:30 થી 07:30 PM'}</span></span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-200 text-gray-600">
                <th className="text-left py-2 font-bold">Day</th>
                <th className="text-center py-2 font-bold text-amber-700">🌅 Breakfast</th>
                <th className="text-center py-2 font-bold text-orange-700">🌞 Lunch</th>
                <th className="text-center py-2 font-bold text-indigo-700">🌙 Dinner</th>
                <th className="text-center py-2 font-bold text-gray-800">Total / Day</th>
              </tr>
            </thead>
            <tbody>
              {mealStats.map(({ dayNum, shortLabel, label, breakfast, lunch, dinner, totalMeals }) => (
                <tr key={dayNum} className="border-b border-gray-50 hover:bg-amber-50/30 transition-colors">
                  <td className="py-2.5 font-bold text-gray-800">
                    {shortLabel} <span className="text-[10px] font-normal text-gray-400">({label})</span>
                  </td>
                  <td className="py-2.5 text-center font-bold text-gray-700 bg-amber-50/30">
                    {breakfast}
                  </td>
                  <td className="py-2.5 text-center font-bold text-gray-700 bg-orange-50/30">
                    {lunch}
                  </td>
                  <td className="py-2.5 text-center font-bold text-gray-700 bg-indigo-50/30">
                    {dinner}
                  </td>
                  <td className="py-2.5 text-center font-black text-amber-900 bg-gray-50/60">
                    {totalMeals}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-gray-300 font-bold bg-gray-50/80 text-gray-900">
                <td className="py-2.5 px-1 uppercase text-[11px] tracking-wider">Total Servings</td>
                <td className="py-2.5 text-center text-amber-800 font-black">
                  {mealStats.reduce((s, d) => s + d.breakfast, 0)}
                </td>
                <td className="py-2.5 text-center text-orange-800 font-black">
                  {mealStats.reduce((s, d) => s + d.lunch, 0)}
                </td>
                <td className="py-2.5 text-center text-indigo-800 font-black">
                  {mealStats.reduce((s, d) => s + d.dinner, 0)}
                </td>
                <td className="py-2.5 text-center text-amber-950 font-black text-sm bg-amber-100/60">
                  {mealStats.reduce((s, d) => s + d.totalMeals, 0)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Guests by Family Tag */}
      <div className="bg-white rounded-xl shadow-sm p-4">
        <div className="flex items-center gap-2 mb-4">
          <Users size={18} className="text-amber-600" />
          <h3 className="font-semibold text-gray-800">Guests by Family</h3>
        </div>
        <div className="space-y-3">
          {Object.entries(guestsByTag).map(([tag, guestList]) => {
            const totalMembers = guestList.reduce((s, g) => s + g.memberCount, 0)
            return (
              <div key={tag} className="border border-gray-100 rounded-lg p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-gray-800">
                    🏷️ {tag}
                  </span>
                  <span className="text-xs text-gray-500">
                    {guestList.length} groups · {totalMembers} persons
                  </span>
                </div>
                <div className="space-y-1">
                  {guestList.map((g) => (
                    <div
                      key={g.id}
                      className="flex items-center justify-between text-xs text-gray-600"
                    >
                      <span>
                        {g.name}{' '}
                        <span className="text-gray-400">({g.memberCount})</span>
                      </span>
                      <span className="text-gray-400">
                        Day {g.arrivalDay}→{g.departureDay}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Room Allocation Matrix */}
      <div className="bg-white rounded-xl shadow-sm p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-gray-800">Room × Day Matrix</h3>
          <button
            onClick={handleCopyReport}
            className="flex items-center gap-1 px-2 py-1 text-xs text-amber-600 bg-amber-50 rounded-lg hover:bg-amber-100"
          >
            <Copy size={12} />
            Copy Report
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-2 font-medium text-gray-500 sticky left-0 bg-white">
                  Room
                </th>
                {days.map((day) => (
                  <th
                    key={day.dayNum}
                    className="text-center py-2 font-medium text-gray-500 min-w-[40px]"
                  >
                    D{day.dayNum}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rooms.map((room) => {
                const dayMap = occupancyMap.get(room.id)
                return (
                  <tr key={room.id} className="border-b border-gray-50">
                    <td className="py-1.5 font-medium text-gray-700 sticky left-0 bg-white">
                      {room.number}
                    </td>
                    {days.map((day) => {
                      const entry = dayMap?.get(day.dayNum)
                      const total = entry?.total || 0
                      const pct = room.capacity > 0 ? total / room.capacity : 0
                      return (
                        <td key={day.dayNum} className="py-1.5 text-center">
                          <span
                            className={`inline-block w-7 h-5 rounded text-xs leading-5 font-medium ${
                              pct >= 1
                                ? 'bg-green-100 text-green-700'
                                : pct > 0
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-gray-50 text-gray-400'
                            }`}
                          >
                            {total > 0 ? total : '-'}
                          </span>
                        </td>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
