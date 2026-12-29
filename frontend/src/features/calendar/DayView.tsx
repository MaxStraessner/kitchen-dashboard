import { addDateDays, dashboardTimeZone, dateKey, eventDateKeys, eventTimeLabel } from './dateUtils'
import { noon, type Groups } from './calendarDays'

const weekday = new Intl.DateTimeFormat('de-DE', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})
const time = new Intl.DateTimeFormat('de-DE', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: dashboardTimeZone,
})

export function DayView({
  date,
  groups,
  max,
  open,
}: {
  date: string
  groups: Groups
  max: string
  open: (day: string) => void
}) {
  const events = groups.get(date) ?? []
  const next = Array.from({ length: 6 }, (_, i) => addDateDays(date, i + 1)).filter(
    (key) => key <= max,
  )
  return (
    <div className="day-scroll">
      <div className="day-timeline">
        {!events.length && <p>Keine Termine an diesem Tag</p>}
        {events.map((e) => {
          const endDay = e.allDay ? (eventDateKeys(e).at(-1) ?? date) : dateKey(new Date(e.end))
          const sameDay = !e.allDay && endDay === dateKey(new Date(e.start))
          return (
            <article key={e.id} style={{ borderColor: e.color }}>
              <time>
                {eventTimeLabel(e, date)}
                {sameDay && <small>bis {time.format(new Date(e.end))}</small>}
                {endDay > date && (
                  <small>
                    bis {weekday.format(noon(endDay))}
                    {!e.allDay && ' · ' + time.format(new Date(e.end))}
                  </small>
                )}
              </time>
              <div>
                <h3>{e.title}</h3>
                <p>
                  <i style={{ background: e.color }} />
                  {e.calendarName}
                  {e.location ? ' · ' + e.location : ''}
                </p>
                {e.description && (
                  <details>
                    <summary>Beschreibung</summary>
                    <p>{e.description}</p>
                  </details>
                )}
              </div>
            </article>
          )
        })}
      </div>
      {next.length > 0 && (
        <div className="day-outlook">
          <h3>Die nächsten Tage</h3>
          {next.map((key) => {
            const items = groups.get(key) ?? []
            return (
              <button key={key} type="button" onClick={() => open(key)}>
                <strong>{weekday.format(noon(key))}</strong>
                <span>
                  {items.length
                    ? items.slice(0, 2).map((e) => (
                        <span key={e.id}>
                          <i style={{ background: e.color }} />
                          {!e.allDay && eventTimeLabel(e, key) + ' '}
                          {e.title}
                        </span>
                      ))
                    : 'Frei'}
                </span>
                {items.length > 2 && <small>+{items.length - 2}</small>}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
