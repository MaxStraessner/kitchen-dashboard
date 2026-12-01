import {
  ArrowLeft,
  KeyRound,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserRound,
  X,
} from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'

import { authApi } from '../auth/AuthApiClient'
import { useAuth } from '../auth/AuthProvider'
import type { AdminUser, Role } from '../auth/types'
import { ModalDialog } from '../components/ModalDialog'
import { ApiError } from '../services/api'

const emptyForm = {
  displayName: '',
  username: '',
  role: 'member' as Role,
  password: '',
  passwordConfirmation: '',
}

export function UsersPage() {
  const { user: currentUser } = useAuth()
  const [users, setUsers] = useState<AdminUser[]>([])
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<AdminUser | null>(null)
  const [editForm, setEditForm] = useState({ displayName: '', username: '' })
  const [resetTarget, setResetTarget] = useState<AdminUser | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function load() {
    try {
      setUsers(await authApi.users())
    } catch (reason) {
      setError(
        reason instanceof ApiError ? reason.message : 'Benutzer konnten nicht geladen werden.',
      )
    }
  }
  useEffect(() => {
    void load()
  }, [])

  async function create(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (form.password !== form.passwordConfirmation)
      return setError('Die Passwörter stimmen nicht überein.')
    try {
      await authApi.createUser({ ...form, isActive: true })
      setForm(emptyForm)
      setCreating(false)
      setMessage('Benutzer wurde angelegt.')
      await load()
    } catch (reason) {
      setError(
        reason instanceof ApiError ? reason.message : 'Benutzer konnte nicht angelegt werden.',
      )
    }
  }
  async function update(user: AdminUser, changes: Parameters<typeof authApi.updateUser>[1]) {
    setError('')
    setMessage('')
    if (changes.isActive === false && !window.confirm(`${user.displayName} wirklich deaktivieren?`))
      return
    try {
      await authApi.updateUser(user.id, changes)
      setMessage('Benutzer wurde aktualisiert.')
      await load()
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : 'Änderung fehlgeschlagen.')
    }
  }
  async function remove(user: AdminUser) {
    setError('')
    setMessage('')
    const confirmed = window.confirm(
      `${user.displayName} (@${user.username}) endgültig aus diesem Haushalt löschen? ` +
        'Das Konto wird deaktiviert; Aufgaben und Fotos bleiben erhalten.',
    )
    if (!confirmed) return
    try {
      await authApi.deleteUser(user.id)
      setMessage('Benutzer wurde gelöscht.')
      await load()
    } catch (reason) {
      setError(
        reason instanceof ApiError ? reason.message : 'Benutzer konnte nicht gelöscht werden.',
      )
    }
  }
  async function saveEdit(event: FormEvent) {
    event.preventDefault()
    if (!editing) return
    await update(editing, editForm)
    setEditing(null)
  }

  return (
    <main className="page-shell users-page">
      <header className="page-header">
        <div>
          <p className="auth-eyebrow">Administration</p>
          <h1>Benutzerverwaltung</h1>
          <p>Konten und Rollen eures Haushalts.</p>
        </div>
        <div className="header-actions">
          <Link className="quiet-button" to="/settings">
            <ArrowLeft />
            Einstellungen
          </Link>
          <button className="primary-button inline-button" onClick={() => setCreating(true)}>
            <Plus />
            Benutzer hinzufügen
          </button>
        </div>
      </header>
      {(message || error) && (
        <p
          className={error ? 'form-error status-message' : 'form-success status-message'}
          role="status"
        >
          {error || message}
        </p>
      )}
      <div className="user-list">
        {users.map((user) => (
          <article className={`user-card ${!user.isActive ? 'is-inactive' : ''}`} key={user.id}>
            <div className="user-avatar">
              <UserRound />
            </div>
            <div className="user-copy">
              <h2>{user.displayName}</h2>
              <p>@{user.username}</p>
              <div className="user-badges">
                <span>{user.role === 'admin' ? 'Administrator' : 'Mitglied'}</span>
                <span className={user.isActive ? 'is-active' : ''}>
                  {user.isActive ? 'Aktiv' : 'Deaktiviert'}
                </span>
                {user.mustChangePassword && <span>Passwortänderung erforderlich</span>}
              </div>
              <small>
                Letzte Anmeldung:{' '}
                {user.lastLoginAt
                  ? new Intl.DateTimeFormat('de-DE', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    }).format(new Date(user.lastLoginAt))
                  : 'Noch nie'}
              </small>
            </div>
            <div className="user-actions">
              <button
                className="quiet-button"
                onClick={() => {
                  setEditing(user)
                  setEditForm({ displayName: user.displayName, username: user.username })
                }}
              >
                <Pencil />
                Benutzer bearbeiten
              </button>
              <button
                className="quiet-button"
                onClick={() =>
                  void update(user, { role: user.role === 'admin' ? 'member' : 'admin' })
                }
              >
                <ShieldCheck />
                {user.role === 'admin' ? 'Zum Mitglied' : 'Zum Administrator'}
              </button>
              <button className="quiet-button" onClick={() => setResetTarget(user)}>
                <KeyRound />
                Passwort zurücksetzen
              </button>
              <button
                className="quiet-button"
                onClick={() =>
                  void authApi
                    .revokeSessions(user.id)
                    .then(() => setMessage('Sitzungen wurden widerrufen.'))
                }
              >
                <RefreshCw />
                Sitzungen widerrufen
              </button>
              <button
                className={`quiet-button ${user.isActive ? 'quiet-button--danger' : ''}`}
                onClick={() => void update(user, { isActive: !user.isActive })}
              >
                <Power />
                {user.isActive ? 'Deaktivieren' : 'Aktivieren'}
              </button>
              <button
                className="quiet-button quiet-button--danger"
                disabled={user.id === currentUser?.id}
                title={
                  user.id === currentUser?.id
                    ? 'Das eigene Administratorkonto kann nicht gelöscht werden.'
                    : undefined
                }
                onClick={() => void remove(user)}
              >
                <Trash2 />
                Profil löschen
              </button>
            </div>
          </article>
        ))}
      </div>
      {creating && (
        <div className="sheet-backdrop">
          <form className="user-dialog" onSubmit={(event) => void create(event)}>
            <header>
              <div>
                <p className="auth-eyebrow">Neues Konto</p>
                <h2>Benutzer hinzufügen</h2>
              </div>
              <button
                type="button"
                aria-label="Dialog schließen"
                onClick={() => setCreating(false)}
              >
                <X />
              </button>
            </header>
            <label>
              Anzeigename
              <input
                required
                maxLength={80}
                value={form.displayName}
                onChange={(e) => setForm({ ...form, displayName: e.target.value })}
              />
            </label>
            <label>
              Benutzername
              <input
                required
                minLength={3}
                maxLength={32}
                pattern="[A-Za-z0-9._-]+"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
              />
            </label>
            <label>
              Rolle
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as Role })}
              >
                <option value="member">Mitglied</option>
                <option value="admin">Administrator</option>
              </select>
            </label>
            <label>
              Vorläufiges Passwort
              <input
                required
                minLength={12}
                maxLength={128}
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </label>
            <label>
              Passwort bestätigen
              <input
                required
                minLength={12}
                maxLength={128}
                type="password"
                value={form.passwordConfirmation}
                onChange={(e) => setForm({ ...form, passwordConfirmation: e.target.value })}
              />
            </label>
            <p className="auth-hint">
              Der Benutzer muss das vorläufige Passwort bei der ersten Anmeldung ändern.
            </p>
            <button className="primary-button">Benutzer speichern</button>
          </form>
        </div>
      )}
      {editing && (
        <div className="sheet-backdrop">
          <form className="user-dialog" onSubmit={(event) => void saveEdit(event)}>
            <header>
              <div>
                <p className="auth-eyebrow">Konto bearbeiten</p>
                <h2>{editing.displayName}</h2>
              </div>
              <button
                type="button"
                aria-label="Bearbeiten schließen"
                onClick={() => setEditing(null)}
              >
                <X />
              </button>
            </header>
            <label>
              Anzeigename
              <input
                required
                maxLength={80}
                value={editForm.displayName}
                onChange={(event) => setEditForm({ ...editForm, displayName: event.target.value })}
              />
            </label>
            <label>
              Benutzername
              <input
                required
                minLength={3}
                maxLength={32}
                pattern="[A-Za-z0-9._-]+"
                value={editForm.username}
                onChange={(event) => setEditForm({ ...editForm, username: event.target.value })}
              />
            </label>
            <button className="primary-button">Änderungen speichern</button>
          </form>
        </div>
      )}
      {resetTarget && (
        <PasswordResetDialog
          user={resetTarget}
          onClose={(saved) => {
            setResetTarget(null)
            if (saved) {
              setError('')
              setMessage(`Vorläufiges Passwort für ${resetTarget.displayName} wurde gesetzt.`)
              void load()
            }
          }}
        />
      )}
    </main>
  )
}

function PasswordResetDialog({
  user,
  onClose,
}: {
  user: AdminUser
  onClose: (saved: boolean) => void
}) {
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  function generate() {
    const bytes = crypto.getRandomValues(new Uint8Array(12))
    const next = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
    setPassword(next)
    setConfirmation(next)
    setError('')
  }

  async function reset(event: FormEvent) {
    event.preventDefault()
    if (saving || saved) return
    if (password !== confirmation) return setError('Die Passwörter stimmen nicht überein.')
    setSaving(true)
    setError('')
    try {
      await authApi.resetPassword(user.id, password, confirmation)
      setSaved(true)
      setConfirmation('')
    } catch (reason) {
      setError(
        reason instanceof ApiError ? reason.message : 'Passwort konnte nicht zurückgesetzt werden.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <ModalDialog
      title={`Passwort für ${user.displayName}`}
      className="user-dialog"
      onClose={() => {
        if (!saving) onClose(saved)
      }}
    >
      {saved ? (
        <>
          <p>
            Gib dieses Passwort mit dem Anmeldenamen <strong>{user.username}</strong> weiter. Es
            wird nur hier angezeigt. Bei der nächsten Anmeldung wird ein eigenes Passwort
            festgelegt.
          </p>
          <label>
            Neues vorläufiges Passwort
            <input readOnly value={password} onFocus={(event) => event.target.select()} />
          </label>
          <button className="primary-button" onClick={() => onClose(true)}>
            Fertig
          </button>
        </>
      ) : (
        <form className="password-reset-form" onSubmit={(event) => void reset(event)}>
          <p>
            Für @{user.username} kannst du ein vorläufiges Passwort vergeben. Nach dem Speichern
            kannst du es ablesen oder kopieren.
          </p>
          <button className="quiet-button" type="button" disabled={saving} onClick={generate}>
            Passwort generieren
          </button>
          <label>
            Vorläufiges Passwort
            <input
              required
              minLength={12}
              maxLength={128}
              type="password"
              autoComplete="new-password"
              disabled={saving}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          <label>
            Passwort bestätigen
            <input
              required
              minLength={12}
              maxLength={128}
              type="password"
              autoComplete="new-password"
              disabled={saving}
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
            />
          </label>
          <p className="auth-hint">
            Beim Zurücksetzen werden alle Sitzungen dieses Kontos beendet.
          </p>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button className="primary-button" disabled={saving}>
            Vorläufiges Passwort setzen
          </button>
        </form>
      )}
    </ModalDialog>
  )
}
