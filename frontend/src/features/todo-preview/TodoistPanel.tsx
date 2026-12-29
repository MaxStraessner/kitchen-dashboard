import { Circle, ListChecks, Plus } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

import { Card } from '../../components/Card'
import { useTodoist } from '../../hooks/useTodoist'
import { todoistApi } from '../../services/api'

export function TodoistPanel() {
  const { data, offline, refresh } = useTodoist()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [projects, setProjects] = useState<{ id: string; name: string }[] | null>(null)
  const [selected, setSelected] = useState('')
  const [title, setTitle] = useState('')
  const callback = useRef(false)
  const { search, pathname } = useLocation()
  const navigate = useNavigate()
  const secure = window.location.protocol === 'https:' || window.location.hostname === 'localhost'
  const run = useCallback(
    async (action: () => Promise<void>) => {
      setBusy(true)
      setError('')
      try {
        await action()
        await refresh()
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : 'Todoist ist gerade nicht erreichbar.')
      } finally {
        setBusy(false)
      }
    },
    [refresh],
  )

  useEffect(() => {
    const params = new URLSearchParams(search)
    const code = params.get('code')
    const state = params.get('state')
    if (callback.current || !(params.has('error') || code)) return
    callback.current = true
    void navigate(pathname, { replace: true })
    if (code && state) {
      void run(async () => {
        await todoistApi.finish(code, state)
        setProjects(await todoistApi.projects())
      })
    } else setError('Anmeldung bei Todoist abgebrochen.')
  }, [search, pathname, navigate, run])

  function selectProject() {
    setSelected('')
    void run(async () => setProjects(await todoistApi.projects()))
  }

  return (
    <Card className="tasks-manager-card todoist-panel">
      <h2>
        <ListChecks />
        Todoist
      </h2>
      {!data && !offline && <p>Verbindung wird geprüft …</p>}
      {data && !data.enabled && <p>Todoist ist auf diesem Server noch nicht eingerichtet.</p>}
      {data?.enabled && !data.connected && (
        <>
          <p>
            Melde dich mit deinem eigenen Konto an. Nur die offenen Aufgaben des Projekts, das du
            freigibst, erscheinen im Haushalt.
          </p>
          {secure ? (
            <button
              className="quiet-button"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  const { url } = await todoistApi.start()
                  window.location.assign(url)
                })
              }
            >
              Mit Todoist anmelden
            </button>
          ) : (
            <p>
              Für die Anmeldung öffne die Vorschau am PC über <strong>localhost:8081</strong> oder
              nutze HTTPS.
            </p>
          )}
        </>
      )}
      {data?.connected && (
        <>
          <p>
            {data.project ? (
              <>
                Für alle sichtbar · <strong>{data.project}</strong>
              </>
            ) : (
              'Verbunden · Noch kein Projekt freigegeben'
            )}
          </p>
          {!data.writable && <p>Nur Lesezugriff. Neue Aufgaben kannst du in Todoist eintragen.</p>}
          {data.project && data.writable && (
            <p>Hinzufügen und Abhaken ändern das Projekt direkt in Todoist.</p>
          )}
          {data.project && data.writable && (
            <form
              className="task-add-form"
              onSubmit={(event) => {
                event.preventDefault()
                if (!title.trim() || busy) return
                void run(async () => {
                  await todoistApi.create(title.trim())
                  setTitle('')
                })
              }}
            >
              <input
                aria-label="Neue Todoist-Aufgabe"
                placeholder="Aufgabe in Todoist hinzufügen"
                value={title}
                disabled={busy}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={240}
              />
              <button type="submit" className="quiet-add" disabled={busy || !title.trim()}>
                <Plus />
                In Todoist speichern
              </button>
            </form>
          )}
          <div className="todoist-actions">
            <button className="quiet-button" disabled={busy} onClick={selectProject}>
              {data.project ? 'Projekt wechseln' : 'Projekt auswählen'}
            </button>
            {data.project && (
              <button
                className="quiet-button"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await todoistApi.share(null)
                    setProjects(null)
                  })
                }
              >
                Freigabe beenden
              </button>
            )}
            <button
              className="quiet-button quiet-button--danger"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await todoistApi.disconnect()
                  setProjects(null)
                  setTitle('')
                })
              }
            >
              Konto trennen
            </button>
          </div>
          {projects && (
            <div className="todoist-share">
              <label>
                Projekt für den ganzen Haushalt
                <select
                  value={selected}
                  onChange={(e) => setSelected(e.target.value)}
                  disabled={busy}
                >
                  <option value="">Bitte auswählen</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="primary-button"
                disabled={busy || !selected}
                onClick={() =>
                  void run(async () => {
                    await todoistApi.share(selected)
                    setProjects(null)
                  })
                }
              >
                Offene Aufgaben freigeben
              </button>
            </div>
          )}
        </>
      )}
      {busy && <p role="status">Bitte warten …</p>}
      {(error || offline || data?.unavailable) && (
        <p role="alert" className="form-error">
          {error || 'Todoist konnte nicht vollständig aktualisiert werden.'}
        </p>
      )}
      {data?.unavailable && !data.connected && (
        <button
          className="quiet-button"
          disabled={busy}
          onClick={() => void run(todoistApi.disconnect)}
        >
          Eigene Verbindung zurücksetzen
        </button>
      )}
      {data?.tasks.map((task, i) => (
        <div key={task.id + '-' + String(i)} className="task-row task-row--display">
          {task.editable ? (
            <button
              className="task-toggle"
              aria-label={'In Todoist erledigen: ' + task.title}
              disabled={busy}
              onClick={() => void run(() => todoistApi.close(task.id))}
            >
              <Circle />
            </button>
          ) : (
            <Circle />
          )}
          <strong>{task.title}</strong>
          <span>{task.owner}</span>
        </div>
      ))}
      {data?.project && !data.unavailable && !offline && !data.tasks.length && (
        <p>Keine offenen Aufgaben in Todoist.</p>
      )}
    </Card>
  )
}
