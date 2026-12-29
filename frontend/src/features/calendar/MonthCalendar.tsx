import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'

import { addDateDays, eventTimeLabel } from './dateUtils'
import { firstOfMonth, monthGrid, noon, offsetMonth, type Groups } from './calendarDays'

const monthYear = new Intl.DateTimeFormat('de-DE', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})
const weekdays = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

export function MonthCalendar({
  groups,
  today,
  anchor,
  open,
  expanded = false,
  move,
}: {
  groups: Groups
  today: string
  anchor: string
  open: (date: string) => void
  expanded?: boolean
  move?: (date: string | null) => void
}) {
  const [offset, setOffset] = useState(0)
  const min = firstOfMonth(today)
  const max = offsetMonth(today, 2)
  const last = addDateDays(offsetMonth(max, 1), -1)
  const target = offsetMonth(anchor, offset)
  const first = target < min ? min : target > max ? max : target
  const days = monthGrid(first)
  function change(amount: number) {
    if (move) move(offsetMonth(first, amount))
    else setOffset(offset + amount)
  }

  return (
    <section
      className={'month-calendar' + (expanded ? ' month-large' : '')}
      aria-label="Monatskalender"
    >
      <header>
        <h3>{monthYear.format(noon(first))}</h3>
        <div className="month-nav" aria-label="Monatsnavigation">
          {move && (
            <button type="button" className="month-today" onClick={() => move(null)}>
              Heute
            </button>
          )}
          <button
            type="button"
            disabled={first <= min}
            onClick={() => change(-1)}
            aria-label="Vorheriger Monat"
          >
            <ChevronLeft />
          </button>
          <button
            type="button"
            disabled={first >= max}
            onClick={() => change(1)}
            aria-label="Nächster Monat"
          >
            <ChevronRight />
          </button>
        </div>
      </header>
      <div className="month-grid month-weekdays">
        {weekdays.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div className="month-grid month-days">
        {days.map((key) => {
          const events = groups.get(key) ?? []
          const colors = [...new Set(events.map((e) => e.color))]
          return (
            <button
              key={key}
              type="button"
              onClick={() => open(key)}
              disabled={key < min || key > last}
              aria-label={key + ' · ' + String(events.length) + ' Termine'}
              aria-current={key === today ? 'date' : undefined}
              className={[
                firstOfMonth(key) !== first ? 'is-outside' : '',
                key === today ? 'is-today' : '',
                key === anchor ? 'is-selected' : '',
              ].join(' ')}
            >
              <strong>{noon(key).getUTCDate()}</strong>
              {expanded &&
                events.slice(0, 2).map((event) => (
                  <span className="month-entry" key={event.id} style={{ borderColor: event.color }}>
                    {!event.allDay && eventTimeLabel(event, key) + ' '}
                    {event.title}
                  </span>
                ))}
              {expanded && events.length > 2 && <small>+{events.length - 2}</small>}
              <span className="month-event-dots" aria-hidden="true">
                {colors.slice(0, 4).map((color) => (
                  <i key={color} style={{ backgroundColor: color }} />
                ))}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
