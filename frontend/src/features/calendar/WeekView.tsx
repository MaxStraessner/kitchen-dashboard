import { useState } from 'react'

import type { CalendarEvent } from '../../types/api'
import { monday, noon, type Groups } from './calendarDays'
import { addDateDays, dashboardTimeZone, dateKey, eventTimeLabel } from './dateUtils'

const dayName = new Intl.DateTimeFormat('de-DE', {
  weekday: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})
const clock = new Intl.DateTimeFormat('de-DE', {
  timeZone: dashboardTimeZone,
  hour: '2-digit',
  minute: '2-digit',
})
function minutes(iso: string, day: string) {
  const instant = new Date(iso)
  const key = dateKey(instant)
  if (key < day) return 0
  if (key > day) return 1440
  const [hour, minute] = clock.format(instant).split(':').map(Number)
  return (hour ?? 0) * 60 + (minute ?? 0)
}

// Split each cluster of overlapping appointments into side-by-side columns.
function positions(events: CalendarEvent[], key: string) {
  const slots = events
    .filter((e) => !e.allDay)
    .map((event) => {
      const start = minutes(event.start, key)
      const end = Math.min(1440, Math.max(start + 35, minutes(event.end, key)))
      return { start, end, event, column: 0, width: 1 }
    })
    .sort((a, b) => a.start - b.start)
  let ends: number[] = []
  let cluster: typeof slots = []
  for (const slot of slots) {
    if (ends.every((end) => end <= slot.start)) {
      ends = []
      cluster = []
    }
    const free = ends.findIndex((end) => end <= slot.start)
    slot.column = free < 0 ? ends.length : free
    ends[slot.column] = slot.end
    cluster.push(slot)
    for (const entry of cluster) entry.width = ends.length
  }
  return slots
}

export function WeekView({
  date,
  today,
  min,
  max,
  groups,
  open,
}: {
  date: string
  today: string
  min: string
  max: string
  groups: Groups
  open: (key: string) => void
}) {
  const [grid, setGrid] = useState(false)
  const days = Array.from({ length: 7 }, (_, i) => {
    const key = addDateDays(monday(date), i)
    const events = groups.get(key) ?? []
    return { key, all: events.filter((e) => e.allDay), slots: positions(events, key) }
  })
  const slots = days.flatMap((day) => day.slots)
  const first = Math.min(7, ...slots.map((s) => Math.floor(s.start / 60)))
  const last = Math.max(21, ...slots.map((s) => Math.ceil(s.end / 60)))
  const hours = Array.from({ length: last - first }, (_, i) => i + first)
  const percent = (minute: number) => String(((minute / 60 - first) / hours.length) * 100) + '%'
  const hasAll = days.some((day) => day.all.length)
  return (
    <>
      <button className="week-format" type="button" onClick={() => setGrid(!grid)}>
        {grid ? 'Als Wochenliste anzeigen' : 'Als Stundenraster anzeigen'}
      </button>
      {!grid && (
        <div className="week-mobile">
          {days.map(({ key }) => {
            const events = groups.get(key) ?? []
            return (
              <button
                type="button"
                key={key}
                aria-current={key === today ? 'date' : undefined}
                onClick={() => open(key)}
              >
                <strong>{dayName.format(noon(key))}</strong>
                <span>
                  {events.length === 0
                    ? 'Frei'
                    : events.map((event) => (
                        <span key={event.id} style={{ borderColor: event.color }}>
                          <time>{eventTimeLabel(event, key)}</time> {event.title}
                        </span>
                      ))}
                </span>
              </button>
            )
          })}
        </div>
      )}
      <div className={'week-scroll' + (grid ? ' show-grid' : '')} aria-label="Wochenübersicht">
        <div className="week-grid">
          <div className="week-line week-head">
            <span />
            {days.map(({ key }) => (
              <button
                type="button"
                key={key}
                aria-current={key === today ? 'date' : undefined}
                disabled={key < min || key > max}
                onClick={() => open(key)}
              >
                {dayName.format(noon(key))}
              </button>
            ))}
          </div>
          {hasAll && (
            <div className="week-line week-all">
              <small>
                Ganz-
                <br />
                tägig
              </small>
              {days.map(({ key, all }) => (
                <div key={key}>
                  {all.length > 0 && (
                    <button
                      type="button"
                      style={{ borderColor: all[0]?.color }}
                      onClick={() => open(key)}
                    >
                      {all[0]?.title}
                      {all.length > 1 ? ' +' + String(all.length - 1) : ''}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
          <div
            className="week-line week-body"
            style={{ minHeight: String(hours.length * 46) + 'px' }}
          >
            <div className="week-hours">
              {hours.map((h) => (
                <small key={h}>{String(h).padStart(2, '0')}:00</small>
              ))}
            </div>
            {days.map(({ key, slots: entries }) => (
              <div
                key={key}
                className={'week-column' + (key === today ? ' current' : '')}
                style={{ backgroundSize: '100% ' + String(100 / hours.length) + '%' }}
              >
                {entries.map(({ event, start, end, column, width }) => (
                  <button
                    type="button"
                    key={event.id}
                    aria-label={eventTimeLabel(event, key) + ' · ' + event.title}
                    title={eventTimeLabel(event, key) + ' · ' + event.title}
                    onClick={() => open(key)}
                    style={{
                      top: percent(start),
                      height: String(((end - start) / 60 / hours.length) * 100) + '%',
                      left: String((column / width) * 100) + '%',
                      width: String(100 / width) + '%',
                      borderColor: event.color,
                      backgroundColor: 'color-mix(in srgb, ' + event.color + ' 20%, #111923)',
                    }}
                  >
                    <time>{eventTimeLabel(event, key)}</time>
                    <span>{event.title}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  )
}
