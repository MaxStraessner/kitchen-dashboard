import {
  ArrowLeft,
  CalendarDays,
  Camera,
  ChevronRight,
  Images,
  ListChecks,
  Monitor,
  Settings,
  ShoppingBasket,
  Utensils,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import { useAuth } from '../auth/AuthProvider'
import { CalendarPanel } from '../features/calendar/CalendarPanel'
import {
  dashboardTimeZone,
  dateKey,
  eventDateKeys,
  eventTimeLabel,
} from '../features/calendar/dateUtils'
import { ShoppingPreviewCard } from '../features/shopping-preview/ShoppingPreviewCard'
import { useDashboard } from '../hooks/useDashboard'
import { useMinuteClock } from '../hooks/useMinuteClock'

const actions = [
  {
    to: '/settings/meal-plan',
    icon: Utensils,
    title: 'Essensplan',
    detail: 'Bild ändern',
    color: 'amber',
  },
  {
    to: '/settings/tasks',
    icon: ListChecks,
    title: 'Aufgaben',
    detail: 'To-dos & Todoist',
    color: 'green',
  },
  {
    to: '/shopping',
    icon: ShoppingBasket,
    title: 'Einkaufsliste',
    detail: 'Bring!',
    color: 'blue',
  },
  {
    to: '/settings/photos',
    icon: Images,
    title: 'Fotos',
    detail: 'Galerie verwalten',
    color: 'violet',
  },
] as const

export function ControlPage() {
  const { user } = useAuth()
  const { data, loading, offline } = useDashboard()
  const now = useMinuteClock()
  const today = dateKey(now)
  const upcoming = data.calendar.events
    .filter((e) => !e.cancelled && !e.allDay && new Date(e.end) > now)
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))[0]
  const day = upcoming && eventDateKeys(upcoming)[0]
  const date = new Intl.DateTimeFormat('de-DE', {
    timeZone: dashboardTimeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(now)
  return (
    <main className="controls-home">
      <header>
        <div>
          <p>{user?.household.name}</p>
          <h1>Hallo, {user?.displayName}</h1>
        </div>
        <Link to="/settings" aria-label="Einstellungen öffnen">
          <Settings />
        </Link>
      </header>
      <Link to="/calendar" className="controls-calendar">
        <span>
          <CalendarDays />
          Familienkalender <ChevronRight />
        </span>
        <strong>{date}</strong>
        <small>
          {loading ? (
            'Termine werden geladen …'
          ) : offline ? (
            'Kalender nicht erreichbar'
          ) : upcoming && day ? (
            <>
              {day === today
                ? 'Heute'
                : new Intl.DateTimeFormat('de-DE', {
                    timeZone: dashboardTimeZone,
                    day: '2-digit',
                    month: '2-digit',
                  }).format(new Date(upcoming.start))}{' '}
              · {eventTimeLabel(upcoming, day)} Uhr · {upcoming.title}
            </>
          ) : (
            'Keine weiteren Termine mit Uhrzeit'
          )}
        </small>
        <span>
          Ansicht wählen und anzeigen <Monitor />
        </span>
      </Link>
      <nav aria-label="Schnellzugriff">
        {actions.map(({ to, icon: Icon, title, detail, color }) => (
          <Link key={to} to={to}>
            <Icon style={{ color: 'var(--color-' + color + ')' }} />
            <strong>{title}</strong>
            <small>{detail}</small>
          </Link>
        ))}
      </nav>
      <footer>
        <Link to="/settings#camera">
          <Camera /> Kamera steuern <ChevronRight />
        </Link>
        <Link to="/dashboard">
          <Monitor /> Dashboard öffnen <ChevronRight />
        </Link>
      </footer>
    </main>
  )
}

export function ControlLink() {
  return (
    <Link className="control-link" to="/control">
      <ArrowLeft /> Steuerung
    </Link>
  )
}

export function CalendarPage() {
  const { data, offline, loading } = useDashboard()
  return (
    <main className="control-detail">
      <ControlLink />
      {loading && <p role="status">Termine werden geladen …</p>}
      {offline && <p role="alert">Kalender momentan nicht erreichbar.</p>}
      <CalendarPanel calendar={data.calendar} weather={data.weather} remote />
    </main>
  )
}

export function ShoppingPage() {
  return (
    <main className="control-detail">
      <ControlLink />
      <ShoppingPreviewCard />
    </main>
  )
}
