import { CheckSquare, Gauge, Images, LogOut, UserRound, UsersRound, Utensils } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import { useAuth } from '../auth/AuthProvider'
import { CameraControl } from '../features/camera/CameraControl'
import { ControlLink } from './ControlPage'

export function SettingsPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  async function signOut() {
    await auth.logout()
    void navigate('/login')
  }
  return (
    <main className="settings-page page-shell">
      <ControlLink />
      <header className="page-header">
        <div>
          <p className="auth-eyebrow">{auth.user?.household.name}</p>
          <h1>Einstellungen</h1>
          <p>Persönlich, übersichtlich und für euren Haushalt.</p>
        </div>
        <Link className="quiet-button" to="/dashboard">
          <Gauge />
          Dashboard
        </Link>
      </header>
      <div className="settings-card-grid">
        <CameraControl />
        <Link className="settings-card" to="/account">
          <UserRound />
          <div>
            <h2>Mein Konto</h2>
            <p>Anzeigename, Passwort und Sitzungen verwalten</p>
          </div>
        </Link>
        <Link className="settings-card" to="/settings/tasks">
          <CheckSquare />
          <div>
            <h2>Aufgaben</h2>
            <p>Gemeinsame Aufgaben verwalten</p>
          </div>
        </Link>
        <Link className="settings-card" to="/settings/photos">
          <Images />
          <div>
            <h2>Fotos</h2>
            <p>Familienfotos hochladen und verwalten</p>
          </div>
        </Link>
        <Link className="settings-card" to="/settings/meal-plan">
          <Utensils />
          <div>
            <h2>Essensplan</h2>
            <p>Essensplan hochladen und verwalten</p>
          </div>
        </Link>
        {auth.user?.role === 'admin' && (
          <Link className="settings-card" to="/settings/users">
            <UsersRound />
            <div>
              <h2>Benutzerverwaltung</h2>
              <p>Konten, Rollen und Zugänge der Familie verwalten</p>
            </div>
          </Link>
        )}
        <button className="settings-card settings-card--button" onClick={() => void signOut()}>
          <LogOut />
          <div>
            <h2>Abmelden</h2>
            <p>Diese Sitzung sicher beenden</p>
          </div>
        </button>
      </div>
    </main>
  )
}
