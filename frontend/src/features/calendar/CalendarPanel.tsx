import { CalendarRange, ChevronLeft, ChevronRight, Monitor } from 'lucide-react'
import { useMemo, useState } from 'react'

import { Card } from '../../components/Card'
import { useMinuteClock } from '../../hooks/useMinuteClock'
import type { CalendarResponse, CalendarView, WeatherResponse } from '../../types/api'
import { Agenda } from './Agenda'
import { firstOfMonth, groupDates, monday, noon, offsetMonth } from './calendarDays'
import { addDateDays, dateKey } from './dateUtils'
import { DayEventsDialog } from './DayEventsDialog'
import { DayView } from './DayView'
import { MonthCalendar } from './MonthCalendar'
import { useCalendarDisplay } from './useCalendarDisplay'
import { WeekView } from './WeekView'

const labels = { day: 'Tag', week: 'Woche', month: 'Monat', agenda: 'Agenda' }
const shortDate = new Intl.DateTimeFormat('de-DE', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})
const longDate = new Intl.DateTimeFormat('de-DE', {
  weekday: 'short',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
})
const updated = new Intl.DateTimeFormat('de-DE', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Berlin',
})

export function CalendarPanel({
  calendar,
  weather,
  remote = false,
}: {
  calendar: CalendarResponse
  weather: WeatherResponse
  remote?: boolean
}) {
  const clock = useMinuteClock()
  const today = dateKey(clock)
  const { selection, choose, message, saving, show } = useCalendarDisplay(remote)
  const groups = useMemo(() => groupDates(calendar.events), [calendar.events])
  const [detail, setDetail] = useState<string | null>(null)
  const min = firstOfMonth(today)
  const max = addDateDays(offsetMonth(today, 3), -1)
  const { view } = selection
  const anchor =
    selection.anchor && selection.anchor >= min && selection.anchor <= max
      ? selection.anchor
      : today
  const move = (date: string | null) => choose({ view, anchor: date === today ? null : date })
  const open = (date: string) => {
    if (date < min || date > max) setDetail(date)
    else choose({ view: 'day', anchor: date === today ? null : date })
  }
  const week = view === 'week'
  const start = week ? monday(anchor) : anchor
  const end = week ? addDateDays(start, 6) : anchor
  const sidebar = view === 'agenda' || view === 'day'
  const title = week
    ? shortDate.format(noon(start)) + ' – ' + shortDate.format(noon(end))
    : longDate.format(noon(anchor))
  return (
    <Card className={'calendar-card calendar-' + view} aria-labelledby="calendar-title">
      <header className="calendar-header">
        <div>
          <div className="card-eyebrow">
            <CalendarRange aria-hidden="true" />
            {calendar.meta.demo_mode
              ? 'Demokalender'
              : 'Berlin · Stand ' + updated.format(new Date(calendar.meta.updated_at)) + ' Uhr'}
          </div>
          <h2 id="calendar-title">Familienkalender</h2>
        </div>
        <nav className="view-switch" aria-label="Kalenderansicht">
          {(Object.keys(labels) as CalendarView[]).map((key) => (
            <button
              type="button"
              key={key}
              aria-pressed={key === view}
              className={key === view ? 'is-active' : ''}
              onClick={() =>
                choose({
                  view: key,
                  anchor: key === 'agenda' && anchor < today ? null : selection.anchor,
                })
              }
            >
              {labels[key]}
            </button>
          ))}
        </nav>
      </header>
      {remote && (
        <button
          type="button"
          disabled={saving}
          className="primary-button show-display"
          onClick={show}
        >
          <Monitor />
          {saving ? 'Wird gespeichert …' : 'Auf Küchendisplay zeigen'}
        </button>
      )}
      {message && (
        <small
          className={message === 'error' ? 'calendar-warning' : 'display-message'}
          role="status"
        >
          {message === 'error'
            ? 'Ansicht konnte nicht übertragen werden.'
            : 'Ansicht für das Küchendisplay gespeichert.'}
        </small>
      )}
      {calendar.sources
        .filter((source) => source.stale)
        .map((source) => (
          <small className="calendar-warning" key={source.id}>
            {source.name} · Stand nicht aktuell
          </small>
        ))}
      <div className={'calendar-content' + (sidebar ? '' : ' calendar-wide')}>
        <div className="calendar-agenda">
          {(week || view === 'day') && (
            <nav className="date-nav" aria-label="Zeitraum">
              <button
                type="button"
                aria-label={week ? 'Vorherige Woche' : 'Vorheriger Tag'}
                disabled={start <= min}
                onClick={() => move(addDateDays(start, -1))}
              >
                <ChevronLeft />
              </button>
              <strong>{title}</strong>
              <button
                type="button"
                aria-label={week ? 'Nächste Woche' : 'Nächster Tag'}
                disabled={end >= max}
                onClick={() => move(addDateDays(end, 1))}
              >
                <ChevronRight />
              </button>
              <button type="button" onClick={() => move(null)}>
                Heute
              </button>
            </nav>
          )}
          {view === 'day' && (
            <DayView key={anchor} date={anchor} groups={groups} max={max} open={open} />
          )}
          {week && (
            <WeekView date={anchor} today={today} groups={groups} min={min} max={max} open={open} />
          )}
          {view === 'month' && (
            <MonthCalendar
              expanded
              today={today}
              anchor={anchor}
              groups={groups}
              open={open}
              move={move}
            />
          )}
          {view === 'agenda' && (
            <Agenda
              events={calendar.events}
              forecast={weather.data.forecast}
              startDate={anchor < today ? today : anchor}
              onNavigate={move}
              maxDate={max}
            />
          )}
        </div>
        <aside className="calendar-side">
          {sidebar && (
            <MonthCalendar key={anchor} today={today} anchor={anchor} groups={groups} open={open} />
          )}
          <div className="calendar-legend" aria-label="Kalenderlegende">
            {calendar.sources.map((source) => (
              <span key={source.id}>
                <i style={{ backgroundColor: source.color }} />
                {source.name}
              </span>
            ))}
          </div>
        </aside>
      </div>
      {detail && (
        <DayEventsDialog
          date={detail}
          events={groups.get(detail) ?? []}
          onClose={() => setDetail(null)}
        />
      )}
    </Card>
  )
}
